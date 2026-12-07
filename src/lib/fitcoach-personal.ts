import 'server-only';
import { createHash } from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { verifiedUser } from '@/lib/supabase/server';
import { adminDb } from '@/lib/supabase/admin';
import { sameOrigin } from '@/lib/http';
import { assessment, ageGroup } from '@/lib/fitcoach-rules';
import {fitnessPermission} from '@/lib/platform-fitness-permission';

const headers = { 'cache-control': 'private, no-store', 'vary': 'Cookie', 'referrer-policy': 'no-referrer' };
const errorResponse = (message: string, status: number) => NextResponse.json({ message }, { status, headers });
const action = z.object({action:z.enum(['next','pause','resume','stop','complete','skip-rest']),exerciseId:z.string().max(80).optional(),supervised:z.boolean().optional(),setupConfirmed:z.boolean().optional()}).strict();
const tokenInput = z.string().regex(/^[A-Za-z0-9_-]{43}$/);
export async function fitcoachRequest(request: NextRequest, operation: string, id?: string) {
  if (request.method !== 'GET' && !sameOrigin(request)) return errorResponse('Invalid origin.', 403);
  const { user } = await verifiedUser();
  if (!user || user.is_anonymous) return errorResponse('Sign in again.', 401);
  let permission;
  try{permission=await fitnessPermission(user.id);}catch{return errorResponse('Account data settings are temporarily unavailable. Device-only planning remains available.',503);}
  if(!permission.allowed)return NextResponse.json({code:'platform-permission-required',message:'Account saving is not enabled. Continue on your device or manage data in Atkind account settings.'},{status:403,headers});
  let data: Record<string, unknown> = {};
  if (request.method !== 'GET') {
    if (!request.headers.get('content-type')?.startsWith('application/json')) return errorResponse('Send a valid JSON request.',415);
    if (Number(request.headers.get('content-length') ?? 0)>8192) return errorResponse('Request is too large.',413);
    const text=await request.text();
    if(text.length>8192)return errorResponse('Request is too large.',413);
    try { data=JSON.parse(text); } catch { return errorResponse('Send a valid request.',400); }
  }
  if(id&&!z.uuid().safeParse(id).success)return errorResponse('Workout unavailable.',404);
  let verb=operation;
  let parsed:z.ZodSafeParseResult<unknown>;
  if(operation==='plan')parsed=assessment.safeParse(data);
  else if(operation==='start')parsed=z.object({workoutId:z.uuid(),supervised:z.boolean().optional(),setupConfirmed:z.boolean().optional()}).strict().safeParse(data);
  else if(operation==='session')parsed=action.safeParse(data);
  else if(operation==='safety')parsed=z.object({safety:z.enum(['concern','unsure'])}).strict().safeParse(data);
  else if(operation==='feedback')parsed=z.object({feedback:z.enum(['easy','right','hard','pain'])}).strict().safeParse(data);
  else parsed=z.object({}).strict().safeParse(data);
  if(!parsed.success)return errorResponse('Choose valid assessment details or a valid workout action.',400);
  data=parsed.data as Record<string,unknown>;
  if(operation==='plan'&&data.ageGroup!==permission.ageGroup)return errorResponse('Account age needs a platform correction. Device-only planning remains available.',409);
  if(operation==='plan'&&data.safety!=='none'){verb='safety';data={safety:data.safety};}
  if(operation==='session'){verb=String(data.action);delete data.action;}
  if(id)data.id=id;
  // app_metadata is server-controlled. Never authorise using user_metadata.
  const accountAge=ageGroup.safeParse(user.app_metadata?.age_group);
  if(verb==='plan'&&accountAge.success&&accountAge.data!==data.ageGroup)return errorResponse('Your account age group needs a verified correction before it can change.',409);
  try{
    const { data: snapshot,error }=await adminDb().rpc('platform_fitness_operation',{p_user:user.id,p_action:verb,p_data:data});
    if(error?.code==='42501'&&error.message==='Platform fitness permission required')return NextResponse.json({code:'platform-permission-required',message:'Account permission changed. Continue with device-only planning.'},{status:403,headers});
    if(error){console.error('[fitcoach-db]',verb,error.code,error.message);return dbError(error.message);}
    if(snapshot.guardian.required&&!snapshot.guardian.consented)return NextResponse.json({code:'platform-permission-required',message:'Account permission changed. Continue with device-only planning.'},{status:403,headers});
    snapshot.accountKey=createHash('sha256').update('fitcoach-local-safety:'+user.id).digest('hex');
    return NextResponse.json(snapshot,{headers});
  }catch{return errorResponse('FitCoach is temporarily unavailable. Your saved records remain safe.',503);}
}
export async function guardianRequest(request:NextRequest){
  if(!sameOrigin(request))return errorResponse('Invalid origin.',403);
  const {user}=await verifiedUser();if(!user||user.is_anonymous)return errorResponse('Sign in again.',401);
  if(Number(request.headers.get('content-length')??0)>1024)return errorResponse('Request is too large.',413);
  const raw=await request.text();if(raw.length>1024)return errorResponse('Request is too large.',413);
  const parsed=z.object({token:tokenInput,action:z.enum(['load','grant','revoke']),accept:z.boolean().optional()}).strict().safeParse((()=>{try{return JSON.parse(raw)}catch{return null}})());
  if(!parsed.success)return errorResponse('Consent link unavailable.',400);
  try{
    const {data,error}=await adminDb().rpc('v2_fit_guardian',{p_actor:user.id,p_hash:createHash('sha256').update(parsed.data.token).digest('hex'),p_action:parsed.data.action,p_accept:parsed.data.accept??false});
    if(error){console.error('[fitcoach-db] guardian',error.code,error.message);return dbError(error.message);}
    return NextResponse.json(data,{headers});
  }catch{return errorResponse('Could not load guardian consent. Try again.',503);}
}
function dbError(message:string){
  // Only explicit user-facing domain exceptions are returned. No SQL details.
  const safe=/^(Choose |Ask a verified |Stop the active |Record a safety |A guardian |Save the age |Today.s workout |This programme |This workout |Finish the |Workout unavailable\.|Complete |Resume |Follow the |There is no |This minimum |Training is paused|Feedback has |Consent link unavailable\.|A different, |Confirm parental |Confirm the required |Adult identity |An adult guardian |Sign in again\.)/.test(message);
  return errorResponse(safe?message:'FitCoach could not save this change. Try again.',safe?409:503);
}

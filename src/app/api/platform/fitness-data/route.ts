import {createHash,randomBytes} from 'node:crypto';
import {NextRequest,NextResponse} from 'next/server';
import {z} from 'zod';
import {verifiedUser} from '@/lib/supabase/server';
import {adminDb} from '@/lib/supabase/admin';
import {sameOrigin} from '@/lib/http';
import {ageGroup} from '@/lib/fitcoach-rules';
import {fitnessPermission} from '@/lib/platform-fitness-permission';
const headers={'cache-control':'private, no-store','referrer-policy':'no-referrer'};
const fail=(message:string,status:number)=>NextResponse.json({message},{status,headers});
export async function GET(){
 const {user}=await verifiedUser();if(!user||user.is_anonymous)return fail('Sign in at Atkind Play to manage account saving.',401);
 try{return NextResponse.json(await fitnessPermission(user.id),{headers});}catch{return fail("Account data settings are not working right now. Device-only planning remains available.",503);}
}
export async function POST(request:NextRequest){
 if(!sameOrigin(request))return fail('Invalid origin.',403);
 const {user}=await verifiedUser();if(!user||user.is_anonymous)return fail('Sign in at Atkind Play to manage account saving.',401);
 if(Number(request.headers.get('content-length')??0)>1024)return fail('Request is too large.',413);
 const text=await request.text();if(text.length>1024)return fail('Request is too large.',413);
 const schema=z.discriminatedUnion('action',[z.object({action:z.literal('enable'),ageGroup,accept:z.literal(true)}).strict(),z.object({action:z.enum(['revoke','request-link'])}).strict()]);
 let raw:unknown;try{raw=JSON.parse(text)}catch{return fail('Choose a valid data action.',400);}
 const parsed=schema.safeParse(raw);if(!parsed.success)return fail('Choose an age group and confirm the account data purpose.',400);
 const sourceAge=ageGroup.safeParse(user.app_metadata?.age_group);
 if(parsed.data.action==='enable'&&sourceAge.success&&sourceAge.data!==parsed.data.ageGroup)return fail('Account age needs a platform correction. Device-only planning remains available.',409);
 const token=parsed.data.action==='request-link'?randomBytes(32).toString('base64url'):null;
 try{
  const {data,error}=await adminDb().rpc('platform_fitness_settings',{p_user:user.id,p_action:parsed.data.action,p_data:token?{hash:createHash('sha256').update(token).digest('hex')}:parsed.data});
  if(error)return fail(/^(Choose |Account age |Request account)/.test(error.message)?error.message:'Could not update account data settings.',409);
  return NextResponse.json({...data,...(token?{link:`${new URL(request.url).origin}/account/data/guardian#${token}`}:{})},{headers});
 }catch{return fail("Account data settings are not working right now. Device-only planning remains available.",503);}
}

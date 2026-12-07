// Local-only editorial workflow. No role grants, no fake reviews, no production target.
import fs from 'node:fs';
import { createClient } from '@supabase/supabase-js';
import { libraryEntry } from '../src/lib/fitcoach-rules.ts';
const args=process.argv.slice(2);
const option=(name:string)=>{const i=args.indexOf('--'+name);return i<0?undefined:args[i+1]};
const command=args[0];
if(!['draft','reviewer','publish','retire','guardian-check','clearance','age-correction','list'].includes(command)){
 console.log('Local FitCoach review: node scripts/fitcoach-review.mts <draft|reviewer|publish|retire|guardian-check|clearance|age-correction|list> --actor <staff-user-uuid> --file <private-json-file>');
 process.exit(command?1:0);
}
const env=Object.fromEntries(fs.readFileSync('.env.local','utf8').split(/\r?\n/).filter(l=>l&&!l.startsWith('#')).map(l=>{const i=l.indexOf('=');return [l.slice(0,i),l.slice(i+1)]}));
if(env.NEXT_PUBLIC_SUPABASE_URL!=='http://127.0.0.1:54321')throw Error('Only the approved local Atkind database is permitted.');
const db=createClient(env.NEXT_PUBLIC_SUPABASE_URL,env.SUPABASE_SECRET_KEY,{auth:{persistSession:false}});
const actor=option('actor');if(!actor)throw Error('Supply an authorised staff actor. This tool never grants itself staff access.');
const {data:roles,error:roleError}=await db.from('staff_roles').select('role').eq('user_id',actor).is('revoked_at',null).in('role',['admin','coach']);
if(roleError||!roles?.length)throw Error('An authorised fitness review owner is required.');
if(command==='list'){
 const {data,error}=await db.from('v2_fit_library').select('id,slug,version,age_group,goal,status,reviewer_id,review_reference,reviewed_at');
 if(error)throw Error('Could not list the local catalogue.');console.log(JSON.stringify(data,null,2));process.exit(0);
}
const file=option('file');if(!file)throw Error('Supply a JSON file with the actual review details.');
const input=JSON.parse(fs.readFileSync(file,'utf8'));
if(command==='draft'){
 const draft=libraryEntry.parse(input);
 const {data,error}=await db.from('v2_fit_library').insert({...draft,status:'draft'}).select('id').single();
 if(error)throw Error('Could not save the draft. Check the unique slug/version and schema.');
 console.log(JSON.stringify({id:data.id,status:'draft',trainingAvailable:false}));
}else{
 if(command==='publish'){
  const {data,error}=await db.from('v2_fit_library').select('*').eq('id',input.libraryId).single();
  if(error||!data)throw Error('Draft unavailable.');
  const content=Object.fromEntries(Object.entries(data).filter(([key])=>!['id','status','reviewer_id','review_reference','rights_reference','reviewed_at','published_at'].includes(key)));
  libraryEntry.parse(content);
 }
 const {data,error}=await db.rpc('v2_fit_review',{p_actor:actor,p_action:command,p_data:input});
 if(error)throw Error('Review action rejected. Verify staff authority, real evidence, required fields and review dates.');
 console.log(JSON.stringify({action:command,...data}));
}

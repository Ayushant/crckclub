// Real local PostgreSQL checks. All synthetic attempts roll back; no provider calls.
import fs from 'node:fs';import path from 'node:path';import assert from 'node:assert/strict';import {execFileSync} from 'node:child_process';import {randomUUID} from 'node:crypto';
const docker=path.join(process.env.LOCALAPPDATA,'Programs/DockerDesktop/resources/bin/docker.exe');
const sql=query=>execFileSync(docker,['exec','-i','supabase_db_cricbuddy-next-local','psql','-U','postgres','-d','postgres','-At','-v','ON_ERROR_STOP=1'],{input:query,encoding:'utf8',windowsHide:true,stdio:['pipe','pipe','pipe']}).trim();
const output='evidence/cricbuddy-provider-correction';fs.mkdirSync(output,{recursive:true});
const report={startedAt:new Date().toISOString(),checks:[]};const check=(name,value)=>{assert.ok(value,name);report.checks.push(name);console.log('PASS '+name);};
const identity=sql("select p.user_id||','||(u.raw_app_meta_data->>'atkind_subject') from public.cricbuddy_v2_player_state p join auth.users u on u.id=p.user_id where not exists(select 1 from public.cricbuddy_local_ai_calls c where c.user_id=p.user_id) limit 1").split(',');
const [user,subject]=identity;assert.match(user,/^[0-9a-f-]{36}$/);assert.match(subject,/^[0-9a-f-]{36}$/);
const snapshot=()=>sql("select count(*)||':'||coalesce(sum(reserved_micros),0)||':'||(select row_to_json(p)::text from public.cricbuddy_local_ai_policy p where id) from public.cricbuddy_local_ai_calls");const before=snapshot();
const setup=`begin;update public.cricbuddy_local_ai_policy set enabled=true where id;insert into public.cricbuddy_local_ai_testers(source_subject,expires_at) values('${subject}',now()+interval '20 minutes') on conflict(source_subject) do update set expires_at=excluded.expires_at;`;
const transaction=body=>sql(setup+body+';rollback;');
const reserve=(id=randomUUID(),parent='null',kind='coach',model='openai/gpt-4.1',provider='openrouter',endpoint='https://openrouter.ai/api/v1/chat/completions')=>`select public.cricbuddy_local_ai_reserve('${id}','${user}','${subject}','${kind}',${parent},'${model}','${provider}','${endpoint}')`;
try{
 const id=randomUUID();check('Approved OpenRouter reservation succeeds before dispatch',transaction(reserve(id)).includes('"allowed": true'));
 check('Approved Inworld Flash reservation succeeds',transaction(reserve(randomUUID(),'null','speak','inworld-tts-2-flash','inworld','https://api.inworld.ai/tts/v1/voice:stream')).includes('"allowed": true'));
 let oldVoiceRejected=false;try{transaction(reserve(randomUUID(),'null','speak','inworld-tts-2','inworld','https://api.inworld.ai/tts/v1/voice:stream'));}catch{oldVoiceRejected=true;}check('Database rejects the superseded Inworld TTS-2 model',oldVoiceRejected);
 check('Reservation charges the new conservative amount',transaction(reserve()).includes('"reservedMicros": 50000'));
 const replay=transaction(reserve(id)+';'+reserve(id));check('Request IDs reject replay',replay.includes('"allowed": true')&&replay.includes('"status": 409'));
 check('Concurrent request for the same user is denied',transaction(reserve()+';'+reserve()).includes('already running'));
 const otherLeases=`insert into public.cricbuddy_local_ai_calls(id,user_id,source_subject,kind,model,reserved_micros,status,request_done) select gen_random_uuid(),user_id,'${subject}','coach','transaction-only',10000,'running',false from public.cricbuddy_v2_player_state where user_id<>'${user}' limit 2`;
 check('Two active requests enforce the global concurrency ceiling',transaction(otherLeases+';'+reserve()).includes('already running'));
 for(const [name,assignment]of [['global cumulative budget','total_micros=0'],['global daily budget','daily_micros=0'],['per-user daily budget','user_daily_micros=0'],['emergency kill switch','enabled=false'],['policy expiry',"expires_at=now()-interval '1 minute'"]])check(name+' denies dispatch',transaction('update public.cricbuddy_local_ai_policy set '+assignment+';'+reserve()).includes('"allowed": false'));
 check('Expired user grant denies dispatch',transaction(`update public.cricbuddy_local_ai_testers set expires_at=now()-interval '1 minute' where source_subject='${subject}';`+reserve()).includes('"allowed": false'));
 check('Original native coaching quota remains enforced',transaction(`insert into public.cricbuddy_ai_usage(user_id,day,coach_count) values('${user}',(now() at time zone 'UTC')::date,50) on conflict(user_id,day) do update set coach_count=50;`+reserve()).includes('"allowed": false'));
 const synthetic=`insert into public.cricbuddy_local_ai_calls(id,user_id,source_subject,kind,model,reserved_micros,status,request_done) select gen_random_uuid(),'${user}','${subject}','coach','transaction-only',10000,'failed',true from generate_series(1,6)`;
 check('Six-per-minute attempt limit is enforced',transaction(synthetic+';'+reserve()).includes('rate limit'));
 const parent=randomUUID(),child=randomUUID(),retry=transaction(reserve(parent)+';'+reserve(child,"'"+parent+"'")+';'+reserve(randomUUID(),"'"+parent+"'"));check('One retry succeeds and a third call is refused',(retry.match(/"allowed": true/g)||[]).length===2&&retry.includes('"allowed": false'));
 check('A failed provider call retains its reservation',transaction(reserve(id)+`;select public.cricbuddy_local_ai_finish('${id}','failed','{}'::jsonb,429);select reserved_micros from public.cricbuddy_local_ai_calls where id='${id}'`).includes('50000'));
 check('An unexpectedly expensive receipt trips the emergency switch',transaction(reserve(id)+`;select public.cricbuddy_local_ai_finish('${id}','succeeded','{"estimatedMicros":50001}'::jsonb,200);select enabled from public.cricbuddy_local_ai_policy where id`).includes('\nf\n'));
 let rejected=false;try{transaction(reserve(randomUUID(),'null','coach','gemini-3.5-flash-lite','gemini','https://generativelanguage.googleapis.com/v1beta/interactions'));}catch{rejected=true;}check('Database rejects direct Gemini routing',rejected);
 check('Browser roles cannot execute reservation RPC',sql("select not has_function_privilege('authenticated','public.cricbuddy_local_ai_reserve(uuid,uuid,uuid,text,uuid,text,text,text)','EXECUTE') and not has_function_privilege('anon','public.cricbuddy_local_ai_reserve(uuid,uuid,uuid,text,uuid,text,text,text)','EXECUTE')")==='t');
 check('All test reservations, grants and policy changes rolled back',snapshot()===before);
 report.status='passed';
}catch(error){report.status='failed';report.failure=error.message;process.exitCode=1;console.error('FAIL '+error.message);}
finally{report.finishedAt=new Date().toISOString();fs.writeFileSync(output+'/guards.json',JSON.stringify(report,null,2));}

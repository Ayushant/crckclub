// Explicit local administration only. Never resets accumulated spend or grants membership.
import fs from 'node:fs';import path from 'node:path';import {execFileSync} from 'node:child_process';
import {cricbuddyProviderFile} from './cricbuddy-provider-file.mjs';
const docker=path.join(process.env.LOCALAPPDATA,'Programs/DockerDesktop/resources/bin/docker.exe');
const stack=JSON.parse(fs.readFileSync('.local/stacks/cricbuddy/supabase/config.jsonc','utf8'));
if(stack.project_id!=='cricbuddy-next-local'||stack.api.port!==54421||stack.db.port!==54422)throw Error('Unexpected local stack');
const sql=(which,query)=>execFileSync(docker,['exec','-i',`supabase_db_${which==='native'?'cricbuddy-next-local':'atkind-play-local'}`,'psql','-U','postgres','-d','postgres','-At','-v','ON_ERROR_STOP=1'],{input:query,encoding:'utf8',windowsHide:true}).trim();
const args=process.argv.slice(2),command=args[0]||'status';
if(command==='status'){
 const result=sql('native',`select json_build_object('enabled',p.enabled,'expiresAt',p.expires_at,'totalBudgetUsd',p.total_micros/1000000.0,'reservedUsd',(select coalesce(sum(reserved_micros),0)/1000000.0 from public.cricbuddy_local_ai_calls),'activeTesters',(select count(*) from public.cricbuddy_local_ai_testers where expires_at>now()),'calls',(select count(*) from public.cricbuddy_local_ai_calls)) from public.cricbuddy_local_ai_policy p;`);
 console.log(result);
}else if(command==='disable'){
 sql('native','update public.cricbuddy_local_ai_policy set enabled=false where id;');console.log('Local AI disabled immediately. Spend history and user data retained.');
}else if(command==='enroll'){
 const subject=args[1];if(!/^[0-9a-f-]{36}$/.test(subject||''))throw Error('Supply the real local Atkind Auth user UUID');
 if(sql('atkind',`select count(*) from auth.users where id='${subject}';`)!=='1')throw Error('User is not in local Atkind Auth');
 sql('native',`insert into public.cricbuddy_local_ai_testers(source_subject,expires_at) values('${subject}',now()+interval '24 hours') on conflict(source_subject) do update set expires_at=excluded.expires_at;`);console.log('Enrolled verified local Atkind identity for 24 hours. No wallet or membership changed.');
}else if(command==='enable'){
 const parse=file=>Object.fromEntries(fs.readFileSync(file,'utf8').split(/\r?\n/).map(line=>/^\s*([A-Z][A-Z0-9_]*)\s*=\s*(.*?)\s*$/.exec(line)).filter(Boolean).map(m=>[m[1],m[2].replace(/^(['"])(.*)\1$/,'$2')]));
 const privateFile=cricbuddyProviderFile();
 const existing=fs.existsSync(privateFile)?parse(privateFile):{};
 if(!existing.OPENROUTER_API_KEY?.trim()||!existing.INWORLD_API_KEY?.trim())throw Error('Fill the missing OPENROUTER_API_KEY or INWORLD_API_KEY in '+privateFile+'. AI remains disabled.');
 if(['GEMINI_API_KEY','OPENAI_API_KEY','GROQ_API_KEY'].some(k=>existing[k]))throw Error('Unapproved direct-provider credential in local provider file');
 const get=async(url,headers={})=>{const r=await fetch(url,{headers,redirect:'error',signal:AbortSignal.timeout(15000)});if(!r.ok)throw Error(`Provider configuration check returned HTTP ${r.status}; no generation requested`);return r.json();};
 const brain=(await get('https://openrouter.ai/api/v1/models')).data.find(m=>m.id==='openai/gpt-4.1');
 const stt=(await get('https://openrouter.ai/api/v1/models?output_modalities=transcription')).data.find(m=>m.id==='google/gemini-3.5-transcribe');
 if(!brain||!stt)throw Error('An approved OpenRouter model is unavailable; no substitute selected');
 if(!brain.endpoints?.includes('/api/v1/chat/completions')||!stt.endpoints?.includes('/api/v1/audio/transcriptions'))throw Error('Approved model endpoint contract is unavailable');
 if([brain.pricing.prompt,brain.pricing.completion,stt.pricing.prompt,stt.pricing.completion].some(value=>!Number.isFinite(Number(value))||Number(value)<0))throw Error('Provider pricing could not be verified');
 if(Number(brain.pricing.prompt)>0.000002||Number(brain.pricing.completion)>0.000008||Number(stt.pricing.prompt)>0.000002||Number(stt.pricing.completion)>0.000012)throw Error('Provider price exceeds the approved accounting rates');
 const keyStatus=await get('https://openrouter.ai/api/v1/key',{Authorization:'Bearer '+existing.OPENROUTER_API_KEY});
 if(keyStatus.data?.limit_remaining!==null&&keyStatus.data?.limit_remaining!==undefined&&keyStatus.data.limit_remaining<=0)throw Error('OpenRouter key spending limit is exhausted');
 const voices=await get('https://api.inworld.ai/tts/v1/voices',{Authorization:'Basic '+existing.INWORLD_API_KEY});
 const requestedVoice=existing.INWORLD_VOICE_ID||'Aarav';
 const match=(voices.voices||voices.data||[]).find(v=>[v.voiceId,v.voice_id,v.name,v.displayName].includes(requestedVoice));
 if(!match)throw Error('Approved Inworld voice is unavailable. No different voice selected.');
 const voiceId=match.voiceId||match.voice_id||requestedVoice;
 let contents=fs.readFileSync(privateFile,'utf8');
 for(const [name,value]of Object.entries({CRICBUDDY_LOCAL_AI_ENABLED:'true',INWORLD_VOICE_ID:voiceId})){const pattern=new RegExp('^\\s*(?:export\\s+)?'+name+'\\s*=.*$','m'),line=name+'='+JSON.stringify(value);contents=pattern.test(contents)?contents.replace(pattern,()=>line):contents.trimEnd()+'\n'+line+'\n';}
 fs.writeFileSync(privateFile,contents,{mode:0o600});
 const enabled=sql('native',`update public.cricbuddy_local_ai_policy set enabled=true where id and expires_at>now() and now()<'2027-01-01'::timestamptz returning 'enabled';`);
 if(!enabled.includes('enabled'))throw Error('Existing policy has expired; it was not renewed');
 console.log('Validated the exact approved OpenRouter models and Inworld voice. Enabled within the existing expiry. Budgets and accumulated spend were not reset.');
}else throw Error('Use status, enable, disable, or enroll <local Atkind user UUID>');

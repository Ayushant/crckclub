// Real local Auth, original UI, real provider calls, persistent local accounting.
import fs from 'node:fs';import path from 'node:path';import assert from 'node:assert/strict';import {execFileSync} from 'node:child_process';import {chromium} from 'playwright';
import {cricbuddyProviderFile} from './cricbuddy-provider-file.mjs';
const play='http://localhost:3182',buddy='http://localhost:4173',output='evidence/cricbuddy-provider-correction';fs.mkdirSync(output,{recursive:true});
const report={startedAt:new Date().toISOString(),checks:[],pageErrors:[],externalRequests:[]};
const check=(name,value=true)=>{assert.ok(value,name);report.checks.push(name);console.log('PASS '+name);};
const docker=path.join(process.env.LOCALAPPDATA,'Programs/DockerDesktop/resources/bin/docker.exe');
const sql=(which,query)=>execFileSync(docker,['exec','-i',`supabase_db_${which==='atkind'?'atkind-play-local':'cricbuddy-next-local'}`,'psql','-U','postgres','-d','postgres','-At','-v','ON_ERROR_STOP=1'],{input:query,encoding:'utf8',windowsHide:true}).trim();
const privateEnv=fs.readFileSync(cricbuddyProviderFile(),'utf8');
const credentials=Object.fromEntries(['OPENROUTER_API_KEY','INWORLD_API_KEY'].map(name=>[name,new RegExp('^'+name+'=.+','m').test(privateEnv)]));
if(!Object.values(credentials).every(Boolean)){report.status='awaiting-credentials';report.credentials=credentials;report.note='No provider request made. Configure both approved keys privately, validate with the configuration command, then restart the native server.';fs.writeFileSync(output+'/result.json',JSON.stringify(report,null,2));console.log('BLOCKED: approved provider credentials are unavailable; no live AI test was performed.');process.exit(2);}
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream','--use-file-for-fake-audio-capture='+path.resolve('.local/ai-test/microphone.wav')]});
const context=await browser.newContext({viewport:{width:390,height:844},permissions:['microphone']});const page=await context.newPage();page.setDefaultTimeout(90000);
page.on('pageerror',e=>report.pageErrors.push(e.message.slice(0,180)));page.on('request',r=>{const u=new URL(r.url());if(['http:','https:'].includes(u.protocol)&&![play,buddy,'http://127.0.0.1:54321','http://127.0.0.1:54421'].includes(u.origin))report.externalRequests.push(u.origin+u.pathname);});
let subject,nativeId;
const config=async()=>{const r=await context.request.get(buddy+'/api/config?atkind=1');assert.equal(r.status(),200,await r.text());return r.json();};
const post=(route,data={},origin=buddy)=>context.request.post(buddy+'/api/'+route,{headers:{Origin:origin},data});
const responseFor=predicate=>{const pending=page.waitForResponse(predicate);pending.catch(()=>{});return pending;};
const enter=async()=>{await page.locator('a[href="/tools/cricbuddy"]').first().click();await page.waitForURL(u=>u.origin===buddy&&u.searchParams.get('atkind')==='1');await page.locator('.ph-home').waitFor();};
const calls=()=>Number(sql('native',`select count(*) from public.cricbuddy_local_ai_calls where user_id='${nativeId}'`));
async function freshRateWindow(){
 const latest=sql('native',`select extract(epoch from max(created_at))*1000 from public.cricbuddy_local_ai_calls where user_id='${nativeId}'`);
 const until=Number(latest)+61000;if(!latest||until<=Date.now())return;
 console.log('Waiting for the original six-per-minute window; limits are unchanged.');
 while(Date.now()<until)await new Promise(r=>setTimeout(r,Math.min(5000,until-Date.now())));
}
const ledger=sql('atkind',"select count(*)||':'||coalesce(sum(delta),0) from public.v1_pass_credit_entries");
async function expectProvider(response,kind){assert.equal(response.status(),200,kind+' '+await response.text().then(t=>t.slice(0,350)));return response;}
try{
 await page.goto(play,{waitUntil:'networkidle'});await page.getByRole('button',{name:'Continue with Email',exact:true}).click();const email=`local-ai-${Date.now()}@example.test`;await page.getByLabel('Email address',{exact:true}).fill(email);await page.getByRole('button',{name:'Send sign-in link',exact:true}).click();await page.getByText(/Check your inbox and spam folder/).waitFor();
 let link;for(let i=0;i<30;i++){const list=await(await fetch('http://127.0.0.1:54324/api/v1/messages')).json();const m=list.messages?.find(m=>m.To?.some(t=>t.Address===email));if(m){const d=await(await fetch('http://127.0.0.1:54324/api/v1/message/'+m.ID)).json();link=(String(d.HTML)+'\n'+String(d.Text)).match(/https?:\/\/[^\s<>"']+/g)?.map(x=>x.replaceAll('&amp;','&')).find(x=>x.startsWith('http://127.0.0.1:54321/auth/v1/verify'));if(link)break;}await new Promise(r=>setTimeout(r,1000));}
 assert.ok(link);await page.goto(link,{waitUntil:'networkidle'});await page.waitForURL(play+'/play');subject=sql('atkind',`select id from auth.users where email='${email}'`);await enter();let c=await config();nativeId=c.atkind.user.id;
 check('Real Atkind email/PKCE and SSO enter the approved original dashboard',c.atkind.user.subject===subject);
 check('Signed-in but unenrolled users cannot spend',!c.aiEnabled&&(await post('coach',{message:'Hello coach'})).status()===403&&calls()===0);
 sql('native',`insert into public.cricbuddy_local_ai_testers(source_subject,expires_at) values('${subject}',now()+interval '30 minutes');`);
 await page.reload({waitUntil:'networkidle'});await page.locator('.ph-home').waitFor();c=await config();check('Explicit local test grant enables original AI and voice',c.aiEnabled&&c.voiceEnabled&&c.atkind.localTesting&&!c.atkind.aiPaused);
 const quota=await(await context.request.get(buddy+'/api/quota')).json();check('Real server allowance replaces zero demo wallet',quota.coach.remaining>0&&c.playerState.state.credits===0&&c.playerState.state.trial===false);
 check('Cross-origin paid requests fail before spending',(await post('coach',{message:'Hello'},'http://foreign.invalid')).status()===403&&calls()===0);
 const anonymous=await browser.newContext();check('Anonymous callers cannot invoke paid endpoints',(await anonymous.request.post(buddy+'/api/coach',{headers:{Origin:buddy},data:{message:'Hello'}})).status()===401);await anonymous.close();
 await page.getByRole('button',{name:'Talk to Coach',exact:true}).click();await page.locator('.pt-tutor').waitFor();
 const coachWait=responseFor(r=>r.url()===buddy+'/api/coach'&&r.request().method()==='POST');
 const voiceWait=responseFor(r=>r.url()===buddy+'/api/tts'&&r.request().method()==='POST');
 await page.getByLabel('Ask your cricket coach',{exact:true}).fill('My cover drive goes in the air. How can I keep it on the ground?');await page.getByRole('button',{name:'Send message',exact:true}).click();
 const coach=await expectProvider(await coachWait,'coach'),answer=await coach.json();check('Original coaching UI receives a real OpenRouter GPT-4.1 answer',answer.source==='openrouter'&&answer.text.length>20&&Number.isInteger(answer.remainingToday));
 const voice=await voiceWait;assert.equal(voice.status(),200,'voice '+(voice.status()===200?'':await voice.text()));const audio=await voice.body();fs.writeFileSync(output+'/generated-coach-voice.mp3',audio);
 check('Original automatic speech returns real playable audio',audio.length>100&&(audio.toString('ascii',0,3)==='ID3'||audio[0]===0xff&&(audio[1]&0xe0)===0xe0)&&voice.headers()['x-voice-provider']==='inworld');
 await page.screenshot({path:output+'/original-coach-live.png',fullPage:true});
 await freshRateWindow();
 const transcribeWait=responseFor(r=>r.url()===buddy+'/api/transcribe'&&r.request().method()==='POST');
 const micCoachWait=responseFor(r=>r.url()===buddy+'/api/coach'&&r.request().method()==='POST');
 const micVoiceWait=responseFor(r=>r.url()===buddy+'/api/tts'&&r.request().method()==='POST');
 await page.getByRole('button',{name:'Start or stop speaking',exact:true}).click();await page.locator('#record[aria-pressed="true"]').waitFor();await page.waitForTimeout(4500);await page.getByRole('button',{name:'Start or stop speaking',exact:true}).click();
 const transcribe=await expectProvider(await transcribeWait,'transcribe');const words=await transcribe.json();check('Original microphone records and performs real speech transcription',/yorker/i.test(words.text));
 const micCoach=await expectProvider(await micCoachWait,'voice conversation coach');check('Transcribed speech continues the original coaching conversation',(await micCoach.json()).text.length>20);
 const micVoice=await micVoiceWait;assert.equal(micVoice.status(),200,micVoice.status()===200?'':await micVoice.text());check('Voice conversation speaks the generated follow-up',(await micVoice.body()).length>100);
 await page.screenshot({path:output+'/original-voice-conversation.png',fullPage:true});
 await freshRateWindow();
 const hindi=await post('coach',{message:'Meri yorker aksar short padti hai. Main kaise practice karun?',profile:{lang:'hi',ball:'tennis',skill:'beginner',name:'Player'}});assert.equal(hindi.status(),200,await hindi.text());const hindiReply=await hindi.json();
 check('Approved coaching model preserves Roman Hinglish support',hindiReply.source==='openrouter'&&hindiReply.text.length>20&&!/[\u0900-\u097f]/.test(hindiReply.text));
 const hindiVoice=await post('tts',{text:hindiReply.speechText,language:'hi'});assert.equal(hindiVoice.status(),200,hindiVoice.status()===200?'':await hindiVoice.text());fs.writeFileSync(output+'/aarav-hinglish.mp3',await hindiVoice.body());check('Approved Aarav voice supports Hindi/Hinglish without another provider',hindiVoice.headers()['x-voice-provider']==='inworld');
 const rows=JSON.parse(sql('native',`select coalesce(json_agg(json_build_object('id',id,'kind',kind,'status',status,'reservedMicros',reserved_micros,'usage',usage,'model',model,'provider',provider,'endpoint',endpoint) order by created_at),'[]') from public.cricbuddy_local_ai_calls where user_id='${nativeId}'`));report.usage=rows;
 check('Every real provider attempt is attributed to the authenticated native user',rows.length>=5&&rows.every(r=>r.status==='succeeded'&&r.usage.providerUsagePresent));
 const network=fs.readFileSync('.local/logs/cricbuddy-app.log','utf8').split(/\r?\n/).filter(line=>line.startsWith('[ai-network] ')).map(line=>JSON.parse(line.slice(13))).filter(r=>rows.some(row=>row.id===r.attemptId));report.outgoingRequests=network;
 check('Actual outgoing HTTP requests use only OpenRouter and Inworld',rows.every(row=>network.some(n=>n.attemptId===row.id&&n.endpoint===row.endpoint&&n.approvedEndpoint))&&network.every(n=>n.approvedEndpoint));
 check('Actual requested models match the approved architecture',rows.every(r=>r.kind==='speak'?r.provider==='inworld'&&r.model==='inworld-tts-2-flash':r.provider==='openrouter'&&['openai/gpt-4.1','google/gemini-3.5-transcribe'].includes(r.model)));
 report.conversation={providerCalls:rows.length,estimatedCostUsd:rows.reduce((sum,r)=>sum+r.usage.estimatedMicros,0)/1e6,reservedUsd:rows.reduce((sum,r)=>sum+r.reservedMicros,0)/1e6,services:rows.map(r=>({kind:r.kind,provider:r.provider,model:r.model,latencyMs:r.usage.providerLatencyMs,firstAudioMs:r.usage.firstAudioMs,inputTokens:r.usage.inputTokens,outputTokens:r.usage.outputTokens,characters:r.usage.characters,estimatedCostUsd:r.usage.estimatedMicros/1e6,reportedCostUsd:r.usage.reportedCostUsd}))};
 report.turns=[];let turn=[];for(const row of rows){turn.push(row);if(row.kind==='speak'){report.turns.push({input:turn.some(r=>r.kind==='transcribe')?'microphone':'typed',providerCalls:turn.length,estimatedCostUsd:turn.reduce((sum,r)=>sum+r.usage.estimatedMicros,0)/1e6,reservedUsd:turn.reduce((sum,r)=>sum+r.reservedMicros,0)/1e6,providerLatencyMs:turn.reduce((sum,r)=>sum+r.usage.providerLatencyMs,0),firstSpeechAudioMs:row.usage.firstAudioMs,services:turn.map(r=>r.kind)});turn=[];}}
 check('Measured token estimates stay below conservative reservations',rows.every(r=>r.usage.estimatedMicros<=r.reservedMicros));
 check('Native quotas count requests and retries',sql('native',`select coach_count>=2 and transcribe_count>=1 and speak_count>=2 from public.cricbuddy_ai_usage where user_id='${nativeId}' and day=(now() at time zone 'UTC')::date`)==='t');
 check('AI tables are inaccessible to browser roles',sql('native',"select bool_and(c.relrowsecurity and not has_table_privilege('authenticated',c.oid,'SELECT') and not has_table_privilege('anon',c.oid,'INSERT')) from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and c.relkind='r' and c.relname like 'cricbuddy_local_ai_%'")==='t');
 check('Atkind membership ledger remains unchanged',sql('atkind',"select count(*)||':'||coalesce(sum(delta),0) from public.v1_pass_credit_entries")===ledger);
 check('No demo wallet or paid trial was created',(await config()).playerState.state.credits===0);
 await page.getByRole('link',{name:'Return to Atkind Play Home',exact:true}).click();await page.waitForURL(play+'/play');await page.getByRole('link',{name:'Your profile',exact:true}).click();await page.getByRole('button',{name:'Sign out',exact:true}).click();await page.waitForURL(play+'/');check('Atkind logout blocks paid calls immediately',(await post('coach',{message:'After logout'})).status()===401);
 check('Original UI completed without browser errors',report.pageErrors.length===0);check('No browser exposed credentials or contacted a provider',report.externalRequests.length===0);
 report.status='passed';
}catch(error){report.status='failed';report.failure=String(error.message).slice(0,1200);console.error('FAIL '+report.failure);await page.screenshot({path:output+'/failure.png',fullPage:true}).catch(()=>{});process.exitCode=1;}
finally{if(subject)sql('native',`delete from public.cricbuddy_local_ai_testers where source_subject='${subject}';`);report.finishedAt=new Date().toISOString();fs.writeFileSync(output+'/result.json',JSON.stringify(report,null,2));await browser.close();}

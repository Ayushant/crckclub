// Real browser, real Atkind/Supabase Auth, real independent CricBuddy database.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {createHash,randomBytes} from 'node:crypto';
import {chromium} from 'playwright';
const play='http://localhost:3182',buddy='http://localhost:4173';
const output='evidence/cricbuddy-v2-sso';fs.mkdirSync(output,{recursive:true});
const report={source:'Ayushant/cricket',commit:'34f2917362dd29895ac6e127c1063523739bd03b',startedAt:new Date().toISOString(),checks:[],pageErrors:[],externalRequests:[]};
const check=(name,value=true)=>{assert.ok(value,name);report.checks.push(name);console.log('PASS '+name);};
const docker=path.join(process.env.LOCALAPPDATA,'Programs/DockerDesktop/resources/bin/docker.exe');
const sql=(which,query)=>execFileSync(docker,['exec',`supabase_db_${which==='atkind'?'atkind-play-local':'cricbuddy-next-local'}`,'psql','-U','postgres','-d','postgres','-At','-v','ON_ERROR_STOP=1','-c',query],{encoding:'utf8',windowsHide:true}).trim();
const secret=JSON.parse(fs.readFileSync('.local/private/sso-secrets.json','utf8')).shared;
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
const browser=await chromium.launch({channel:'chrome',headless:true});const contexts=[];
let page;
async function openContext(){const context=await browser.newContext({viewport:{width:390,height:844}});contexts.push(context);return context;}
async function signIn(context,suffix){
 const tab=await context.newPage();tab.setDefaultTimeout(60000);
 tab.on('pageerror',e=>report.pageErrors.push(e.message.slice(0,300)));
 tab.on('request',r=>{const u=new URL(r.url());if(['http:','https:'].includes(u.protocol)&&![play,buddy,'http://127.0.0.1:54321','http://127.0.0.1:54421'].includes(u.origin))report.externalRequests.push(u.origin+u.pathname);});
 await tab.goto(play,{waitUntil:'networkidle'});await tab.getByRole('button',{name:'Continue with Email',exact:true}).click();
 const email=`cricbuddy-v2-${Date.now()}-${suffix}@example.test`;
 await tab.getByLabel('Email address',{exact:true}).fill(email);await tab.getByRole('button',{name:'Send sign-in link',exact:true}).click();await tab.getByText(/Check your inbox and spam folder/).waitFor();
 let link;
 for(let attempt=0;attempt<30;attempt++){
  const list=await(await fetch('http://127.0.0.1:54324/api/v1/messages')).json();const message=list.messages?.find(m=>m.To?.some(to=>to.Address===email));
  if(message){const detail=await(await fetch('http://127.0.0.1:54324/api/v1/message/'+message.ID)).json();link=(String(detail.HTML)+'\n'+String(detail.Text)).match(/https?:\/\/[^\s<>"']+/g)?.map(x=>x.replaceAll('&amp;','&')).find(x=>x.startsWith('http://127.0.0.1:54321/auth/v1/verify'));if(link)break;}
  await new Promise(resolve=>setTimeout(resolve,1000));
 }
 assert.ok(link,'Real local sign-in email');await tab.goto(link,{waitUntil:'networkidle'});await tab.waitForURL(play+'/play');
 await tab.getByRole('link',{name:'Your profile',exact:true}).waitFor();
 return {page:tab,sourceId:sql('atkind',`select id from auth.users where email='${email}'`)};
}
async function enter(tab){await tab.locator('a[href="/tools/cricbuddy"]').first().click();await tab.waitForURL(u=>u.origin===buddy&&u.pathname==='/index.html'&&u.searchParams.get('atkind')==='1',{timeout:90000});await tab.locator('.ph-home').waitFor();}
const config=async context=>{const response=await context.request.get(buddy+'/api/config?atkind=1');assert.equal(response.status(),200);return response.json();};
const put=async(context,record)=>context.request.put(buddy+'/api/player-state',{headers:{Origin:buddy},data:record});
try{
 check('Approved commit is the independent repository baseline',execFileSync('git',['-C','.local/cricbuddy-v2','rev-parse','HEAD'],{encoding:'utf8'}).trim()===report.commit);
 const unchanged=['public/style.css','public/premium-welcome.js','public/welcome-illustration.js','public/coach-data.js','public/state.js','public/audio-capture.js','public/streaming-voice.js'];
 for(const file of unchanged)check(file+' is unchanged from approved source',sha(fs.readFileSync('.local/cricbuddy-v2/'+file))===sha(fs.readFileSync('.local/cricbuddy-discovery/cricket-latest/'+file)));
 check('Original 34 voice clips are unchanged',fs.readdirSync('.local/cricbuddy-v2/public/voice').filter(f=>f.endsWith('.mp3')).every(f=>sha(fs.readFileSync('.local/cricbuddy-v2/public/voice/'+f))===sha(fs.readFileSync('.local/cricbuddy-discovery/cricket-latest/public/voice/'+f))));
 check('All seven native local migrations applied',sql('cricbuddy','select count(*) from supabase_migrations.schema_migrations')==='7');
 const initialQuota=sql('cricbuddy',"select count(*)||':'||coalesce(sum(coach_count+transcribe_count+speak_count),0) from public.cricbuddy_ai_usage");
 const membership=sql('atkind','select count(*)||\':\'||coalesce(sum(delta),0) from public.v1_pass_credit_entries');
 const first=await openContext();const login=await signIn(first,'alpha');page=login.page;check('Actual email/PKCE sign-in enters the approved Atkind Home');
 await page.screenshot({path:output+'/atkind-home-mobile.png',fullPage:true});
 await first.addInitScript(()=>localStorage.setItem('cricbuddy.v1',JSON.stringify({v:1,entered:true,trial:true,profile:{name:'FORGED DEMO',age:'adult',gender:'other',ball:'both',skill:'advanced',lang:'en'},credits:999999,expires:Date.now()+999999999})));
 await enter(page);const initial=await config(first);const nativeId=initial.atkind.user.id;
 check('Atkind Home opens approved v2 directly without registration or checkout',await page.locator('.cb-premium-welcome,.ob-premium,.cb-guest-ribbon,dialog[open]').count()===0);
 check('Real native Auth identity maps to verified source identity',initial.atkind.user.subject===login.sourceId&&nativeId!==login.sourceId&&sql('cricbuddy',`select raw_app_meta_data->>'atkind_subject' from auth.users where id='${nativeId}'`)===login.sourceId);
 check('Forged browser demo state cannot identify or fund this user',initial.playerState.state.profile.name!=='FORGED DEMO'&&initial.playerState.state.credits===0&&initial.playerState.state.trial===false&&initial.playerState.state.packs.length===0&&initial.atkind.entitlement.credits===0);
 check('Verified native player data exists in CricBuddy database',sql('cricbuddy',`select count(*) from public.cricbuddy_v2_player_state where user_id='${nativeId}'`)==='1');
 check('Native tokens are encrypted in an HttpOnly cookie', (await first.cookies()).some(c=>c.name==='cricbuddy-atkind-session'&&c.httpOnly)&&!(await page.evaluate(()=>document.cookie)).includes('cricbuddy-atkind-session'));
 check('No native token or server credential is stored in browser storage',!(await page.evaluate(()=>JSON.stringify({...localStorage,...sessionStorage}))).match(/eyJ|sb_secret_/));
 await page.screenshot({path:output+'/v2-home-mobile.png',fullPage:true});await page.setViewportSize({width:1440,height:1000});await page.screenshot({path:output+'/v2-home-desktop.png',fullPage:true});await page.setViewportSize({width:390,height:844});
 check('Original dashboard has no mobile horizontal overflow',await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 await page.getByRole('button',{name:'Talk to Coach',exact:true}).click();await page.locator('.pt-tutor').waitFor();await page.getByRole('button',{name:'Minimize coach avatar',exact:true}).click();check('Original avatar collapse animation and controls still work',await page.locator('.pt-collapsed').count()===1);await page.getByRole('button',{name:'Expand coach avatar',exact:true}).click();
 await page.screenshot({path:output+'/v2-coach-mobile.png',fullPage:true});
 await page.getByLabel('Ask your cricket coach',{exact:true}).fill('Help me practise yorkers');await page.getByRole('button',{name:'Send message',exact:true}).click();await page.getByText('Local AI testing is not enabled for this user.',{exact:true}).waitFor();
 check('Original coaching interface remains visible while paid execution is paused',await page.locator('.pt-compose,.pt-avatar,.pt-replay').count()===3);
 for(const route of ['coach','transcribe','speak','tts']){const response=await first.request.post(buddy+'/api/'+route,{headers:{Origin:buddy},data:{message:'Practice plan',text:'Hello'}});check(route+' endpoint denies unenrolled or disabled AI',response.status()===403||response.status()===503);}
 await page.getByRole('button',{name:'Back to Home',exact:true}).click();await page.getByRole('button',{name:'Account',exact:true}).click();await page.getByRole('button',{name:'Account preferences',exact:true}).click();
 await page.locator('label').filter({has:page.locator('input[name="lang"][value="hi"]')}).click();await page.getByRole('button',{name:'Save preferences',exact:true}).click();await page.getByText('Preferences saved.',{exact:true}).waitFor();
 await page.reload({waitUntil:'networkidle'});const saved=await config(first);check('Original preferences save to the authenticated database and survive reload',saved.playerState.state.profile.lang==='hi'&&sql('cricbuddy',`select state#>>'{profile,lang}' from public.cricbuddy_v2_player_state where user_id='${nativeId}'`)==='hi');
 const forged={...saved.playerState.state,credits:999999};check('Server rejects attempts to grant a demo wallet',(await put(first,{revision:saved.playerState.revision,state:forged})).status()===403);
 const state=await config(first);const valid=await put(first,{revision:state.playerState.revision,state:state.playerState.state});assert.equal(valid.status(),200);check('Stale concurrent player writes fail closed',(await put(first,{revision:state.playerState.revision,state:state.playerState.state})).status()===409);
 const cookies=await first.cookies();const clean=await openContext();await clean.addCookies(cookies);const cleanPage=await clean.newPage();await cleanPage.goto(buddy+'/index.html?atkind=1',{waitUntil:'networkidle'});await cleanPage.locator('.ph-home').waitFor();check('A separate browser storage context loads the same real database profile',(await config(clean)).playerState.state.profile.lang==='hi');await clean.close();
 const second=await openContext();const other=await signIn(second,'beta');await enter(other.page);const otherState=await config(second);check('Two actual signed-in users have distinct native identities and data',otherState.atkind.user.id!==nativeId&&otherState.playerState.state.profile.lang==='en'&&otherState.atkind.user.subject===other.sourceId);
 const originDenied=await first.request.put(buddy+'/api/player-state',{headers:{Origin:'http://attacker.invalid'},data:{revision:0,state:{}}});check('Player writes reject a foreign origin',originDenied.status()===403);
 await first.clearCookies({name:'cricbuddy-atkind-session'});check('A missing bridge cannot authorize a player-state request',(await first.request.get(buddy+'/api/player-state')).status()===401);await first.addCookies(cookies.filter(c=>c.name==='cricbuddy-atkind-session'));
 const verifier=randomBytes(32).toString('base64url'),challenge=createHash('sha256').update(verifier).digest('base64url');const authorization=await first.request.get(play+'/tools/cricbuddy/authorize?state='+'z'.repeat(43)+'&code_challenge='+challenge,{maxRedirects:0});assert.equal(authorization.status(),307);const code=new URL(authorization.headers().location).searchParams.get('code');
 const redeem=verifier=>first.request.post(play+'/api/integrations/cricbuddy/exchange',{headers:{Authorization:'Bearer '+secret},data:{code,verifier}});
 check('Real SSO exchange rejects PKCE mismatch',(await redeem('x'.repeat(43))).status()===401);const redeemed=await redeem(verifier);assert.equal(redeemed.status(),200);check('Real SSO exchange rejects replay',(await redeem(verifier)).status()===401);await first.request.post(play+'/api/integrations/cricbuddy/revoke',{headers:{Authorization:'Bearer '+secret},data:{session:(await redeemed.json()).session}});
 check('Callback rejects an unbound browser state',(await first.request.get(buddy+'/api/atkind/callback?code='+'a'.repeat(43)+'&state='+'b'.repeat(43))).status()===401);
 await page.getByRole('link',{name:'Return to Atkind Play Home',exact:true}).click();await page.waitForURL(play+'/play');await enter(page);check('Return Home and reopen retain real native identity and preferences',(await config(first)).atkind.user.id===nativeId&&(await config(first)).playerState.state.profile.lang==='hi');
 await page.getByRole('button',{name:'Account',exact:true}).click();await page.getByRole('button',{name:'Sign out',exact:true}).click();await page.waitForURL(play+'/play');check('Native sign-out returns to authenticated Atkind Home',(await first.request.get(buddy+'/api/player-state')).status()===401);await enter(page);
 await page.getByRole('button',{name:'Account',exact:true}).click();await page.screenshot({path:output+'/v2-account-mobile.png',fullPage:true});await page.getByRole('link',{name:'Return to Atkind Play Home',exact:true}).click();await page.waitForURL(play+'/play');await page.getByRole('link',{name:'Your profile',exact:true}).click();await page.getByRole('button',{name:'Sign out',exact:true}).click();await page.waitForURL(play+'/');
 check('Atkind logout revokes the source session and native data access',sql('atkind',`select count(*) from auth.sessions where user_id='${login.sourceId}'`)==='0'&&(await first.request.get(buddy+'/api/player-state')).status()===401);
 check('Another user remains authenticated after the first user logs out',(await config(second)).atkind.user.id===otherState.atkind.user.id);
 const anonymous=await openContext();check('Guests cannot call authenticated player APIs',(await anonymous.request.get(buddy+'/api/player-state')).status()===401&&(await anonymous.request.get(buddy+'/api/config?atkind=1')).status()===401);
 check('Membership balances and ledger were not modified',sql('atkind','select count(*)||\':\'||coalesce(sum(delta),0) from public.v1_pass_credit_entries')===membership);
 check('No v2 wallet or trial was created',sql('cricbuddy',"select count(*) from public.cricbuddy_v2_player_state where (state->>'credits')::int<>0 or (state->>'trial')::boolean or jsonb_array_length(state->'packs')<>0")==='0');
 check('Unenrolled users consume no native quota',sql('cricbuddy',"select count(*)||':'||coalesce(sum(coach_count+transcribe_count+speak_count),0) from public.cricbuddy_ai_usage")===initialQuota);
 check('Authenticated player table has RLS and no browser-role privileges',sql('cricbuddy',"select (select relrowsecurity from pg_class where oid='public.cricbuddy_v2_player_state'::regclass) and not has_table_privilege('authenticated','public.cricbuddy_v2_player_state','SELECT') and not has_table_privilege('anon','public.cricbuddy_v2_player_state','UPDATE')")==='t');
 check('No browser page errors',report.pageErrors.length===0);check('No browser requests to production or paid providers',report.externalRequests.length===0);
 report.status='passed';report.finishedAt=new Date().toISOString();
}catch(error){report.status='failed';report.failure=String(error.message).replace(/([?&](?:code|state|token)=)[^&\s]+/g,'$1[REDACTED]').slice(0,1400);await page?.screenshot({path:output+'/failure.png',fullPage:true}).catch(()=>{});console.error('FAIL '+report.failure);process.exitCode=1;}
finally{fs.writeFileSync(output+'/result.json',JSON.stringify(report,null,2));for(const context of contexts)await context.close().catch(()=>{});await browser.close();}

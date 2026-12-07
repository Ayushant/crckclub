// Real local Next.js + Docker Supabase integration. No mocked Auth/API/database.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {createHash,randomBytes} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {chromium} from 'playwright';

const play='http://localhost:3182',buddy='http://localhost:4173';
const evidence=path.resolve('evidence/cricbuddy-next-sso');fs.mkdirSync(evidence,{recursive:true});
const stateFile='.local/private/integration-browser.json';
const secret=JSON.parse(fs.readFileSync('.local/private/sso-secrets.json','utf8')).shared;
const docker=path.join(process.env.LOCALAPPDATA,'Programs/DockerDesktop/resources/bin/docker.exe');
const report={kind:'Real local applications and Docker Supabase',startedAt:new Date().toISOString(),checks:[],browserErrors:[],unexpectedOrigins:[]};
const check=(name,value=true)=>{assert.ok(value,name);report.checks.push(name);console.log('PASS '+name);};
const sql=(stack,query)=>execFileSync(docker,['exec',`supabase_db_${stack==='atkind'?'atkind-play-local':'cricbuddy-next-local'}`,'psql','-U','postgres','-d','postgres','-At','-v','ON_ERROR_STOP=1','-c',query],{encoding:'utf8',windowsHide:true}).trim();
const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const safeUrl=value=>{try{const u=new URL(value);return u.origin+u.pathname;}catch{return 'invalid URL';}};
const writeReport=()=>fs.writeFileSync(path.join(evidence,'result.json'),JSON.stringify(report,null,2)+'\n');
const browser=await chromium.launch({channel:'chrome',headless:true});
const context=await browser.newContext({viewport:{width:1440,height:1000},...(process.argv.includes('--resume')&&fs.existsSync(stateFile)?{storageState:stateFile}:{})});
const page=await context.newPage();page.setDefaultTimeout(60000);
page.on('pageerror',error=>report.browserErrors.push(error.message.slice(0,300)));
page.on('request',request=>{const u=new URL(request.url());if(['http:','https:'].includes(u.protocol)&&![play,buddy,'http://127.0.0.1:54321','http://127.0.0.1:54421'].includes(u.origin))report.unexpectedOrigins.push(safeUrl(u.href));});
try{
 check('Separate local database containers respond',sql('atkind','select current_database()')==='postgres'&&sql('cricbuddy','select current_database()')==='postgres');
 check('All 12 Atkind migrations applied',Number(sql('atkind','select count(*) from supabase_migrations.schema_migrations'))===12);
 check('Both original CricBuddy local migrations applied',Number(sql('cricbuddy','select count(*) from supabase_migrations.schema_migrations'))===2);
 const initial={atkindUsers:Number(sql('atkind','select count(*) from auth.users')),cricbuddyUsers:Number(sql('cricbuddy','select count(*) from auth.users')),cricbuddyPlayers:Number(sql('cricbuddy','select count(*) from public.players'))};
 const initialFile=path.join(evidence,'initial-empty-databases.json');
 if(!fs.existsSync(initialFile)){check('Fresh databases contain no imported Auth users or player data',Object.values(initial).every(value=>value===0));fs.writeFileSync(initialFile,JSON.stringify(initial,null,2)+'\n');}
 const warm=await Promise.allSettled([
  context.request.get(buddy+'/home'),context.request.get(buddy+'/api/atkind/callback'),
  context.request.post(play+'/api/integrations/cricbuddy/exchange',{data:{}}),context.request.post(play+'/api/integrations/cricbuddy/session',{data:{}}),
  context.request.get(play+'/tools/cricbuddy/authorize?state='+'x'.repeat(43)+'&code_challenge='+'y'.repeat(43),{maxRedirects:0}),
 ]);check('SSO handlers warmed against real running apps',warm.every(value=>value.status==='fulfilled'));
 await page.goto(play,{waitUntil:'domcontentloaded'});
 await page.waitForLoadState('networkidle');
 if(new URL(page.url()).pathname!=='/play'){
  await page.getByRole('button',{name:'Continue with Email',exact:true}).click();
  // Reuse only this check's synthetic local identity on subsequent runs.
  // Request a new real email/PKCE login; never reuse a production identity.
  const previous=sql('atkind',"select email from auth.users where email ~ '^sso-dev-[0-9]+@example[.]test$' order by created_at limit 1");
  const email=previous||`sso-dev-${Date.now()}@example.test`;
  await page.getByLabel('Email address',{exact:true}).fill(email);
  await page.getByRole('button',{name:'Send sign-in link',exact:true}).click();
  await page.getByText(/Check your inbox and spam folder/).waitFor();
  let confirmation;
  for(let attempt=0;attempt<30;attempt++){
   const list=await (await fetch('http://127.0.0.1:54324/api/v1/messages')).json();
   const message=list.messages?.find(item=>item.To?.some(to=>to.Address===email));
   if(message){
    const detail=await (await fetch(`http://127.0.0.1:54324/api/v1/message/${message.ID}`)).json();
    const links=(String(detail.HTML||'')+'\n'+String(detail.Text||'')).match(/https?:\/\/[^\s<>"']+/g)||[];
    confirmation=links.map(link=>link.replaceAll('&amp;','&')).find(link=>link.startsWith('http://127.0.0.1:54321/auth/v1/verify'));
    if(confirmation)break;
   }
   await pause(1000);
  }
  assert.ok(confirmation,'Actual local Supabase email must contain the confirmation URL');
  await page.goto(confirmation,{waitUntil:'domcontentloaded'});
 }
 await page.waitForURL(play+'/play');
 await page.getByRole('link',{name:'Your profile',exact:true}).waitFor();
 await context.storageState({path:stateFile});
 check('Actual Atkind email/PKCE login opens Home');
 const atkindUsersBefore=sql('atkind','select count(*) from auth.users');
 const passCount=sql('atkind','select count(*) from public.v1_pass_periods');
 const creditsBefore=sql('atkind','select coalesce(sum(delta),0) from public.v1_pass_credit_entries');
 await page.screenshot({path:path.join(evidence,'atkind-home-desktop.png'),fullPage:true});
 const navigations=[];
 const track=frame=>{if(frame===page.mainFrame())navigations.push(safeUrl(frame.url()));};page.on('framenavigated',track);
 await page.locator('a[href="/tools/cricbuddy"]').first().click();
 await page.waitForURL(buddy+'/home',{timeout:120000});
 await page.getByRole('heading',{name:'Your Cricket Coach',exact:true}).waitFor();
 page.off('framenavigated',track);
 check('Home card opens the original Next.js CricBuddy dashboard directly');
 check('No separate CricBuddy login, welcome, registration or onboarding navigation',!navigations.some(url=>url.startsWith(buddy)&&['/','/onboarding','/login','/register'].includes(new URL(url).pathname)));
 await context.storageState({path:stateFile});
 const nativeId=sql('cricbuddy',"select id from public.players order by id limit 1");
 check('A distinct native identity is mapped by trusted Atkind metadata',sql('cricbuddy',"select count(*) from auth.users where raw_app_meta_data->>'atkind_issuer'='http://localhost:3182' and raw_app_meta_data->>'atkind_subject' is not null")==='1');
 check('Mapped native subject exactly matches the verified source user',sql('cricbuddy',"select raw_app_meta_data->>'atkind_subject' from auth.users")===sql('atkind','select id from auth.users')&&nativeId!==sql('atkind','select id from auth.users'));
 check('SSO creates no wallet plan, trial or credits',sql('cricbuddy',"select count(*) from public.players where credits_remaining=0 and active_plan='none' and plan_expires_at is null and not has_used_trial and age is null")==='1');
 const cookies=await context.cookies();
 check('Two independent HttpOnly native session cookies',cookies.some(c=>c.name.startsWith('atkind-play-local-auth')&&c.httpOnly)&&cookies.some(c=>c.name.startsWith('cricbuddy-next-local-auth')&&c.httpOnly)&&cookies.some(c=>c.name==='cricbuddy-atkind-bridge'&&c.httpOnly));
 check('SSO credentials are absent from browser-readable state',!(await page.evaluate(()=>document.cookie)).includes('cricbuddy-atkind-bridge')&&!(await page.evaluate(()=>document.cookie)).includes('local-auth')&&!Object.values(await page.evaluate(()=>({...localStorage,...sessionStorage}))).some(value=>/eyJ|sb_secret_/.test(String(value))));
 await page.screenshot({path:path.join(evidence,'cricbuddy-dashboard-desktop.png'),fullPage:true});
 await page.setViewportSize({width:390,height:844});
 await page.screenshot({path:path.join(evidence,'cricbuddy-dashboard-mobile.png'),fullPage:true});
 check('Original mobile dashboard has no horizontal overflow',await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth));
 await page.getByRole('link',{name:'Return to Atkind Play Home',exact:true}).click();
 await page.waitForURL(play+'/play');
 await page.locator('a[href="/tools/cricbuddy"]').first().click();
 await page.waitForURL(buddy+'/home');await page.getByRole('heading',{name:'Your Cricket Coach',exact:true}).waitFor();
 check('Return Home and reopen keeps the same native account',sql('cricbuddy','select count(*) from auth.users')==='1'&&sql('cricbuddy','select id from public.players')===nativeId);
 await page.reload();await page.getByRole('heading',{name:'Your Cricket Coach',exact:true}).waitFor();check('Dashboard reload retains both authenticated sessions');
 await page.getByRole('link',{name:'Account',exact:true}).click();
 const preferredLanguage=await page.getByLabel('Coach Language').inputValue()==='english'?'hinglish':'english';
 await page.getByLabel('Coach Language').selectOption(preferredLanguage);
 await page.getByRole('button',{name:'Save Preferences',exact:true}).click();
 await page.getByText('Coach preferences saved.',{exact:true}).waitFor();
 await page.reload();check('Original preferences save and persist in the native database',await page.getByLabel('Coach Language').inputValue()===preferredLanguage);
 for(const endpoint of ['tutor','dictate','tts']){
  const response=await context.request.post(`${buddy}/api/${endpoint}`,{data:{action:'start',mode:'general'}});
  check(`Authenticated ${endpoint} is paused before provider/wallet work`,response.status()===503&&(await response.json()).error.includes('cost accounting'));
 }
 for(const endpoint of ['onboarding','account/topup']){
  const response=await context.request.post(`${buddy}/api/${endpoint}`,{data:{}});
  check(`SSO cannot grant credits through native ${endpoint}`,response.status()===403);
 }
 check('Paid AI pause created no coaching sessions or turns',sql('cricbuddy','select (select count(*) from public.coaching_sessions)+(select count(*) from public.session_turns)')==='0');
 check('Atkind membership and credit ledger are unchanged',sql('atkind','select count(*) from public.v1_pass_periods')===passCount&&sql('atkind','select coalesce(sum(delta),0) from public.v1_pass_credit_entries')===creditsBefore);
 const existingCookies=await context.cookies();await context.clearCookies({name:'cricbuddy-atkind-bridge'});
 check('Removing the bridge cannot bypass the source-session check',(await context.request.patch(buddy+'/api/account/profile',{data:{preferred_language:'english'}})).status()===401);
 await context.addCookies(existingCookies.filter(cookie=>cookie.name==='cricbuddy-atkind-bridge'));
 const verifier=randomBytes(32).toString('base64url'),challenge=createHash('sha256').update(verifier).digest('base64url'),state=randomBytes(32).toString('base64url');
 const authorize=await context.request.get(`${play}/tools/cricbuddy/authorize?state=${state}&code_challenge=${challenge}`,{maxRedirects:0});
 assert.equal(authorize.status(),307);const code=new URL(authorize.headers().location).searchParams.get('code');assert.ok(code);
 const exchange=async value=>context.request.post(play+'/api/integrations/cricbuddy/exchange',{headers:{authorization:`Bearer ${secret}`},data:{code,verifier:value}});
 check('Real database exchange rejects a mismatched PKCE verifier',(await exchange(randomBytes(32).toString('base64url'))).status()===401);
 const redeemed=await exchange(verifier);assert.equal(redeemed.status(),200);const handoff=await redeemed.json();
 check('Real database exchange rejects a replayed one-time code',(await exchange(verifier)).status()===401);
 await context.request.post(play+'/api/integrations/cricbuddy/revoke',{headers:{authorization:`Bearer ${secret}`},data:{session:handoff.session}});
 const noState=await context.request.get(buddy+'/api/atkind/callback?code='+'x'.repeat(43)+'&state='+'y'.repeat(43));
 check('Native callback rejects an unbound state',noState.status()===503);
 await page.getByRole('button',{name:'Sign Out',exact:true}).click();
 await page.waitForURL(play+'/play');check('Native sign-out returns to authenticated Atkind Home');
 check('Native logout clears native and bridge cookies',(await context.cookies()).every(c=>!c.name.startsWith('cricbuddy-next-local-auth')&&c.name!=='cricbuddy-atkind-bridge'));
 await page.locator('a[href="/tools/cricbuddy"]').first().click();await page.waitForURL(buddy+'/home');await page.getByRole('heading',{name:'Your Cricket Coach',exact:true}).waitFor();
 check('Fresh handoff after native logout preserves account and preferences',sql('cricbuddy','select count(*) from auth.users')==='1'&&sql('cricbuddy',"select preferred_language from public.players") === preferredLanguage);
 await page.getByRole('link',{name:'Return to Atkind Play Home',exact:true}).click();await page.waitForURL(play+'/play');
 await page.getByRole('link',{name:'Your profile',exact:true}).click();
 await page.getByRole('button',{name:'Sign out',exact:true}).click();await page.waitForURL(play+'/');
 check('Atkind logout revokes the actual source Auth session',sql('atkind','select count(*) from auth.sessions')==='0');
 check('CricBuddy rejects a native cookie after source logout',(await context.request.patch(buddy+'/api/account/profile',{data:{preferred_language:'english'}})).status()===401);
 check('No source identities were added during SSO',sql('atkind','select count(*) from auth.users')===atkindUsersBefore);
 const guest=await browser.newContext();const guestPage=await guest.newPage();
 await guestPage.goto(buddy+'/home');await guestPage.waitForURL(buddy+'/');
 check('Unauthenticated visitors cannot enter the native dashboard',(await guest.request.post(buddy+'/api/tutor',{data:{action:'start',mode:'general'}})).status()===401);
 await guestPage.goto(play+'/tools/cricbuddy');await guestPage.waitForURL(url=>url.origin===play&&url.pathname==='/');check('Unauthenticated visitors must authenticate with Atkind');await guest.close();
 check('No unexpected browser page errors',report.browserErrors.length===0);
 check('Browser used local application/Auth endpoints only',report.unexpectedOrigins.length===0);
 report.status='passed';report.finishedAt=new Date().toISOString();
 for(const temporary of [stateFile,path.join(evidence,'failure.png')])if(fs.existsSync(temporary))fs.unlinkSync(temporary);
}catch(error){
 report.status='failed';report.failure=String(error.message).replace(/([?&](?:code|state|token)=)[^&\s]+/g,'$1[REDACTED]').slice(0,1600);report.failedAt=safeUrl(page.url());
 await context.storageState({path:stateFile}).catch(()=>{});
 await page.screenshot({path:path.join(evidence,'failure.png'),fullPage:true}).catch(()=>{});
 console.error('FAIL '+report.failure);process.exitCode=1;
}finally{writeReport();await browser.close();}

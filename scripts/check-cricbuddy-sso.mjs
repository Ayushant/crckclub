// Full local journey with two real apps and two isolated Auth test servers.
// No production configuration, accounts, databases, emails, or AI are used.
import assert from 'node:assert/strict';
import {createHash,createHmac} from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import {spawn} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright';
import {PGlite} from '@electric-sql/pglite';

const play='http://localhost:3290',buddy='http://localhost:4290',authOrigin='http://127.0.0.1:3291',nativeOrigin='http://127.0.0.1:4291';
const secret='isolated-test-client-secret-'.repeat(2),cookieKey='isolated-test-cookie-secret-'.repeat(2),identityKey='isolated-test-identity-secret-'.repeat(2);
const user={id:'11111111-1111-4111-8111-111111111111',email:'player@example.test',aud:'authenticated',role:'authenticated',user_metadata:{full_name:'Local Player'},app_metadata:{provider:'google'},created_at:new Date().toISOString()};
const sessionId='22222222-2222-4222-8222-222222222222';
const nativeUser={...user,id:'33333333-3333-4333-8333-333333333333',email:'synthetic@atkind-sso.invalid',app_metadata:{atkind_issuer:play,atkind_subject:user.id}};
const encode=value=>Buffer.from(JSON.stringify(value)).toString('base64url');
function jwt(subject){const data=encode({alg:'HS256',typ:'JWT'})+'.'+encode({sub:subject,role:'authenticated',aud:'authenticated',session_id:sessionId,iat:Math.floor(Date.now()/1000),exp:Math.floor(Date.now()/1000)+3600});return data+'.'+createHmac('sha256','isolated-auth-fixture').update(data).digest('base64url');}
const access=jwt(user.id),nativeAccess=jwt(nativeUser.id),codes=new Map();
const db=new PGlite();
await db.exec("create role anon; create role authenticated; create role service_role; create schema auth; create table auth.users(id uuid primary key); create table auth.sessions(id uuid primary key,user_id uuid,not_after timestamptz); create function auth.uid() returns uuid language sql stable as 'select null::uuid';");
for(const name of ['20261203211245_launch_core.sql','20261204140000_atkind_passes.sql','20261204180000_atkind_cricbuddy_ai.sql','20261205153944_cricbuddy_sso.sql'])await db.exec(fs.readFileSync('supabase/migrations/'+name,'utf8').replace('create extension if not exists pgcrypto;',''));
await db.query('insert into auth.users values($1)',[user.id]);await db.query('insert into auth.sessions values($1,$2,null)',[sessionId,user.id]);
await db.query('insert into public.profiles(user_id,adult_declared_at) values($1,now())',[user.id]);
const json=(res,status,data)=>{res.writeHead(status,{'Content-Type':'application/json'});res.end(JSON.stringify(data));};
const backendErrors=[];
const server=http.createServer(async(req,res)=>{
 try{
  const url=new URL(req.url,authOrigin);let raw='';for await(const chunk of req)raw+=chunk;const body=raw?JSON.parse(raw):{};
  if(url.pathname==='/auth/v1/authorize'){
   const code=crypto.randomUUID();codes.set(code,url.searchParams.get('code_challenge'));
   const callback=new URL('/auth/callback',play);callback.searchParams.set('code',code);res.writeHead(302,{Location:callback.href});res.end();return;
  }
  if(url.pathname==='/auth/v1/token'){
   if(codes.get(body.auth_code)!==createHash('sha256').update(body.code_verifier||'').digest('base64url'))return json(res,401,{});
   codes.delete(body.auth_code);return json(res,200,{access_token:access,refresh_token:'test-refresh',token_type:'bearer',expires_in:3600,user});
  }
  if(url.pathname==='/auth/v1/user')return json(res,req.headers.authorization==='Bearer '+access?200:401,req.headers.authorization==='Bearer '+access?user:{msg:'Unauthorized'});
  assert.equal(req.headers.apikey,'test-atkind-service-key');
  if(url.pathname==='/rest/v1/cricbuddy_sso_codes'&&req.method==='POST'){
   await db.query('insert into public.cricbuddy_sso_codes(code_hash,user_id,auth_session_id,challenge,display_name,expires_at) values($1,$2,$3,$4,$5,$6)',[body.code_hash,body.user_id,body.auth_session_id,body.challenge,body.display_name,body.expires_at]);return json(res,201,null);
  }
  const rpc=url.pathname.split('/rest/v1/rpc/')[1];
  if(rpc==='cricbuddy_sso_exchange')return json(res,200,(await db.query('select public.cricbuddy_sso_exchange($1,$2,$3) as data',[body.p_code_hash,body.p_challenge,body.p_token_hash])).rows[0].data);
  if(rpc==='cricbuddy_sso_session')return json(res,200,(await db.query('select public.cricbuddy_sso_session($1) as data',[body.p_token_hash])).rows[0].data);
  if(url.pathname==='/rest/v1/v1_pass_periods')return json(res,200,[]);
  throw Error('Unexpected fixture endpoint '+url.pathname);
 }catch(error){backendErrors.push(error.message);json(res,500,{error:'Fixture failed'});}
});
const native=http.createServer(async(req,res)=>{
 try{
  const url=new URL(req.url,nativeOrigin);let raw='';for await(const chunk of req)raw+=chunk;const body=raw?JSON.parse(raw):{};
  if(url.pathname==='/auth/v1/admin/users'){assert.equal(req.headers.apikey,'test-native-service-key');assert.equal(body.app_metadata.atkind_subject,user.id);return json(res,200,nativeUser);}
  if(url.pathname==='/auth/v1/admin/generate_link'){assert.equal(req.headers.apikey,'test-native-service-key');assert.match(body.email,/@atkind-sso.invalid$/);return json(res,200,{...nativeUser,hashed_token:'test-hashed-otp',verification_type:'magiclink'});}
  if(url.pathname==='/auth/v1/verify'){assert.equal(body.token_hash,'test-hashed-otp');return json(res,200,{access_token:nativeAccess,refresh_token:'native-refresh',token_type:'bearer',expires_in:3600,user:nativeUser});}
  if(url.pathname==='/auth/v1/user')return json(res,req.headers.authorization==='Bearer '+nativeAccess?200:401,nativeUser);
  if(url.pathname==='/rest/v1/cricbuddy_ai_usage')return json(res,200,[]);
  if(url.pathname==='/auth/v1/settings')return json(res,200,{external:{google:false}});
  throw Error('Unexpected native fixture endpoint '+url.pathname);
 }catch(error){backendErrors.push(error.message);json(res,500,{error:'Fixture failed'});}
});
await new Promise(resolve=>server.listen(3291,'127.0.0.1',resolve));await new Promise(resolve=>native.listen(4291,'127.0.0.1',resolve));

// Copy source so the user's running Next dev session and env files stay intact.
fs.mkdirSync('.next',{recursive:true});
const existing=fs.readdirSync('.next',{withFileTypes:true}).filter(entry=>entry.isDirectory()&&entry.name.startsWith('cricbuddy-sso-fixture-')).map(entry=>path.resolve('.next',entry.name)).sort((first,second)=>fs.statSync(second).mtimeMs-fs.statSync(first).mtimeMs);
const fixture=existing[0]||fs.mkdtempSync(path.resolve('.next/cricbuddy-sso-fixture-'));
fs.cpSync('src',path.join(fixture,'src'),{recursive:true});
for(const file of ['package.json','package-lock.json','tsconfig.json','next-env.d.ts','next.config.ts','postcss.config.mjs'])fs.copyFileSync(file,path.join(fixture,file));
for(const directory of ['node_modules','public'])if(!fs.existsSync(path.join(fixture,directory)))fs.symlinkSync(path.resolve(directory),path.join(fixture,directory),process.platform==='win32'?'junction':'dir');
const next=spawn(process.execPath,[fileURLToPath(import.meta.resolve('next/dist/bin/next')),'dev','--webpack','--port','3290'],{cwd:fixture,windowsHide:true,env:{...process.env,NEXT_PUBLIC_SUPABASE_URL:authOrigin,NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:'test-public-key',SUPABASE_SECRET_KEY:'test-atkind-service-key',NEXT_PUBLIC_SITE_URL:play,CRICBUDDY_APP_ORIGIN:buddy,CRICBUDDY_SSO_CLIENT_SECRET:secret,ATKIND_V1_AI_ENABLED:'false'},stdio:['ignore','pipe','pipe']});
const original=spawn(process.execPath,['tools/serve.mjs'],{cwd:path.resolve('.local/cricbuddy'),windowsHide:true,env:{...process.env,PORT:'4290',SUPABASE_URL:nativeOrigin,SUPABASE_PUBLISHABLE_KEY:'test-public-key',SUPABASE_SECRET_KEY:'test-native-service-key',ATKIND_PLAY_ORIGIN:play,CRICBUDDY_APP_ORIGIN:buddy,ATKIND_SSO_CLIENT_SECRET:secret,ATKIND_SSO_COOKIE_KEY:cookieKey,ATKIND_SSO_IDENTITY_KEY:identityKey,OPENROUTER_API_KEY:'',GEMINI_API_KEY:'',OPENAI_API_KEY:'',INWORLD_API_KEY:'',REQUIRE_AUTH:'true'},stdio:['ignore','pipe','pipe']});
let log='';for(const child of [next,original]){child.stdout.on('data',chunk=>{log+=chunk;});child.stderr.on('data',chunk=>{log+=chunk;});}
let browser;
try{
 const deadline=Date.now()+90000;
 while(true){try{if((await fetch(play)).ok&&(await fetch(buddy)).ok)break;}catch{}if(Date.now()>deadline||next.exitCode!==null||original.exitCode!==null)throw Error('Fixture startup failed');await new Promise(resolve=>setTimeout(resolve,500));}
 // Compile dev routes before issuing a code with a deliberate 60-second TTL.
 // Production deployments use built routes and do not have this cold compiler.
 for(const route of ['exchange','session','usage','revoke'])assert.equal((await fetch(play+'/api/integrations/cricbuddy/'+route,{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'})).status,401);
 console.log('Local fixture routes ready; checking login and SSO.');
 browser=await chromium.launch({channel:'chrome',headless:true});
 const context=await browser.newContext({viewport:{width:390,height:844}}),page=await context.newPage(),errors=[];
 page.setDefaultTimeout(90000);page.setDefaultNavigationTimeout(90000);
 page.on('pageerror',error=>errors.push(error.message));
 await page.goto(play+'/?auth=1',{waitUntil:'networkidle'});
 await page.getByRole('button',{name:'Continue with Google'}).click();await page.waitForURL(play+'/play');
 console.log('Atkind login reached Home.');
 await page.getByRole('link',{name:/^CricBuddy:/}).click();await page.waitForURL(buddy+'/index.html?atkind=1');
 await page.getByRole('link',{name:'← Atkind Play Home'}).waitFor();
 console.log('Original CricBuddy dashboard opened.');
 assert.match(await page.locator('h1').innerText(),/Hey Local/);
 assert.equal(await page.getByText('Create your profile',{exact:true}).count(),0);
 assert.equal(await page.getByRole('button',{name:'Continue with Google'}).count(),0);
 const cookies=await context.cookies(buddy),bridge=cookies.find(cookie=>cookie.name==='cricbuddy-atkind-session');
 assert.equal(bridge.httpOnly,true);assert.doesNotMatch(await page.evaluate(()=>document.cookie),/cricbuddy-atkind-session/);
 const exposed=await page.evaluate(()=>JSON.stringify({...localStorage})+document.documentElement.innerHTML);
 for(const credential of [secret,cookieKey,identityKey,access,nativeAccess,'test-native-service-key','test-atkind-service-key'])assert.equal(exposed.includes(credential),false);
 const output='.next/cricbuddy-sso-qa';fs.mkdirSync(output,{recursive:true});await page.screenshot({path:output+'/original-dashboard-mobile.png',fullPage:true});
 await page.setViewportSize({width:1440,height:900});await page.screenshot({path:output+'/original-dashboard-desktop.png',fullPage:true});await page.setViewportSize({width:390,height:844});
 await page.getByRole('link',{name:'← Atkind Play Home'}).click();await page.waitForURL(play+'/play');assert.equal(await page.locator('.atk-tools-card').count(),6);
 await page.getByRole('link',{name:/^CricBuddy:/}).click();await page.waitForURL(buddy+'/index.html?atkind=1');await page.getByRole('link',{name:'← Atkind Play Home'}).waitFor();
 await page.reload({waitUntil:'domcontentloaded'});await page.getByRole('heading',{name:/Hey Local/}).waitFor();
 await db.exec('delete from auth.sessions');
 const expired=await context.request.get(buddy+'/api/config?atkind=1');assert.equal(expired.status(),401);
 await page.reload({waitUntil:'domcontentloaded'});await page.getByRole('heading',{name:'CricBuddy connection unavailable'}).waitFor();
 const guest=await browser.newPage();await guest.goto(play+'/tools/cricbuddy',{waitUntil:'networkidle'});assert.equal(new URL(guest.url()).pathname,'/');
 assert.deepEqual(backendErrors,[]);assert.deepEqual(errors,[]);
 const report={fixture:'Two real local apps; isolated Auth services and PGlite',loginToHome:'pass',homeToOriginalDashboard:'pass',noSeparateLoginOrRegistration:'pass',returnHome:'pass',reload:'pass',sourceSessionRevocation:'pass',guestDenied:'pass',browserCredentials:'none',pageErrors:errors};
 fs.writeFileSync(output+'/report.json',JSON.stringify(report,null,2));console.log(JSON.stringify(report,null,2));
}catch(error){console.error(log.slice(-5000));throw error;}
finally{await browser?.close();next.kill();original.kill();server.closeAllConnections();native.closeAllConnections();await Promise.all([new Promise(resolve=>server.close(resolve)),new Promise(resolve=>native.close(resolve))]);await db.close();}

// Real local browser, Auth, PostgreSQL and device storage. No intercepted APIs.
// Exercise content is explicitly labelled synthetic and never published to DB.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {chromium} from 'playwright';
import {createClient} from '@supabase/supabase-js';
import {createHash} from 'node:crypto';
const base='http://localhost:3182',device='http://fitcoach.localhost:3184',out='evidence/fitcoach-simple';fs.mkdirSync(out,{recursive:true});
const env=Object.fromEntries(fs.readFileSync('.env.local','utf8').split(/\r?\n/).filter(l=>l&&!l.startsWith('#')).map(l=>{const i=l.indexOf('=');return [l.slice(0,i),l.slice(i+1)]}));
assert.equal(env.NEXT_PUBLIC_SUPABASE_URL,'http://127.0.0.1:54321');assert.equal(env.NEXT_PUBLIC_SITE_URL,base);
const db=createClient(env.NEXT_PUBLIC_SUPABASE_URL,env.SUPABASE_SECRET_KEY,{auth:{persistSession:false}});
const report={startedAt:new Date().toISOString(),checks:[],pageErrors:[],paidApiRequests:[],screenshots:[],syntheticContentPublished:false,normalReviewedCatalogueCount:JSON.parse(fs.readFileSync('.local/fitcoach-device/manifest.json','utf8')).reviewedProgrammes};
const check=(name,condition=true)=>{assert.ok(condition,name);report.checks.push(name);console.log('PASS '+name);};
const browser=await chromium.launch({channel:'chrome',headless:true});const contexts=[];const captures=[];let qaStaff=null,qaGuardian=null,qaChild=null;
const profile={ageGroup:'18-64',goal:'general',experience:'beginner',sport:'none',location:'home',equipment:['none'],minutes:10,days:2,safety:'none'};
async function context(){const c=await browser.newContext({viewport:{width:390,height:844}});contexts.push(c);c.on('page',p=>{p.setDefaultTimeout(45000);p.on('pageerror',e=>report.pageErrors.push(e.message.slice(0,500)));p.on('request',r=>{if(/openrouter\.ai|inworld\.ai|generativelanguage\.googleapis|api\.openai\.com/.test(r.url()))report.paidApiRequests.push(new URL(r.url()).origin)});});return c;}
async function login(label){
 const c=await context(),page=await c.newPage();const email=`fitcoach-simple-${Date.now()}-${label}@example.test`;
 await page.goto(base,{waitUntil:'networkidle'});await page.getByRole('button',{name:'Continue with Email',exact:true}).click();await page.getByLabel('Email address',{exact:true}).fill(email);await page.getByRole('button',{name:'Send sign-in link',exact:true}).click();await page.getByText(/Check your inbox and spam folder/).waitFor();
 let link;
 for(let i=0;i<30;i++){
  const list=await(await fetch('http://127.0.0.1:54324/api/v1/messages')).json(),mail=list.messages?.find(m=>m.To?.some(t=>t.Address===email));
  if(mail){const detail=await(await fetch('http://127.0.0.1:54324/api/v1/message/'+mail.ID)).json();link=(String(detail.HTML)+'\n'+String(detail.Text)).match(/https?:\/\/[^\s<>"']+/g)?.map(x=>x.replaceAll('&amp;','&')).find(x=>x.startsWith('http://127.0.0.1:54321/auth/v1/verify'));if(link)break;}
  await new Promise(resolve=>setTimeout(resolve,500));
 }
 assert.ok(link,'Local sign-in email received');await page.goto(link,{waitUntil:'networkidle'});await page.waitForURL(base+'/play');
 const exported=await c.request.get(base+'/api/privacy/export');assert.equal(exported.status(),200);const own=await exported.json();
 const user={id:own.account_id,email:own.email};assert.ok(user.id&&user.email===email&&user.email.startsWith('fitcoach-simple-')&&user.email.endsWith('@example.test'));
 return {context:c,page,user,email};
}
async function assess(page,age=/18.*64 years/){
 await page.getByRole('button',{name:/^(Build my workout plan|Update fitness assessment)$/}).first().waitFor();
 const start=page.getByRole('button',{name:'Build my workout plan',exact:true});if(await start.count())await start.click();else await page.getByRole('button',{name:'Update fitness assessment',exact:true}).click();
 for(const [i,choice]of [/^General fitness/,age,/^Beginner/,/^General fitness/,/^Home/,/^No equipment/,/^10 minutes/,/^2 days per week/,/^No known concerns/].entries()){
  await page.locator('.fc2-choices').getByRole('button',{name:choice}).click();if(i<8)await page.getByRole('button',{name:'Next',exact:true}).click();
 }
 await page.getByRole('button',{name:'Create my plan',exact:true}).click();
}
async function dashboard(page){await page.getByRole('heading',{name:"Let's get moving.",exact:true}).waitFor();}
async function shot(page,name,width=390){await page.setViewportSize({width,height:width<600?844:1000});await page.locator('img').evaluateAll(imgs=>Promise.all(imgs.map(img=>img.decode())));check(name+' fits '+width+'px',await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));await page.screenshot({path:`${out}/${name}-${width}.png`,fullPage:true});report.screenshots.push(`${name}-${width}.png`);}
const savedProfile=async id=>{const {data,error}=await db.from('v2_fit_people').select('assessment,age_group').eq('user_id',id).maybeSingle();assert.ifError(error);return data;};
const api=(c,path,data)=>c.request.post(base+path,{headers:{Origin:base},data});
async function clear(page){await page.getByRole('button',{name:'Profile',exact:true}).click();page.once('dialog',d=>d.accept());await page.getByRole('button',{name:'Clear this device',exact:true}).click();await page.getByRole('button',{name:'Build my workout plan',exact:true}).waitFor();}
async function popupSave(page){const pending=page.waitForEvent('popup');await page.getByRole('button',{name:'Save to Atkind account',exact:true}).click();const popup=await pending;await popup.waitForLoadState('networkidle');return popup;}
try{
 const anon=await context(),welcome=await anon.newPage();await welcome.goto(base,{waitUntil:'networkidle'});
 const fitness=welcome.locator('a').filter({hasText:/^Fitness$/});check('Welcome opens FitCoach directly without account verification',(await fitness.getAttribute('href'))===device&&(await fitness.getAttribute('rel'))==='noreferrer');await fitness.click();await welcome.waitForURL(device+'/');await welcome.getByRole('button',{name:'Build my workout plan',exact:true}).waitFor();check('Guests open the approved FitCoach experience without signing in');await shot(welcome,'normal-welcome',360);await shot(welcome,'normal-welcome',1440);
 const adult=await login('adult');qaStaff=adult.user.id;
 const privateRequests=[];adult.page.on('request',r=>{if(new URL(r.url()).origin===device)captures.push(r.allHeaders().then(headers=>privateRequests.push({url:r.url(),headers})));});
 const fitLink=adult.page.getByRole('link',{name:/^FitCoach:/});check('Home uses the cookie-free origin and disables prefetch',(await fitLink.getAttribute('href'))===device&&(await fitLink.getAttribute('rel'))==='noreferrer');await fitLink.click();await adult.page.waitForURL(device+'/');await adult.page.getByRole('button',{name:'Build my workout plan',exact:true}).waitFor();await Promise.all(captures);
 check('No account cookies or referrer reach the device app',privateRequests.length===1&&!privateRequests[0].headers.cookie&&!privateRequests[0].headers.referer);
 const response=await adult.page.reload({waitUntil:'networkidle'});check('Device CSP prohibits network requests',response.headers()['content-security-policy'].includes("connect-src 'none'"));
 const businessRequests=[];adult.page.on('request',r=>businessRequests.push(r.url()));
 await assess(adult.page,/Under 5/);await adult.page.getByRole('heading',{name:'My workout dashboard',exact:true}).waitFor();
 check('Under-5 assessment finishes without guardian cards, login or private links',await adult.page.getByText(/Guardian consent|Create private guardian link|Sign in again/).count()===0);
 check('No reviewed content yields an honest device-only result',await adult.page.getByText(/No reviewed programme currently matches/).count()>0);
 check('Unconsented device assessment makes no HTTP requests',businessRequests.length===0);check('The authenticated platform account receives no anonymous assessment',(await savedProfile(adult.user.id))===null);
 const denied=await adult.context.request.get(base+'/api/v1/fitcoach/personal');check('Account data remains blocked until platform permission',denied.status()===403);
 await adult.page.goto(device+'/local-testing',{waitUntil:'networkidle'});await adult.page.getByText(/Local development test: synthetic profiles/).waitFor();await assess(adult.page,/Under 5/);await dashboard(adult.page);
 check('Synthetic development assessment opens the personalized dashboard directly',await adult.page.getByText('Your plan is ready!',{exact:true}).count()===0);check('Youth can start age-specific device activity without guardian verification',await adult.page.getByRole('button',{name:'Start workout',exact:true}).isEnabled());await shot(adult.page,'synthetic-dashboard',390);
 const activityRequests=[];adult.page.on('request',r=>activityRequests.push(r.url()));
 await adult.page.getByRole('button',{name:'Start workout',exact:true}).click();await adult.page.getByRole('heading',{name:'Synthetic under5 general session',exact:true}).waitFor();
 await new Promise(resolve=>setTimeout(resolve,1500));await adult.page.getByRole('button',{name:'Pause',exact:true}).click();await adult.page.reload({waitUntil:'networkidle'});await adult.page.getByRole('button',{name:'Resume',exact:true}).waitFor();check('Guided workout and paused timer survive a real reload');
 await adult.page.getByRole('button',{name:'Resume',exact:true}).click();const afterReload=activityRequests.length;
 for(let i=0;i<3;i++){
  await adult.page.waitForFunction(()=>[...document.querySelectorAll('button')].some(b=>b.textContent.includes('Mark exercise done')&&!b.disabled),{timeout:30000});
  await adult.page.getByRole('button',{name:'Mark exercise done',exact:true}).click();
  if(i===0){const skip=adult.page.getByRole('button',{name:'Skip rest',exact:true});if(await skip.count())check('Mandatory recovery is enforced by the guided controls',await skip.isDisabled());}
 }
 await adult.page.getByRole('button',{name:'Finish workout',exact:true}).click();await adult.page.getByRole('heading',{name:/Workout complete/}).waitFor();
 check('A real browser completion records exactly three confirmed exercises',JSON.parse(await adult.page.evaluate(()=>localStorage.getItem('atkind-fitcoach-synthetic-v1'))).sessions[0].completedExerciseIds.length===3);
 await adult.page.getByRole('button',{name:'Just right',exact:true}).click();await adult.page.getByRole('button',{name:'Save and continue',exact:true}).click();await dashboard(adult.page);
 await adult.page.getByRole('button',{name:'Progress',exact:true}).click();await adult.page.getByRole('heading',{name:'My progress',exact:true}).waitFor();check('Actual completed history survives the complete workout journey',JSON.parse(await adult.page.evaluate(()=>localStorage.getItem('atkind-fitcoach-synthetic-v1'))).sessions.filter(s=>s.status==='completed').length===1);await shot(adult.page,'synthetic-progress');
 check('Guided activity, recovery, completion and feedback send no requests',activityRequests.length===afterReload);
 await adult.page.getByRole('button',{name:'Profile',exact:true}).click();let settings=await popupSave(adult.page);check('Saving uses central platform settings with the existing login',new URL(settings.url()).pathname==='/account/data'&&await settings.getByRole('button',{name:'Continue with Email',exact:true}).count()===0);
 await settings.getByLabel('Age group for account saving',{exact:true}).selectOption('18-64');await settings.getByRole('checkbox').check();await settings.getByRole('button',{name:'Enable account saving',exact:true}).click();await settings.getByRole('alert').filter({hasText:/does not match/}).waitFor();check('An adult account cannot silently receive an unconsented child profile',(await savedProfile(adult.user.id))===null);await settings.close();
 await clear(adult.page);await assess(adult.page);await dashboard(adult.page);await adult.page.getByRole('button',{name:'Profile',exact:true}).click();settings=await popupSave(adult.page);await settings.waitForURL(base+'/tools/fitcoach/account');await settings.getByRole('heading',{name:'My workout dashboard',exact:true}).waitFor();check('Explicit permission transfers only the matching assessment and opens the saved dashboard',(await savedProfile(adult.user.id))?.assessment?.ageGroup==='18-64');
 await settings.goto(base+'/account/data',{waitUntil:'networkidle'});await settings.getByRole('button',{name:'Turn off account saving',exact:true}).click();await settings.getByRole('button',{name:'Enable account saving',exact:true}).waitFor();check('Central withdrawal blocks further account fitness access',(await adult.context.request.get(base+'/api/v1/fitcoach/personal')).status()===403);await settings.close();
 await adult.page.goto(device+'/',{waitUntil:'networkidle'});await adult.page.getByRole('heading',{name:'My workout dashboard',exact:true}).waitFor();check('Synthetic workouts never enter the normal device catalogue or history',!String(await adult.page.evaluate(()=>localStorage.getItem('atkind-fitcoach-device-v1'))).includes('synthetic-'));
 for(const [age,label]of [[/^5.*12 years/,'5-12'],[/^13.*17 years/,'13-17'],[/^18.*64 years/,'18-64'],[/^65 years/,'65plus']]){
  const c=await context(),page=await c.newPage();await page.goto(device+'/local-testing',{waitUntil:'networkidle'});await assess(page,age);await dashboard(page);check(label+' opens a suitable synthetic dashboard with no identity gate',await page.getByRole('button',{name:'Start workout',exact:true}).isEnabled());await shot(page,'dashboard-'+label,label==='65plus'?1440:360);await page.reload({waitUntil:'networkidle'});await dashboard(page);check(label+' returns directly to the personalized dashboard after reload');
 }
 const child=await login('child');qaChild=child.user.id;await child.page.goto(device+'/local-testing',{waitUntil:'networkidle'});await assess(child.page,/^13.*17 years/);await dashboard(child.page);await child.page.getByRole('button',{name:'Profile',exact:true}).click();const childSettings=await popupSave(child.page);
 await childSettings.getByLabel('Age group for account saving',{exact:true}).selectOption('13-17');await childSettings.getByRole('checkbox').check();await childSettings.getByRole('button',{name:'Enable account saving',exact:true}).click();await childSettings.getByText(/Account saving is waiting for verified guardian permission/).waitFor();check('Child data permission is managed centrally without blocking device workouts',(await savedProfile(child.user.id))?.assessment===null);
 check('Unverified child account cannot upload an assessment',(await api(child.context,'/api/v1/fitcoach/personal/plan',{...profile,ageGroup:'13-17'})).status()===403);
 await childSettings.getByRole('button',{name:'Manage guardian permission',exact:true}).click();const link=childSettings.getByLabel('Private platform consent link',{exact:true});await link.waitFor();const privateLink=await link.inputValue();check('Guardian links exist only in platform settings',new URL(privateLink).pathname==='/account/data/guardian');
 const guardian=await login('guardian');qaGuardian=guardian.user.id;
 // QA-only verification fixture, asserted to be an account created by this run.
 assert.ok(adult.email.startsWith('fitcoach-simple-')&&guardian.email.endsWith('@example.test')&&child.email.endsWith('@example.test'));
 const before=await db.from('staff_roles').select('role').eq('user_id',adult.user.id);assert.equal(before.data.length,0);
 let result=await db.from('staff_roles').insert({user_id:adult.user.id,role:'coach'});assert.ifError(result.error);
 result=await db.rpc('v2_fit_review',{p_actor:adult.user.id,p_action:'guardian-check',p_data:{userId:guardian.user.id,childId:child.user.id,evidence:'SYNTHETIC LOCAL QA ONLY - not actual identity verification',expiresAt:new Date(Date.now()+3600000).toISOString()}});assert.ifError(result.error);
 await guardian.page.goto(privateLink,{waitUntil:'networkidle'});await guardian.page.getByRole('button',{name:'Review consent request',exact:true}).click();await guardian.page.getByRole('checkbox').check();await guardian.page.getByRole('button',{name:'Give consent',exact:true}).click();await guardian.page.getByText('Status: granted',{exact:true}).waitFor();
 await childSettings.getByRole('button',{name:'Check permission status',exact:true}).click();await childSettings.waitForURL(base+'/tools/fitcoach/account');await childSettings.getByRole('heading',{name:'My workout dashboard',exact:true}).waitFor();check('Verified synthetic guardian permission enables the real authenticated account save',(await savedProfile(child.user.id))?.assessment?.ageGroup==='13-17');
 await guardian.page.getByRole('button',{name:'Withdraw consent and stop training',exact:true}).click();await guardian.page.getByText('Status: revoked',{exact:true}).waitFor();check('Guardian withdrawal is enforced immediately at the actual account API',(await child.context.request.get(base+'/api/v1/fitcoach/personal')).status()===403);
 // A device-only medical concern still pauses activity across reloads.
 await child.page.getByRole('button',{name:'Today',exact:true}).click();await child.page.getByRole('button',{name:'Start workout',exact:true}).click();await child.page.getByRole('button',{name:'Report a safety concern and pause training',exact:true}).click();await child.page.getByRole('heading',{name:'Fitness profile',exact:true}).waitFor();await child.page.reload({waitUntil:'networkidle'});check('Device-only safety concerns remain paused after reload',await child.page.getByRole('status').filter({hasText:/Training is paused/}).count()>0);
 // Core visual sources retain all approved markup/artwork; only link destinations
 // and no-referrer/prefetch attributes changed on Welcome and Home.
 const normalise=s=>s.replaceAll('\r\n','\n');let home=normalise(fs.readFileSync('src/components/home-screen.tsx','utf8')).replace("import {fitcoachDeviceOrigin} from '@/lib/fitcoach-device-origin';\n",'').replace("href={tool.art==='fitness'?(fitcoachDeviceOrigin() ?? tool.path):tool.path} rel={tool.art==='fitness'?'noreferrer':undefined} prefetch={tool.art==='fitness'?false:undefined}",'href={tool.path}');
 check('Home design and artwork source are unchanged',home===normalise(fs.readFileSync('.local/fitcoach-qa/home-before.tsx','utf8')));
 const old=JSON.parse(fs.readFileSync(out+'/preserved-before.json','utf8').replace(/^\uFEFF/,''));for(const file of old.filter(f=>!f.Path.endsWith('page.tsx')||/cricbuddy|play/.test(f.Path))){if(file.Path.endsWith('home-screen.tsx'))continue;check('Preserved '+file.Path.split(/[\\/]/).slice(-2).join('/'),createHash('sha256').update(fs.readFileSync(file.Path)).digest('hex').toUpperCase()===file.Hash);}
 await adult.page.getByRole('link',{name:'Back to Atkind Play Home',exact:true}).click();await adult.page.waitForURL(base+'/play');await adult.page.locator('a[href="/tools/cricbuddy"]').first().click();await adult.page.waitForURL(u=>u.origin==='http://localhost:4173'&&u.pathname==='/index.html');await adult.page.locator('.ph-home').waitFor();check('Existing CricBuddy SSO opens the original dashboard without another login',(await adult.context.request.get('http://localhost:4173/api/config?atkind=1')).status()===200);
 check('No paid AI requests were made',report.paidApiRequests.length===0);check('No unexpected browser errors',report.pageErrors.length===0);
 const rows=await db.from('v2_fit_library').select('id',{count:'exact',head:true});check('Synthetic programmes were never published to the account database',rows.count===0);report.passed=true;report.finishedAt=new Date().toISOString();
}catch(error){const redact=s=>s?.replace(/#[A-Za-z0-9_-]{43}/g,'#[redacted]').replace(/([?&](?:token|token_hash|code)=)[^&\s]+/g,'$1[redacted]');report.passed=false;report.error=redact(error.message);error.message=report.error;if(error.stack)error.stack=redact(error.stack);throw error;}
finally{
 if(qaGuardian&&qaChild)await db.from('v2_fit_guardian_checks').delete().eq('guardian_id',qaGuardian).eq('child_id',qaChild);
 if(qaStaff)await db.from('staff_roles').delete().eq('user_id',qaStaff).eq('role','coach');
 fs.writeFileSync(out+'/browser-report.json',JSON.stringify(report,null,2)+'\n');for(const c of contexts)await c.close();await browser.close();
}

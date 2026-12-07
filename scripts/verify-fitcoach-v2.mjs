// Browser -> real email/PKCE authentication -> real local API -> local PostgreSQL.
// No mocked routes, seeded exercise plans, paid provider calls or production access.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {chromium,request as playwrightRequest} from 'playwright';
const base='http://localhost:3182',output='evidence/fitcoach-v2';fs.mkdirSync(output,{recursive:true});
const report={startedAt:new Date().toISOString(),checks:[],screenshots:[],pageErrors:[],paidApiRequests:[],trainingAvailable:false,reason:'No professionally reviewed content has been supplied; unreviewed training stays unavailable.'};
const check=(name,value=true)=>{assert.ok(value,name);report.checks.push(name);console.log('PASS '+name);};
const browser=await chromium.launch({channel:'chrome',headless:true});const contexts=[];
const profile={ageGroup:'18-64',goal:'general',experience:'beginner',sport:'none',location:'home',equipment:['none'],minutes:10,days:2,safety:'none'};
async function login(suffix){
 const context=await browser.newContext({viewport:{width:390,height:844}});contexts.push(context);const page=await context.newPage();page.setDefaultTimeout(60000);
 page.on('pageerror',e=>report.pageErrors.push(e.message));page.on('request',r=>{if(/openrouter\.ai|inworld\.ai|generativelanguage\.googleapis|api\.openai\.com/.test(r.url()))report.paidApiRequests.push(new URL(r.url()).origin)});
 await page.goto(base,{waitUntil:'networkidle'});await page.getByRole('button',{name:'Continue with Email',exact:true}).click();
 const email=`fitcoach-v2-${Date.now()}-${suffix}@example.test`;
 await page.getByLabel('Email address',{exact:true}).fill(email);await page.getByRole('button',{name:'Send sign-in link',exact:true}).click();await page.getByText(/Check your inbox and spam folder/).waitFor();
 let link;
 for(let i=0;i<30;i++){
  const list=await(await fetch('http://127.0.0.1:54324/api/v1/messages')).json();const mail=list.messages?.find(m=>m.To?.some(to=>to.Address===email));
  if(mail){const detail=await(await fetch('http://127.0.0.1:54324/api/v1/message/'+mail.ID)).json();link=(String(detail.HTML)+'\n'+String(detail.Text)).match(/https?:\/\/[^\s<>"']+/g)?.map(x=>x.replaceAll('&amp;','&')).find(x=>x.startsWith('http://127.0.0.1:54321/auth/v1/verify'));if(link)break;}
  await new Promise(resolve=>setTimeout(resolve,500));
 }
 assert.ok(link,'Local Mailpit sign-in link received');await page.goto(link,{waitUntil:'networkidle'});await page.waitForURL(base+'/play');
 await page.locator('a[href="/tools/fitcoach"]').first().click();await page.waitForURL(base+'/tools/fitcoach');await page.getByRole('button',{name:'Build my workout plan',exact:true}).waitFor();
 return {context,page};
}
const snapshot=async context=>{const r=await context.request.get(base+'/api/v1/fitcoach/personal');assert.equal(r.status(),200);return r.json()};
const post=(context,path,data,origin=base)=>context.request.post(base+'/api/v1/fitcoach/personal'+path,{headers:{Origin:origin},data});
async function shot(page,name,width){await page.setViewportSize({width,height:width<600?844:1000});await page.locator('img').evaluateAll(imgs=>Promise.all(imgs.map(img=>img.decode())));check(name+' has no horizontal overflow',await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));await page.screenshot({path:`${output}/${name}-${width}.png`,fullPage:true});report.screenshots.push(`${name}-${width}.png`);}
async function assess(page,age=/18.*64 years/,safety=/No known concerns/){
 const start=page.getByRole('button',{name:'Build my workout plan',exact:true});if(await start.count())await start.click();else await page.getByRole('button',{name:'Update fitness assessment',exact:true}).click();
 const choices=[/^General fitness/,age,/^Beginner/,/^General fitness/,/^Home/,/^No equipment/,/^10 minutes/,/^2 days per week/,safety];
 for(let i=0;i<choices.length;i++){await page.locator('.fc2-choices').getByRole('button',{name:choices[i]}).click();if(i<choices.length-1)await page.getByRole('button',{name:'Next',exact:true}).click();}
 if(safety.source.includes('No known'))await page.getByRole('button',{name:'Create my plan',exact:true}).click();else await page.getByRole('button',{name:'Pause training and return',exact:true}).click();
 await page.getByRole('heading',{name:'Fitness profile',exact:true}).waitFor();
}
try{
 const anonymous=await playwrightRequest.newContext();check('Anonymous personal API is denied',(await anonymous.get(base+'/api/v1/fitcoach/personal')).status()===401);await anonymous.dispose();
 const first=await login('adult');check('Atkind Home opens approved FitCoach v2 with the existing authenticated session');
 let s=await snapshot(first.context);check('First use contains no fake assessment, plan or progress',s.profile===null&&s.plan===null&&s.progress.completedWorkouts===0);
 for(const width of [360,390,1440])await shot(first.page,'welcome',width);
 await first.page.setViewportSize({width:390,height:844});await assess(first.page);
 s=await snapshot(first.context);check('All assessment controls save real preferences',JSON.stringify(s.profile)===JSON.stringify(profile)||Object.entries(profile).every(([k,v])=>JSON.stringify(s.profile[k])===JSON.stringify(v)));
 check('Missing reviewed content returns an honest saved-assessment result',s.plan===null&&/No professionally reviewed/.test(s.notice));
 const exported=await first.context.request.get(base+'/api/privacy/export');const accountExport=await exported.json();
 check('The existing private export includes this account’s actual fitness assessment',exported.status()===200&&accountExport.v2_fit_people?.length===1&&accountExport.v2_fit_people[0].assessment.ageGroup==='18-64');
 check('The private export omits guardian tokens and identity/review evidence',!JSON.stringify(accountExport).includes('token_hash')&&!JSON.stringify(accountExport).includes('evidence_reference'));
 await first.page.reload({waitUntil:'networkidle'});await first.page.getByRole('heading',{name:'Fitness profile',exact:true}).waitFor();check('Assessment survives a real browser reload',(await snapshot(first.context)).profile.ageGroup==='18-64');
 for(const width of [360,390,1440])await shot(first.page,'saved-profile',width);
 await first.page.getByRole('button',{name:'Progress',exact:true}).click();await first.page.getByText('Your completed workouts will appear here.',{exact:true}).waitFor();check('Progress renders factual empty history');await shot(first.page,'progress',390);
 await first.page.getByRole('button',{name:'My plan',exact:true}).click();await first.page.getByText(/No professionally reviewed programme is available/).waitFor();check('My plan has a functioning unavailable state');
 await first.page.getByRole('button',{name:'Today',exact:true}).click();await first.page.getByRole('heading',{name:'Your next step'}).waitFor();check('Today has a functioning first-plan state');
 check('Cross-origin writes are rejected',(await post(first.context,'/plan',profile,'https://untrusted.example')).status()===403);
 check('Client-supplied user IDs are rejected',(await post(first.context,'/plan',{...profile,userId:'22222222-2222-4222-8222-222222222222'})).status()===400);
 check('An unsupported workout cannot be started',(await post(first.context,'/sessions',{workoutId:'22222222-2222-4222-8222-222222222222'})).status()===409);
 const second=await login('guardian');check('Second authenticated account cannot see the first assessment',(await snapshot(second.context)).profile===null);
 const child=await login('youth');await assess(child.page,/Under 5/);s=await snapshot(child.context);
 check('Under-5 onboarding is supported without saving an unconsented assessment',s.guardian.required&&!s.guardian.consented&&s.profile===null&&!s.eligibility.allowed);
 await shot(child.page,'guardian-required',390);
 await child.page.getByRole('button',{name:'Create private guardian link',exact:true}).click();const field=child.page.getByLabel('Guardian link',{exact:true});await field.waitFor();const privateLink=await field.inputValue(),token=new URL(privateLink).hash.slice(1);
 check('Consent uses an expiring private fragment token',new URL(privateLink).pathname==='/tools/fitcoach/guardian'&&token.length===43&&!new URL(privateLink).search);
 check('A child cannot consent to their own training',(await post(child.context,'/guardian',{token,action:'grant',accept:true})).status()===409);
 await second.page.goto(privateLink,{waitUntil:'networkidle'});await second.page.getByRole('button',{name:'Review consent request',exact:true}).click();await second.page.getByText('Status: pending',{exact:true}).waitFor();check('Unverified adults cannot grant guardian consent',await second.page.getByRole('button',{name:'Give consent',exact:true}).isDisabled());
 check('Guardian verification is enforced by the actual API',(await post(second.context,'/guardian',{token,action:'grant',accept:true})).status()===409);await shot(second.page,'guardian-review',390);
 await first.page.getByRole('button',{name:'Profile',exact:true}).click();await assess(first.page,/18.*64 years/,/^Yes, I have a concern/);
 check('Safety report persists a real server-side hold',!(await snapshot(first.context)).eligibility.allowed);
 await first.page.reload({waitUntil:'networkidle'});check('Safety hold survives reload and cannot be cleared by changing preferences',(await(await post(first.context,'/plan',profile)).json()).eligibility.allowed===false);await shot(first.page,'safety-hold',390);
 // Verify queued offline safety persistence with the second account.
 await second.page.goto(base+'/tools/fitcoach',{waitUntil:'networkidle'});await second.page.getByRole('button',{name:'Build my workout plan',exact:true}).waitFor();
 await second.page.getByRole('button',{name:'Build my workout plan',exact:true}).click();
 // Reach safety through actual controls before losing the network.
 for(const choice of [/^General fitness/,/18.*64 years/,/^Beginner/,/^General fitness/,/^Home/,/^No equipment/,/^10 minutes/,/^2 days per week/]){await second.page.locator('.fc2-choices').getByRole('button',{name:choice}).click();await second.page.getByRole('button',{name:'Next',exact:true}).click();}
 await second.page.locator('.fc2-choices').getByRole('button',{name:/^I am not sure/}).click();await second.context.setOffline(true);await second.page.getByRole('button',{name:'Pause training and return',exact:true}).click();await second.page.getByRole('alert').waitFor();check('Offline safety reports show failure and locally block training');
 await second.context.setOffline(false);await second.page.getByRole('button',{name:'Reload',exact:true}).click();await second.page.getByRole('status').filter({hasText:/Training is paused/}).waitFor();check('Offline safety report is replayed to the real server on reconnect',!(await snapshot(second.context)).eligibility.allowed);
 // Preservation: welcome/home files and secure CricBuddy entry remain intact.
 for(const file of JSON.parse(fs.readFileSync(output+'/preserved-before.json','utf8'))){const sha=createHash('sha256').update(fs.readFileSync(file.Path)).digest('hex').toUpperCase();check('Preserved '+file.Path.split(/[\\/]/).slice(-2).join('/'),sha===file.Hash);}
 await first.page.getByRole('link',{name:'Back to Atkind Play Home',exact:true}).click();await first.page.waitForURL(base+'/play');await first.page.locator('a[href="/tools/cricbuddy"]').first().click();await first.page.waitForURL(u=>u.origin==='http://localhost:4173'&&u.pathname==='/index.html',{timeout:90000});await first.page.locator('.ph-home').waitFor();
 const buddy=await first.context.request.get('http://localhost:4173/api/config?atkind=1');check('CricBuddy secure SSO still opens the original dashboard without another login',buddy.status()===200);await shot(first.page,'cricbuddy-preserved',390);
 check('FitCoach makes no paid AI requests',report.paidApiRequests.length===0);check('Browser has no JavaScript errors',report.pageErrors.length===0);
 report.finishedAt=new Date().toISOString();report.passed=true;
}catch(error){report.passed=false;report.error=error.message;throw error;}
finally{fs.writeFileSync(output+'/browser-report.json',JSON.stringify(report,null,2)+'\n');for(const context of contexts)await context.close();await browser.close();}

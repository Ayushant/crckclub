// Real local browser/Auth/SSO and source-change reload verification. No API mocks.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {createHmac} from 'node:crypto';
import {chromium} from 'playwright';
import {createClient} from '@supabase/supabase-js';
const base='http://localhost:3000',device='http://fitcoach.localhost:3184',buddy='http://localhost:4173';
const output='evidence/platform-development';fs.mkdirSync(output,{recursive:true});
const env=file=>Object.fromEntries(fs.readFileSync(file,'utf8').split(/\r?\n/).filter(line=>line&&!line.startsWith('#')).map(line=>{const i=line.indexOf('=');return [line.slice(0,i),line.slice(i+1)]}));
const a=env('.env.local'),c=env('.local/cricbuddy-v2/.env.local');assert.equal(a.NEXT_PUBLIC_SITE_URL,base);assert.equal(a.NEXT_PUBLIC_SUPABASE_URL,'http://127.0.0.1:54321');assert.equal(c.SUPABASE_URL,'http://127.0.0.1:54421');assert.equal(c.ATKIND_PLAY_ORIGIN,base);
const atkind=createClient(a.NEXT_PUBLIC_SUPABASE_URL,a.SUPABASE_SECRET_KEY,{auth:{persistSession:false}}),cricket=createClient(c.SUPABASE_URL,c.SUPABASE_SECRET_KEY,{auth:{persistSession:false}});
const report={checks:[],screenshots:[],pageErrors:[],paidApiRequests:[],apiMocks:false};
const check=(name,value=true)=>{assert.ok(value,name);report.checks.push(name);console.log('PASS '+name);};
const browser=await chromium.launch({channel:'chrome',headless:true}),context=await browser.newContext({viewport:{width:390,height:844}});
context.on('page',page=>{page.setDefaultTimeout(45000);page.on('pageerror',e=>report.pageErrors.push(e.message.slice(0,300)));page.on('request',r=>{if(/openrouter\.ai|inworld\.ai|generativelanguage\.googleapis|api\.openai\.com/.test(r.url()))report.paidApiRequests.push(new URL(r.url()).origin);});});
const fit=await context.newPage(),main=await context.newPage();let userId,nativeId;const email='platform-workflow-'+Date.now()+'@example.test';
const paths={fit:'src/app/tools/fitcoach/fitcoach-unified-home.css',main:'src/app/globals.css',cric:'.local/cricbuddy-v2/public/style.css'},originals=Object.fromEntries(Object.entries(paths).map(([key,file])=>[key,fs.readFileSync(file)]));let restored=false;
const state=()=>fit.evaluate(()=>JSON.parse(localStorage.getItem('atkind-fitcoach-device-v1')));
const home=page=>page.getByRole('heading',{name:'My plan',exact:true}).waitFor();
try{
 await main.goto(base,{waitUntil:'domcontentloaded'});const link=main.locator('a').filter({hasText:/^Fitness$/});check('Port 3000 links to isolated FitCoach',(await link.getAttribute('href'))===device);
 await fit.bringToFront();await fit.goto(device,{waitUntil:'domcontentloaded'});await fit.getByRole('heading',{name:'What is your main goal?',exact:true}).waitFor();
 const status=await fit.evaluate(()=>fetch('/__dev/status').then(r=>r.json()));check('FitCoach serves the current source in watch mode',status.watch&&!status.error);
 for(const [i,name]of [/^General fitness/,/18.*64 years/,/^Beginner/,/^General fitness/,/^Home/,/^No equipment/,/^10 minutes/,/^2 days per week/,/^No known concerns/].entries()){await fit.locator('.fc2-choices').getByRole('button',{name}).click({force:true});if(i<8)await fit.getByRole('button',{name:'Next',exact:true}).click({force:true});}
 await fit.getByRole('button',{name:'Create my plan',exact:true}).click();await home(fit);
 check('Unified Home V2 is the actual dashboard',await fit.locator('.fcu-top > *').count()===3&&await fit.locator('.fc2-nav button').count()===3&&await fit.locator('.fc2-nav').getByRole('button',{name:'Home',exact:true}).count()===1);
 for(const [selector,file]of [['.fcu-heading','equipment'],['.fcu-program','dumbbell'],['.fc2-today','ball']]){const expected='data:image/webp;base64,'+fs.readFileSync('public/fitcoach/unified-home/'+file+'.webp').toString('base64');check('Approved '+file+' artwork is loaded',(await fit.locator(selector).evaluate(el=>getComputedStyle(el,'::after').backgroundImage)).includes(expected));}
 for(const width of [390,768,1440]){await fit.setViewportSize({width,height:width<600?844:1000});check(width+'px unified layout fits',await fit.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));const file='fitcoach-unified-'+width+'.png';await fit.screenshot({path:output+'/'+file,fullPage:true});report.screenshots.push(file);}
 await fit.getByRole('button',{name:'Start workout',exact:true}).click();await fit.getByText('GUIDED WORKOUT',{exact:true}).waitFor();await fit.getByRole('button',{name:'Pause',exact:true}).click();await fit.getByRole('button',{name:'Resume',exact:true}).waitFor();const before=await state();
 fs.writeFileSync(paths.fit,Buffer.concat([originals.fit,Buffer.from('\n:root{--fitcoach-dev-reload-probe:1}\n')]));
 await fit.waitForFunction(()=>getComputedStyle(document.documentElement).getPropertyValue('--fitcoach-dev-reload-probe').trim()==='1',{},{timeout:60000});await fit.getByRole('button',{name:'Resume',exact:true}).waitFor();
 check('FitCoach source edit appears automatically and preserves workout state',(await state()).sessions[0].id===before.sessions[0].id&&(await state()).sessions[0].status==='paused'&&(await state()).plans[0].id===before.plans[0].id);
 fs.writeFileSync(paths.main,Buffer.concat([originals.main,Buffer.from('\n:root{--atkind-dev-reload-probe:1}\n')]));
 await main.waitForFunction(()=>getComputedStyle(document.documentElement).getPropertyValue('--atkind-dev-reload-probe').trim()==='1',{},{timeout:60000});check('Atkind source edit hot-reloads on port 3000');
 for(const [key,file]of Object.entries(paths))fs.writeFileSync(file,originals[key]);restored=true;
 await fit.waitForFunction(()=>!getComputedStyle(document.documentElement).getPropertyValue('--fitcoach-dev-reload-probe').trim(),{},{timeout:60000});await main.waitForFunction(()=>!getComputedStyle(document.documentElement).getPropertyValue('--atkind-dev-reload-probe').trim(),{},{timeout:60000});await fit.getByRole('button',{name:'Resume',exact:true}).waitFor();check('Both source probes restored; persisted training remains intact',(await state()).sessions[0].id===before.sessions[0].id);
 await main.bringToFront();await main.getByRole('button',{name:'Continue with Email',exact:true}).click();await main.getByLabel('Email address',{exact:true}).fill(email);await main.getByRole('button',{name:'Send sign-in link',exact:true}).click();await main.getByText(/Check your inbox and spam folder/).waitFor();
 let magic;
 for(let i=0;i<50;i++){const messages=await(await fetch('http://127.0.0.1:54324/api/v1/messages')).json(),mail=messages.messages?.find(m=>m.To?.some(t=>t.Address===email));if(mail){const detail=await(await fetch('http://127.0.0.1:54324/api/v1/message/'+mail.ID)).json();magic=(String(detail.HTML)+'\n'+String(detail.Text)).match(/https?:\/\/[^\s<>"']+/g)?.map(url=>url.replaceAll('&amp;','&')).find(url=>url.startsWith('http://127.0.0.1:54321/auth/v1/verify'));if(magic)break;}await new Promise(resolve=>setTimeout(resolve,300));}
 assert.ok(magic,'Local sign-in email received');check('Local Auth sends the callback to port 3000',new URL(magic).searchParams.get('redirect_to')?.startsWith(base+'/auth/callback'));
 await main.goto(magic,{waitUntil:'domcontentloaded'});await main.waitForURL(base+'/play');const exported=await(await context.request.get(base+'/api/privacy/export')).json();userId=exported.account_id;assert.ok(userId&&exported.email===email);check('Real email/PKCE login reaches canonical Home');
 await main.getByRole('link',{name:/^CricBuddy:/}).click();await main.waitForURL(buddy+'/index.html?atkind=1');
 const config=await main.evaluate(()=>fetch('/api/config?atkind=1').then(r=>r.json()));assert.ok(config.atkind?.user?.id);nativeId=config.atkind.user.id;
 const native=await cricket.auth.admin.getUserById(nativeId);assert.ifError(native.error);const expected=createHmac('sha256',c.ATKIND_SSO_IDENTITY_KEY).update(c.ATKIND_SSO_IDENTITY_ISSUER+'\n'+userId).digest('hex')+'@atkind-sso.invalid';
 check('CricBuddy SSO keeps the stable native identity namespace',native.data.user.email===expected&&native.data.user.app_metadata.atkind_issuer===c.ATKIND_SSO_IDENTITY_ISSUER&&native.data.user.app_metadata.atkind_subject===userId);
 const dev=await main.evaluate(()=>fetch('/__dev/status').then(r=>r.json()));check('CricBuddy React source and assets are watched',dev.watch&&!dev.error);
 restored=false;fs.writeFileSync(paths.cric,Buffer.concat([originals.cric,Buffer.from('\n:root{--cricbuddy-dev-reload-probe:1}\n')]));
 await main.waitForFunction(()=>getComputedStyle(document.documentElement).getPropertyValue('--cricbuddy-dev-reload-probe').trim()==='1',{},{timeout:60000});await main.getByRole('link',{name:'Return to Atkind Play Home',exact:true}).waitFor();
 const afterReload=await main.evaluate(()=>fetch('/api/config?atkind=1').then(r=>r.json()));check('CricBuddy hot reload preserves native identity and player preferences',afterReload.atkind.user.id===nativeId&&JSON.stringify(afterReload.playerState.state.profile)===JSON.stringify(config.playerState.state.profile));
 fs.writeFileSync(paths.cric,originals.cric);await main.waitForFunction(()=>!getComputedStyle(document.documentElement).getPropertyValue('--cricbuddy-dev-reload-probe').trim(),{},{timeout:60000});await main.getByRole('link',{name:'Return to Atkind Play Home',exact:true}).waitFor();restored=true;check('CricBuddy source probe restored');
 check('CricBuddy returns to canonical Home',config.atkind.homeUrl===base+'/play');await main.getByRole('link',{name:'Return to Atkind Play Home',exact:true}).click();await main.waitForURL(base+'/play');
 const rows=await atkind.from('v2_fit_exercises').select('id',{count:'exact',head:true});assert.ifError(rows.error);check('Imported catalogue preserved after local Auth restart',rows.count===78);check('No paid AI requests',report.paidApiRequests.length===0);check('No runtime JavaScript errors',report.pageErrors.length===0);fs.writeFileSync(output+'/report.json',JSON.stringify(report,null,2));
}catch(error){report.failure=error.message.replace(/https?:\/\/\S+/g,'[redacted URL]');fs.writeFileSync(output+'/report.json',JSON.stringify(report,null,2));throw Error(report.failure);}
finally{
 if(!restored)for(const [key,file]of Object.entries(paths))fs.writeFileSync(file,originals[key]);
 // Only the exact synthetic accounts created above may be removed.
 if(nativeId&&userId){const found=await cricket.auth.admin.getUserById(nativeId);if(found.data.user?.app_metadata.atkind_subject===userId)await cricket.auth.admin.deleteUser(nativeId);}
 if(userId){const found=await atkind.auth.admin.getUserById(userId);if(found.data.user?.email===email&&email.startsWith('platform-workflow-'))await atkind.auth.admin.deleteUser(userId);}
 await context.close();await browser.close();
}

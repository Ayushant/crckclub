// Real local UI, local Auth and database. No request interception or paid providers.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {chromium} from 'playwright';
import {createClient} from '@supabase/supabase-js';
const base='http://localhost:3000',folder='evidence/fuel-planner',key='atkind-fuel-device-v1';fs.mkdirSync(folder,{recursive:true});
const env=Object.fromEntries(fs.readFileSync('.env.local','utf8').split(/\r?\n/).filter(x=>x&&!x.startsWith('#')).map(x=>{const i=x.indexOf('=');return [x.slice(0,i),x.slice(i+1)]}));
assert.equal(env.NEXT_PUBLIC_SITE_URL,base);assert.equal(env.NEXT_PUBLIC_SUPABASE_URL,'http://127.0.0.1:54321');
const db=createClient(env.NEXT_PUBLIC_SUPABASE_URL,env.SUPABASE_SECRET_KEY,{auth:{persistSession:false}});
const report={checks:[],screenshots:[],errors:[],external:[]};
const check=(name,value=true)=>{assert.ok(value,name);report.checks.push(name);console.log('PASS '+name);};
const protectedFiles=['src/app/tools/fitcoach/fitcoach-v2-client.tsx','src/lib/fitcoach-device.ts','src/app/tools/cricbuddy/page.tsx','src/app/play/page.tsx'];
const hash=file=>createHash('sha256').update(fs.readFileSync(file)).digest('hex'),before=protectedFiles.map(hash);
const browser=await chromium.launch({channel:'chrome',headless:true});const context=await browser.newContext({viewport:{width:390,height:844},permissions:['clipboard-read','clipboard-write']});
const p=await context.newPage();p.setDefaultTimeout(20000);p.on('pageerror',e=>report.errors.push(e.message));p.on('request',r=>{if(!['localhost','127.0.0.1'].includes(new URL(r.url()).hostname))report.external.push(new URL(r.url()).origin);});
const tab=name=>p.getByRole('navigation',{name:'Fuel screens'}).getByRole('button',{name,exact:true});
const state=()=>p.evaluate(key=>JSON.parse(localStorage.getItem(key)),key);
async function shot(name,width){await p.setViewportSize({width,height:900});check(name+' fits',await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));await p.screenshot({path:`${folder}/${name}.png`,fullPage:true});report.screenshots.push(name+'.png');}
let userId;
try{
 await p.goto(base+'/tools/fuel',{waitUntil:'networkidle'});await p.getByRole('heading',{name:'Your food assessment'}).waitFor();
 check('Anonymous device-only access has no verification gate',p.url()===base+'/tools/fuel');
 await p.evaluate(()=>{localStorage.setItem('fuel-other-tool-sentinel','unchanged');});
 await p.getByLabel('Age group',{exact:true}).selectOption('5-12');await p.getByLabel('Food preference',{exact:true}).selectOption('vegan');await p.getByLabel('milk',{exact:true}).check();await p.getByLabel('Regional cuisine',{exact:true}).selectOption('south');
 await p.getByRole('button',{name:'Generate my weekly plan',exact:true}).click();await p.getByRole('region',{name:'My meal plan'}).waitFor();
 check('Assessment generates 7 days with 4 meal slots',(await state()).plan.length===28);
 check('Child guidance is age appropriate',await p.getByText(/Balanced meals for growth and everyday play/).count()>0);
 const first=p.locator('.fuel-meals select').first(),old=await first.inputValue();const alternative=await first.locator('option').evaluateAll((nodes,old)=>nodes.map(n=>n.value).find(v=>v!==old),old);await first.selectOption(alternative);
 check('Individual meal substitution saved',(await state()).plan[0].mealId===alternative);
 await tab('Grocery').click();check('Groceries generated and combined',(await state()).groceries.length>5&&new Set((await state()).groceries.map(i=>i.id)).size===(await state()).groceries.length);
 const grocery=(await state()).groceries[0];await p.getByRole('checkbox',{name:'Bought '+grocery.name,exact:true}).check();await p.getByLabel('Quantity for '+grocery.name,{exact:true}).fill('123');
 await p.getByLabel('Add grocery item',{exact:true}).fill('Test seasonal vegetable');await p.getByRole('button',{name:'Add item',exact:true}).click();
 await p.getByRole('button',{name:'Copy unchecked items',exact:true}).click();check('Copy contains manual item and excludes checked grocery',(await p.evaluate(()=>navigator.clipboard.readText())).includes('Test seasonal vegetable')&&!(await p.evaluate(()=>navigator.clipboard.readText())).includes(grocery.name+':'));
 check('Grocery edits persist',(await state()).groceries[0].checked&&(await state()).groceries[0].quantity===123);
 await shot('grocery-390',390);
 await tab('Water').click();await p.getByRole('button',{name:'Add a glass',exact:true}).click();await p.getByRole('button',{name:'Add a glass',exact:true}).click();const waterDay=await p.getByLabel('Water log date').inputValue();check('Water increments saved',(await state()).water[waterDay]===2);
 const yesterday=new Date(Date.parse(waterDay+'T12:00:00Z')-86400000).toISOString().slice(0,10);await p.getByLabel('Water log date').fill(yesterday);await p.getByRole('button',{name:'Add a glass',exact:true}).click();await p.reload({waitUntil:'networkidle'});await tab('Water').click();check('Daily water and history survive reload',(await state()).water[waterDay]===2&&(await state()).water[yesterday]===1);
 await tab('Profile').click();check('Children remain device only',await p.getByRole('button',{name:'Save to account',exact:true}).count()===0);
 await p.getByLabel('Age group',{exact:true}).selectOption('18-64');await p.getByLabel('Food preference',{exact:true}).selectOption('eggetarian');await p.getByLabel('Budget',{exact:true}).selectOption('moderate');await p.getByLabel('Daily meal frequency',{exact:true}).selectOption('5');await p.getByRole('button',{name:'Save preferences and update plan',exact:true}).click();
 check('Profile updates regenerate compatible five-slot week',(await state()).plan.length===35&&(await state()).profile.diet==='eggetarian');
 const generation=(await state()).generation;await p.getByRole('button',{name:'Regenerate week',exact:true}).click();check('Full regeneration works',(await state()).generation===generation+1);
 await p.getByRole('button',{name:'Daily view',exact:true}).click();check('Daily view shows five meals',await p.locator('.fuel-meals article').count()===5);await p.getByRole('button',{name:'Weekly view',exact:true}).click();
 for(const width of [390,768,1440])await shot('plan-'+width,width);
 await p.getByRole('button',{name:'Generate this day',exact:true}).click();check('Daily generation replaces selected plan',(await state()).plan.length===5);
 // Existing account/Auth path: only this newly created synthetic account is modified/removed.
 const email='fuel-planner-'+Date.now()+'@example.test';await p.goto(base,{waitUntil:'networkidle'});await p.getByRole('button',{name:'Continue with Email',exact:true}).click();await p.getByLabel('Email address',{exact:true}).fill(email);await p.getByRole('button',{name:'Send sign-in link',exact:true}).click();await p.getByText(/Check your inbox and spam folder/).waitFor();
 let link;for(let i=0;i<35;i++){const mail=await(await fetch('http://127.0.0.1:54324/api/v1/messages')).json();const found=mail.messages?.find(m=>m.To?.some(t=>t.Address===email));if(found){const detail=await(await fetch('http://127.0.0.1:54324/api/v1/message/'+found.ID)).json();link=(String(detail.HTML)+' '+String(detail.Text)).match(/https?:\/\/[^\s<>"']+/g)?.map(v=>v.replaceAll('&amp;','&')).find(v=>v.startsWith('http://127.0.0.1:54321/auth/v1/verify'));if(link)break;}await new Promise(r=>setTimeout(r,300));}
 assert.ok(link);await p.goto(link,{waitUntil:'networkidle'});await p.waitForURL(base+'/play');const exported=await(await context.request.get(base+'/api/privacy/export')).json();userId=exported.account_id;assert.equal(exported.email,email);
 const declaration=await db.from('profiles').select('adult_declared_at').eq('user_id',userId).maybeSingle();assert.ifError(declaration.error);check('No extra age declaration is required',!declaration.data?.adult_declared_at);
 await p.goto(base+'/tools/fuel',{waitUntil:'networkidle'});await tab('Profile').click();await p.getByRole('checkbox',{name:/Save my adult food preferences/}).check();await p.getByRole('button',{name:'Save to account',exact:true}).click();await p.getByText('Fuel saved to your Atkind account.',{exact:true}).waitFor();
 const stored=await db.from('v2_fuel_state').select('state,revision').eq('user_id',userId).single();assert.ifError(stored.error);check('Real account save stores exact plan and hydration',JSON.stringify(stored.data.state.plan)===JSON.stringify((await state()).plan)&&stored.data.state.water[waterDay]===2);
 const snapshot=await state(),headers={origin:base};const save={state:snapshot,revision:stored.data.revision,consent:true};
 const current=await context.request.put(base+'/api/v1/fuel/state',{headers,data:save});check('Revision update succeeds',current.status()===200);
 const stale=await context.request.put(base+'/api/v1/fuel/state',{headers,data:save});check('Stale account edits do not overwrite data',stale.status()===409);
 const minor=await context.request.put(base+'/api/v1/fuel/state',{headers,data:{...save,state:{...snapshot,profile:{...snapshot.profile,ageGroup:'5-12'}}}});check('Backend rejects child profile uploads',minor.status()===403);
 const forged=await context.request.put(base+'/api/v1/fuel/state',{headers:{origin:'https://elsewhere.example'},data:save});check('Cross-origin writes rejected',forged.status()===403);
 p.once('dialog',d=>d.accept());await p.getByRole('button',{name:'Load account data',exact:true}).click();await p.getByText('Account data loaded onto this device.',{exact:true}).waitFor();check('Account load roundtrip preserves state',JSON.stringify((await state()).plan)===JSON.stringify(snapshot.plan));
 const privacy=await(await context.request.get(base+'/api/privacy/export')).json();check('Account privacy export includes Fuel',privacy.fuel?.length===1);
 await tab('Profile').click();p.once('dialog',d=>d.accept());await p.getByRole('button',{name:'Remove account copy',exact:true}).click();await p.getByText('Account Fuel copy removed. Device data retained.',{exact:true}).waitFor();check('Account removal retains device plan',(await state()).plan.length===5);
 check('Other tool browser data retained',await p.evaluate(()=>localStorage.getItem('fuel-other-tool-sentinel'))==='unchanged');check('Other tool sources unchanged',protectedFiles.every((file,i)=>hash(file)===before[i]));check('No runtime errors',report.errors.length===0);check('No external or paid provider requests',report.external.length===0);
}catch(e){report.failure=e.message;report.screen=(await p.locator('body').innerText()).slice(0,5000);await p.screenshot({path:folder+'/failure.png',fullPage:true});throw e;}finally{fs.writeFileSync(folder+'/report.json',JSON.stringify(report,null,2));if(userId){const own=await db.auth.admin.getUserById(userId);if(own.data.user?.email?.startsWith('fuel-planner-')&&own.data.user.email.endsWith('@example.test'))await db.auth.admin.deleteUser(userId);}await browser.close();}

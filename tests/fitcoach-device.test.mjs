import test from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {syntheticCatalogue} from '../scripts/fitcoach-synthetic.mjs';
const bundle=await build({entryPoints:['src/lib/fitcoach-device.ts'],bundle:true,write:false,format:'esm',platform:'node',target:'node24'});
const folder=path.resolve('.local/fitcoach-qa');fs.mkdirSync(folder,{recursive:true});const compiled=path.join(folder,`device-engine-${process.pid}.mjs`);fs.writeFileSync(compiled,bundle.outputFiles[0].text);process.on('exit',()=>{try{fs.unlinkSync(compiled)}catch{}});
const {createDeviceFitCoach}=await import(pathToFileURL(compiled).href);
const profile={ageGroup:'18-64',goal:'general',experience:'beginner',sport:'none',location:'home',equipment:['none'],minutes:10,days:2,safety:'none'};
function device(catalogue=syntheticCatalogue()){
 let now=Date.parse('2026-12-06T10:00:00Z'),saved=null;
 const storage={read:()=>saved,write:value=>{saved=value},clear:()=>{saved=null}};
 const options={now:()=>now,storage},api=createDeviceFitCoach(catalogue,options);
 return {api,options,forward:ms=>{now+=ms},saved:()=>saved,reload:()=>createDeviceFitCoach(catalogue,options)};
}
test('all ages can plan immediately without login, guardian links or identity fields',async()=>{
 for(const ageGroup of ['under5','5-12','13-17','18-64','65+']){
  const d=device();const first=await d.api.load();assert.equal(first.profile,null);
  const s=await d.api.generate({...profile,ageGroup});assert.ok(s.plan);assert.equal(s.profile.ageGroup,ageGroup);assert.equal(s.guardian.required,false);assert.equal(s.eligibility.allowed,true);
  assert.equal(s.today.exercises[0].phase,'warmup');assert.equal(s.today.exercises.at(-1).phase,'cooldown');
  assert.equal((await d.reload().load()).plan.id,s.plan.id);
  assert.ok(!/user_id|email|guardian_id|accountKey|token|deviceId|visitorId/.test(d.saved()));
 }
});
test('missing reviewed content is honest and does not substitute adult routines for children',async()=>{
 const d=device([]),s=await d.api.generate({...profile,ageGroup:'5-12'});assert.equal(s.plan,null);assert.match(s.notice,/No reviewed programme/);assert.equal(s.profile.ageGroup,'5-12');assert.equal(s.progress.completedWorkouts,0);
 const adultOnly=device(syntheticCatalogue().filter(l=>l.content.age_group==='18-64'));assert.equal((await adultOnly.api.generate({...profile,ageGroup:'13-17'})).plan,null);
});
test('matching respects goal, age, experience, sport, equipment, location, time and frequency',async()=>{
 const catalogue=syntheticCatalogue().filter(l=>l.content.age_group==='65+'&&l.content.goal==='mobility').map(l=>({...l,content:{...l.content,minutes:15,sports:['cricket'],locations:['gym'],equipment:['bands']}}));
 const d=device(catalogue),match={...profile,ageGroup:'65+',goal:'mobility',sport:'cricket',location:'gym',equipment:['bands'],minutes:20};
 assert.ok((await d.api.generate(match)).plan);
 for(const patch of [{goal:'general'},{sport:'none'},{location:'home'},{equipment:['none']},{minutes:10}])assert.equal((await d.api.generate({...match,...patch})).plan,null);
});
test('persistent activity and recovery timers enforce sequence, pause/resume and confirmed completion',async()=>{
 const d=device();let s=await d.api.generate(profile);s=await d.api.start(s.today.id);const id=s.session.id;
 assert.equal((await d.api.start(s.today.id)).session.id,id);
 await assert.rejects(d.api.session(id,{action:'next',exerciseId:'synthetic-main'}),/in order/);
 await assert.rejects(d.api.session(id,{action:'complete'}),/every exercise/);
 await assert.rejects(d.api.session(id,{action:'next',exerciseId:'synthetic-warmup'}),/minimum activity/);
 d.forward(11000);s=await d.api.session(id,{action:'next',exerciseId:'synthetic-warmup'});assert.equal(s.session.index,1);
 assert.equal((await d.api.session(id,{action:'next',exerciseId:'synthetic-warmup'})).session.index,1);
 await assert.rejects(d.api.session(id,{action:'skip-rest'}),/minimum recovery/);
 await d.api.session(id,{action:'pause'});d.forward(120000);s=await d.reload().session(id,{action:'resume'});assert.ok(Date.parse(s.session.restUntil)>Date.parse(s.serverTime));
 d.forward(13000);await d.api.session(id,{action:'next',exerciseId:'synthetic-main'});d.forward(11000);await d.api.session(id,{action:'next',exerciseId:'synthetic-cooldown'});
 s=await d.api.session(id,{action:'complete'});assert.equal(s.progress.completedWorkouts,1);assert.equal(s.progress.completedExercises,3);assert.equal(s.progress.completedMinutes,0);
 assert.equal((await d.api.session(id,{action:'complete'})).progress.completedWorkouts,1);
 assert.equal((await d.reload().load()).session.id,id,'feedback remains available after reload');
 await d.api.feedback(id,'hard');await assert.rejects(d.api.feedback(id,'easy'),/already/);
 assert.equal((await d.api.generate(profile)).today,null,'replanning preserves recovery');
});
test('safety and pain holds stop training and are not cleared by a new assessment',async()=>{
 const d=device();let s=await d.api.generate({...profile,ageGroup:'under5'});s=await d.api.start(s.today.id,true);const id=s.session.id;
 await d.api.safety('concern');s=await d.reload().load();assert.equal(s.eligibility.allowed,false);assert.equal(s.progress.completedWorkouts,0);
 await assert.rejects(d.api.generate(profile),/paused/);await assert.rejects(d.api.session(id,{action:'resume'}),/paused|ended/);
 assert.equal((await d.api.clearDevice()).profile,null);
});
test('a failed storage write cannot undo an in-memory safety stop',async()=>{
 const api=createDeviceFitCoach(syntheticCatalogue(),{storage:{read:()=>null,write:()=>{throw Error('Storage unavailable')},clear:()=>{}}});
 await assert.rejects(api.generate({...profile,safety:'concern'}),/Storage/);assert.equal((await api.load()).eligibility.allowed,false);
});
test('identifying input is rejected, and clearing a device removes only its own state',async()=>{
 const d=device();await assert.rejects(d.api.generate({...profile,email:'person@example.test'}));assert.equal(d.saved(),null);
 await d.api.generate(profile);assert.ok(d.saved());await d.api.clearDevice();assert.equal(d.saved(),null);assert.equal((await d.api.load()).progress.completedWorkouts,0);
});

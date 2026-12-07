import test from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {FitCoachDockerDb} from './helpers/fitcoach-docker-db.mjs';
const bundle=await build({stdin:{contents:"export {createDeviceFitCoach} from './src/lib/fitcoach-device';export {packageProgramme,localApplicationProgramme} from './src/lib/fitcoach-exercise-selector';",resolveDir:process.cwd()},bundle:true,write:false,format:'esm',platform:'node',target:'node24'});
const folder=path.resolve('.local/fitcoach-qa');fs.mkdirSync(folder,{recursive:true});const compiled=path.join(folder,`exercise-engine-${process.pid}.mjs`);fs.writeFileSync(compiled,bundle.outputFiles[0].text);process.on('exit',()=>{try{fs.unlinkSync(compiled)}catch{}});
const {createDeviceFitCoach,packageProgramme,localApplicationProgramme}=await import(pathToFileURL(compiled).href);
const source=JSON.parse(fs.readFileSync('integrations/fitcoach-exercise-library/v1/exercises.json','utf8'));
const profile={ageGroup:'18-64',goal:'general',experience:'beginner',sport:'none',location:'home',equipment:['none'],minutes:10,days:2,safety:'none'};
const setup={confirmedSetup:[],caregiverPlayReady:false,adultOrCoachPresent:false,equipmentInstructionConfirmed:false};
const duration=w=>w.exercises.reduce((n,e)=>n+e.minSeconds+e.restSeconds,0);
function device(){let now=Date.parse('2026-12-06T10:00:00Z'),saved=null;const options={now:()=>now,programmeFactory:packageProgramme,storage:{read:()=>saved,write:v=>{saved=v},clear:()=>{saved=null}}};return {api:createDeviceFitCoach([],options),forward:ms=>{now+=ms},reload:()=>createDeviceFitCoach([],options),saved:()=>JSON.parse(saved)};}
async function finish(d,s){const id=s.session.id;for(const ex of s.session.workout.exercises){d.forward((ex.minSeconds+1)*1000);s=await d.api.session(id,{action:'next',exerciseId:ex.id});if(ex.restSeconds){await assert.rejects(d.api.session(id,{action:'skip-rest'}),/minimum recovery/);d.forward((ex.restSeconds+1)*1000);}}return d.api.session(id,{action:'complete'});}
test('all five age groups and the reported child profile use real source instructions and trial doses',async()=>{
 for(const ageGroup of ['under5','5-12','13-17','18-64','65+']){
  const d=device();await d.api.configureSetup({...setup,caregiverPlayReady:true,adultOrCoachPresent:true});const s=await d.api.generate({...profile,ageGroup,...(ageGroup==='13-17'?{goal:'cricket',sport:'cricket'}:{})});assert.ok(s.plan);assert.equal(s.plan.durationWeeks,4);assert.equal(s.plan.daysPerWeek,2);assert.ok(s.today.minutes<=10);assert.ok(s.today.exercises.length>=3);
  assert.equal(s.today.exercises[0].phase,'warmup');assert.equal(s.today.exercises.at(-1).phase,'cooldown');assert.equal(new Set(s.today.exercises.map(e=>e.id)).size,s.today.exercises.length);
  for(const ex of s.today.exercises){const row=source.exercises.find(r=>r.id===ex.catalogueId);assert.ok(row.ageGroups.includes(ageGroup));assert.deepEqual(ex.instructions,row.instructions);assert.equal(ex.minSeconds,row.trialActiveSeconds);assert.equal(ex.minRestSeconds,row.trialRestSeconds);assert.equal(ex.catalogueVersion,source.catalogueVersion);assert.equal(ex.demonstrationUrl,undefined);}
  assert.equal((await d.reload().load()).plan.id,s.plan.id);assert.equal(s.progress.completedWorkouts,0);assert.equal(s.guardian.required,false);assert.ok(!/email|user_id|guardian_id|accountKey|token/.test(JSON.stringify(d.saved())));
 }
});
test('age scope and physical supervision are explicit without legal identity collection',async()=>{
 const d=device();assert.equal((await d.api.generate({...profile,ageGroup:'under5'})).plan,null);assert.match((await d.api.load()).notice,/3.*4.*walk independently/);
 assert.equal((await d.api.generate({...profile,ageGroup:'5-12'})).plan,null);
 await d.api.configureSetup({...setup,adultOrCoachPresent:true});const s=await d.api.generate({...profile,ageGroup:'5-12'});await assert.rejects(d.api.start(s.today.id),/setup and supervision/);const started=await d.api.start(s.today.id,true);await d.api.session(started.session.id,{action:'pause'});await assert.rejects(d.reload().session(started.session.id,{action:'resume'}),/setup and supervision/);assert.equal((await d.reload().session(started.session.id,{action:'resume',setupConfirmed:true})).session.status,'running');
});
test('gym, machines, mat and support are never inferred from a generic equipment choice',()=>{
 const gym={...profile,goal:'strength',experience:'intermediate',location:'gym',equipment:['gym','bands','dumbbells','mat'],minutes:30,days:4};
 const without=packageProgramme(gym,{startDay:'2026-12-06',setup});assert.equal(without.ok,true);for(const e of without.entry.content.program.weeks.flatMap(w=>w.workouts.flatMap(s=>s.variants.flatMap(v=>v.exercises)))){assert.equal(e.setup,'');assert.equal(e.equipment.length,0);assert.notEqual(e.supervision,'equipment-instruction');}
 const withBike=packageProgramme(gym,{startDay:'2026-12-06',setup:{...setup,confirmedSetup:['stationary bike','floor mat'],equipmentInstructionConfirmed:true}});assert.equal(withBike.ok,true);const all=withBike.entry.content.program.weeks.flatMap(w=>w.workouts.flatMap(s=>s.variants.flatMap(v=>v.exercises)));assert.ok(all.some(e=>e.equipment.length));assert.ok(all.every(e=>!e.setup||e.setup==='stationary bike'));if(all.some(e=>e.equipment.includes('mat')))assert.ok(withBike.entry.content.equipment.includes('mat'));
});
test('real workout state enforces activity/rest, pause/reload, completion, hard feedback and actual history',async()=>{
 const d=device();let s=await d.api.generate(profile);const future=s.plan.schedule.filter(d=>d.workout)[1];const before=duration(future.workout);s=await d.api.start(s.today.id);const id=s.session.id,first=s.session.workout.exercises[0];await assert.rejects(d.api.session(id,{action:'next',exerciseId:first.id}),/minimum activity/);d.forward(5000);await d.api.session(id,{action:'pause'});d.forward(100000);s=await d.reload().session(id,{action:'resume'});assert.equal(s.session.exerciseElapsedSeconds,5);s=await finish(d,s);assert.equal(s.progress.completedWorkouts,1);assert.equal(s.progress.completedExercises,s.session.workout.exercises.length);assert.ok(s.progress.completedMinutes>0);s=await d.api.feedback(id,'hard');assert.ok(duration(s.plan.schedule.find(d=>d.date===future.date).workout)<=before);assert.equal((await d.reload().load()).progress.completedWorkouts,1);await assert.rejects(d.api.feedback(id,'easy'),/already/);
});
test('easy feedback never increases draft load; concerns and pain persist across reload',async()=>{
 for(const feedback of ['easy','pain']){const d=device();let s=await d.api.generate(profile);const before=s.plan.schedule.filter(d=>d.workout).map(d=>duration(d.workout));s=await finish(d,await d.api.start(s.today.id));s=await d.api.feedback(s.session.id,feedback);if(feedback==='easy')assert.deepEqual(s.plan.schedule.filter(d=>d.workout).map(d=>duration(d.workout)),before);else{assert.equal((await d.reload().load()).eligibility.allowed,false);await assert.rejects(d.api.generate(profile),/paused/);}}
 const d=device();await d.api.generate({...profile,safety:'unsure'});assert.equal((await d.reload().load()).eligibility.allowed,false);assert.equal((await d.reload().load()).plan,null);
});
test('normal engine cannot consume the draft selector and preserves an honest no-match',async()=>{const s=await createDeviceFitCoach([]).generate(profile);assert.equal(s.plan,null);assert.match(s.notice,/No reviewed programme/);assert.equal(s.progress.completedWorkouts,0);});
test('approved local adapter removes draft UI barriers without changing activity doses or safety',async()=>{
 for(const ageGroup of ['under5','5-12','13-17','18-64','65+']){
  const config={startDay:'2026-12-06',setup:{...setup,adultOrCoachPresent:true,caregiverPlayReady:true}},p={...profile,ageGroup};
  const qa=packageProgramme(p,config),local=localApplicationProgramme(p,config);assert.equal(local.ok,true);
  assert.deepEqual(local.entry.content.program.weeks.flatMap(w=>w.workouts.flatMap(s=>s.variants.map(duration))),qa.entry.content.program.weeks.flatMap(w=>w.workouts.flatMap(s=>s.variants.map(duration))));
  assert.ok(!/draft|not a reviewed|software test/i.test(local.entry.content.explanation+' '+local.entry.content.program.safetyInstructions.join(' ')));
 }
 assert.equal(localApplicationProgramme({...profile,ageGroup:'under5'},{startDay:'2026-12-06',setup}).ok,true);
 assert.equal(localApplicationProgramme({...profile,safety:'concern'},{startDay:'2026-12-06',setup}).ok,false);
 const api=createDeviceFitCoach([],{programmeFactory:localApplicationProgramme});assert.ok((await api.generate(profile)).plan);await api.safety('concern');await assert.rejects(api.generate(profile),/paused/);
});
test('local assessment, start and resume need no supervision assertions; saved blocked assessments recover',async()=>{
 let saved=null;const storage={read:()=>saved,write:v=>{saved=v},clear:()=>{saved=null}};
 for(const ageGroup of ['under5','5-12','13-17','18-64','65+']){
  saved=null;const p={...profile,ageGroup};await createDeviceFitCoach([],{storage}).generate(p);
  const options={storage,programmeFactory:localApplicationProgramme,requireSetupConfirmation:false,autoPlanSavedAssessment:true};const api=createDeviceFitCoach([],options);let s=await api.load();assert.ok(s.plan);assert.deepEqual(s.today.setupRequirements,[]);assert.equal(JSON.parse(saved).plans[0].setup.adultOrCoachPresent,false);assert.equal(JSON.parse(saved).plans[0].setup.caregiverPlayReady,false);
  s=await api.start(s.today.id);await api.session(s.session.id,{action:'pause'});s=await createDeviceFitCoach([],options).session(s.session.id,{action:'resume'});assert.equal(s.session.status,'running');
 }
});
test('actual local database import is complete, idempotent, private and never published',{skip:process.env.FITCOACH_REAL_DB!=='1'},async()=>{
 const db=await new FitCoachDockerDb().begin();try{
  const rows=(await db.query('select count(*)::int as records,count(*) filter(where status=\'published\')::int as published,count(*) filter(where reviewer_id is not null)::int as reviewers from public.v2_fit_exercises where catalogue_version=$1',[source.catalogueVersion])).rows[0];assert.deepEqual(rows,{records:78,published:0,reviewers:0});
  const imported=(await db.query('select public.v2_fit_import_exercises($1,$2::jsonb) as result',[source.catalogueVersion,JSON.stringify(source.exercises)])).rows[0].result;assert.equal(imported.changed,0);
  const grants=(await db.query("select has_table_privilege('anon','public.v2_fit_exercises','select') as anon_read,has_table_privilege('authenticated','public.v2_fit_exercises','select') as user_read,has_function_privilege('authenticated','public.v2_fit_import_exercises(text,jsonb)','execute') as user_import")).rows[0];assert.deepEqual(grants,{anon_read:false,user_read:false,user_import:false});
  assert.equal((await db.query("select count(*)::int as n from public.v2_fit_exercises where scope_constraints->>'minimumAge'='3' and scope_constraints->>'maximumAge'='4'")).rows[0].n,8);
  const program={weeks:[{workouts:[{variants:[{exercises:[{catalogueId:source.exercises[0].id,catalogueVersion:source.catalogueVersion}]}]}]}]};
  const available=async()=>(await db.query('select public.v2_fit_sources_available($1) as ok',[program])).rows[0].ok;
  assert.equal(await available(),false);
  // Synthetic approval fixture exists ONLY inside this always-rolled-back transaction.
  const actor=crypto.randomUUID(),reviewer=crypto.randomUUID();await db.query('insert into auth.users(id) values($1)',[actor]);await db.query("insert into public.v2_fit_reviewers(id,name,qualification,evidence_reference,verified_by) values($1,'SYNTHETIC TEST ONLY','Not a real professional','Rolled-back test fixture',$2)",[reviewer,actor]);
  await db.query("update public.v2_fit_exercises set status='published',reviewer_id=$1,review_reference='ROLLED BACK TEST',rights_reference='ROLLED BACK TEST',reviewed_at=now(),published_at=now() where id=$2 and catalogue_version=$3",[reviewer,source.exercises[0].id,source.catalogueVersion]);assert.equal(await available(),true);
  await assert.rejects(db.query("update public.v2_fit_exercises set payload=payload||'{\"name\":\"Changed test name\"}'::jsonb where id=$1 and catalogue_version=$2",[source.exercises[0].id,source.catalogueVersion]),/immutable/);
  await db.query('update public.v2_fit_reviewers set active=false where id=$1',[reviewer]);assert.equal(await available(),false);await db.query('update public.v2_fit_reviewers set active=true where id=$1',[reviewer]);await db.query("update public.v2_fit_exercises set status='retired' where id=$1 and catalogue_version=$2",[source.exercises[0].id,source.catalogueVersion]);assert.equal(await available(),false);
  const definition=(await db.query("select pg_get_functiondef('public.v2_fit_operation(uuid,text,jsonb)'::regprocedure) as definition")).rows[0].definition;assert.equal((definition.match(/v2_fit_sources_available\(l.program\)/g)||[]).length,3);
 }finally{await db.close();}
});

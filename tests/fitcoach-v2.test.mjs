import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { libraryEntry, assessment } from '../src/lib/fitcoach-rules.ts';
const a='11111111-1111-4111-8111-111111111111',b='22222222-2222-4222-8222-222222222222',child='33333333-3333-4333-8333-333333333333';
const profile={ageGroup:'18-64',goal:'general',experience:'beginner',sport:'none',location:'home',equipment:['none'],minutes:10,days:2,safety:'none'};
const activity={title:'TEST ONLY - never published outside isolated tests',minutes:1,exercises:['warmup','main','cooldown'].map((phase,i)=>({id:'test-exercise-'+i,name:'Test state transition '+i,phase,instructions:['Test fixture only; not an exercise prescription.'],dosage:'Test only',minSeconds:10,restSeconds:i===0?2:0,minRestSeconds:i===0?2:0}))};
const fixture={slug:'test-only-programme',version:1,age_group:'18-64',goal:'general',experience:'beginner',sports:['none'],locations:['home'],equipment:[],minutes:1,days:2,title:'TEST ONLY programme',explanation:'A test fixture for state and timing verification, never real reviewed content.',program:{minimumRecoveryDays:1,supervision:'self-directed',safetyInstructions:['Test fixture only; not approved for training.'],weeks:[{title:'Test phase',workouts:[0,3].map(offset=>({offset,variants:[activity,{...activity,title:'Test alternative'}]}))}]}};
async function setup(){
 const real=process.env.FITCOACH_REAL_DB==='1';
 const db=real?await new (await import('./helpers/fitcoach-docker-db.mjs')).FitCoachDockerDb().begin():new PGlite();
 if(!real){
  await db.exec("create role anon; create role authenticated; create role service_role bypassrls; create schema auth; create table auth.users(id uuid primary key,deleted_at timestamptz,is_anonymous boolean default false); create function auth.uid() returns uuid language sql stable as 'select null::uuid';");
  for(const name of ['20261203211245_launch_core.sql','20261204140200_atkind_fit_fuel.sql',...fs.readdirSync('supabase/migrations').filter(n=>n.includes('fitcoach_v2'))])await db.exec(fs.readFileSync('supabase/migrations/'+name,'utf8').replace('create extension if not exists pgcrypto;',''));
 }
 for(const id of [a,b,child]){await db.query('insert into auth.users(id) values($1)',[id]);await db.query('insert into profiles(user_id,adult_declared_at) values($1,now())',[id]);}
 return db;
}
const op=async(db,user,action,data={})=>{
 await db.query('set role service_role');
 try{return (await db.query('select v2_fit_operation($1,$2,$3) as s',[user,action,data])).rows[0].s;}
 finally{await db.query('reset role');}
};
async function catalogue(db,entry=fixture){
 await db.query("insert into staff_roles(user_id,role) values($1,'coach') on conflict do nothing",[a]);
 const reviewer=(await db.query("select v2_fit_review($1,'reviewer',$2) as r",[a,{name:'TEST ONLY Reviewer',qualification:'Isolated test credential',evidence:'test-only-evidence'}])).rows[0].r.id;
 const row=(await db.query('insert into v2_fit_library(slug,version,age_group,goal,experience,sports,locations,equipment,minutes,days,title,explanation,program) values($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13) returning id',Object.values(entry))).rows[0].id;
 await db.query("select v2_fit_review($1,'publish',$2)",[a,{libraryId:row,reviewerId:reviewer,reviewReference:'TEST ONLY review reference',rightsReference:'TEST ONLY rights reference',reviewedAt:new Date(Date.now()-60000).toISOString()}]);
 return {row,reviewer};
}
async function advance(db,user,s){
 for(const ex of s.session.workout.exercises){
  await db.query("update v2_fit_sessions set exercise_started_at=clock_timestamp()-interval '11 seconds',rest_until=null,minimum_rest_until=null where id=$1",[s.session.id]);
  s=await op(db,user,'next',{id:s.session.id,exerciseId:ex.id});
 }
 return op(db,user,'complete',{id:s.session.id});
}
test('schema rejects invalid preferences and unreviewable programmes',()=>{
 assert.equal(assessment.safeParse(profile).success,true);
 for(const patch of [{days:0},{minutes:90},{equipment:['none','bands']},{equipment:['none','none']},{ageGroup:'adult'},{userId:a}])assert.equal(assessment.safeParse({...profile,...patch}).success,false);
 assert.equal(libraryEntry.safeParse(fixture).success,true);
 assert.equal(libraryEntry.safeParse({...fixture,age_group:'under5'}).success,false);
 assert.equal(libraryEntry.safeParse({...fixture,age_group:'13-17'}).success,false);
 assert.equal(libraryEntry.safeParse({...fixture,program:{...fixture.program,weeks:[{title:'Bad phase',workouts:[{offset:0,variants:[activity]}]}]}}).success,false);
});
test('first use, assessment persistence, honest unavailable, age binding and isolation',async()=>{
 const db=await setup();try{
  const empty=await op(db,a,'load');assert.equal(empty.profile,null);assert.equal(empty.plan,null);assert.equal(empty.progress.completedWorkouts,0);assert.equal(empty.eligibility.allowed,true);
  const saved=await op(db,a,'plan',profile);assert.deepEqual(saved.profile,profile);assert.equal(saved.plan,null);assert.match(saved.notice,/No professionally reviewed/);
  assert.deepEqual((await op(db,a,'load')).profile,profile);assert.equal((await op(db,b,'load')).profile,null);
  await assert.rejects(op(db,a,'plan',{...profile,ageGroup:'13-17'}),/verified reviewer/);
  await assert.rejects(op(db,a,'start',{workoutId:b}),/unavailable/);
 }finally{await db.close();}
});
test('review gate, immutable versions, age-specific selection and secure RPC grants',async()=>{
 const db=await setup();try{
  await assert.rejects(db.query("select v2_fit_review($1,'reviewer',$2)",[a,{}]),/authorised/);
  const {row}=await catalogue(db);const planned=await op(db,a,'plan',profile);assert.ok(planned.plan);assert.equal(planned.plan.schedule.length,7);assert.equal(planned.plan.schedule.filter(d=>d.workout).length,2);
  await assert.rejects(db.query('update v2_fit_library set minutes=10 where id=$1',[row]),/immutable/);
  await db.query('update v2_fit_reviewers set active=false');assert.equal((await op(db,b,'plan',profile)).plan,null);
  assert.equal((await db.query("select has_function_privilege('authenticated','v2_fit_operation(uuid,text,jsonb)','execute') as yes")).rows[0].yes,false);
  assert.equal((await db.query("select count(*)::int n from pg_tables where schemaname='public' and tablename like 'v2_fit_%' and not rowsecurity")).rows[0].n,0);
 }finally{await db.close();}
});
test('session ownership, server timing, sequence, persistent pause/rest, completion and feedback',async()=>{
 const db=await setup();try{
  await catalogue(db);let s=await op(db,a,'plan',profile);s=await op(db,a,'start',{workoutId:s.today.id});const id=s.session.id;
  assert.equal((await op(db,a,'start',{workoutId:s.today.id})).session.id,id);
  await assert.rejects(op(db,b,'next',{id,exerciseId:'test-exercise-0'}),/unavailable/);
  await assert.rejects(op(db,a,'next',{id,exerciseId:'test-exercise-1'}),/in order/);
  await assert.rejects(op(db,a,'next',{id,exerciseId:'test-exercise-0'}),/duration/);
  await assert.rejects(op(db,a,'complete',{id}),/every exercise/);
  await assert.rejects(op(db,a,'plan',profile),/Stop the active/);
  await db.query("update v2_fit_sessions set exercise_started_at=now()-interval '11 seconds' where id=$1",[id]);
  s=await op(db,a,'next',{id,exerciseId:'test-exercise-0'});assert.equal(s.session.index,1);
  assert.equal((await op(db,a,'next',{id,exerciseId:'test-exercise-0'})).session.index,1);
  await assert.rejects(op(db,a,'skip-rest',{id}),/minimum recovery/);
  s=await op(db,a,'pause',{id});assert.equal(s.session.status,'paused');assert.equal(s.session.restUntil,null);
  s=await op(db,a,'resume',{id});assert.ok(Date.parse(s.session.restUntil)>Date.now());
  for(const ex of s.session.workout.exercises.slice(1)){
   await db.query("update v2_fit_sessions set exercise_started_at=clock_timestamp()-interval '11 seconds',rest_until=null where id=$1",[id]);s=await op(db,a,'next',{id,exerciseId:ex.id});
  }
  s=await op(db,a,'complete',{id});assert.equal(s.progress.completedWorkouts,1);assert.equal(s.progress.completedExercises,3);assert.equal(s.session.status,'completed');
  assert.equal((await op(db,a,'load')).session.id,id,'unfinished feedback survives reload');
  s=await op(db,a,'feedback',{id,feedback:'hard'});assert.equal(s.session.feedback,'hard');
  await assert.rejects(op(db,a,'feedback',{id,feedback:'easy'}),/already/);
  assert.equal((await op(db,b,'load')).progress.completedWorkouts,0);
 }finally{await db.close();}
});
test('safety and pain hold training, cannot self-clear, reviewer clearance requires reassessment',async()=>{
 const db=await setup();try{
  const {reviewer}=await catalogue(db);let s=await op(db,a,'plan',profile);s=await op(db,a,'start',{workoutId:s.today.id});const id=s.session.id;
  s=await op(db,a,'safety',{safety:'concern'});assert.equal(s.eligibility.allowed,false);assert.equal(s.progress.completedWorkouts,0);
  assert.equal((await db.query('select status from v2_fit_sessions where id=$1',[id])).rows[0].status,'stopped');
  assert.equal((await op(db,a,'plan',profile)).eligibility.allowed,false);
  await assert.rejects(op(db,a,'resume',{id}),/paused for a safety/);
  await db.query("select v2_fit_review($1,'clearance',$2)",[a,{userId:a,reviewerId:reviewer,evidence:'TEST ONLY clearance'}]);
  s=await op(db,a,'load');assert.equal(s.plan,null);assert.equal(s.eligibility.allowed,true);
  assert.equal((await db.query("select count(*)::int n from v2_fit_events where user_id=$1 and kind='safety-clearance'",[a])).rows[0].n,1);
  s=await op(db,b,'plan',profile);s=await op(db,b,'start',{workoutId:s.today.id});s=await advance(db,b,s);
  s=await op(db,b,'feedback',{id:s.session.id,feedback:'pain'});assert.equal(s.eligibility.allowed,false);
 }finally{await db.close();}
});
test('youth onboarding minimises data; verified distinct guardian grants and withdraws scoped consent',async()=>{
 const db=await setup();try{
  let s=await op(db,child,'plan',{...profile,ageGroup:'5-12'});assert.equal(s.profile,null);assert.equal(s.guardian.required,true);assert.equal(s.eligibility.allowed,false);
  const hash='a'.repeat(64);await op(db,child,'consent-request',{hash});
  const consent=(user,action,accept=true)=>db.query('select v2_fit_guardian($1,$2,$3,$4) as c',[user,hash,action,accept]);
  await assert.rejects(consent(child,'grant'),/different/);await assert.rejects(consent(b,'grant'),/verification/);
  await db.query("insert into staff_roles(user_id,role) values($1,'coach')",[a]);
  await db.query("select v2_fit_review($1,'guardian-check',$2)",[a,{userId:b,childId:child,evidence:'TEST ONLY adult identity + parental authority',expiresAt:new Date(Date.now()+86400000).toISOString()}]);
  await assert.rejects(consent(b,'grant',false),/Confirm parental/);await consent(b,'grant');
  assert.equal((await op(db,child,'load')).eligibility.allowed,true);
  s=await op(db,child,'plan',{...profile,ageGroup:'5-12'});assert.equal(s.profile.ageGroup,'5-12');assert.equal(s.plan,null,'never substitute adult content');
  await assert.rejects(op(db,child,'plan',profile),/verified reviewer/);
  await consent(b,'revoke');assert.equal((await op(db,child,'load')).eligibility.allowed,false);
 }finally{await db.close();}
});
test('rules respect every preference, review status and the specific age group',async()=>{
 const db=await setup();try{
  await catalogue(db);
  for(const patch of [{goal:'cricket'},{experience:'advanced'},{sport:'cricket'},{location:'gym'}])assert.equal((await op(db,a,'plan',{...profile,...patch})).plan,null);
  assert.equal((await op(db,b,'plan',{...profile,ageGroup:'65+'})).plan,null);
  const older={...fixture,slug:'older-test-only',age_group:'65+',goal:'mobility',equipment:['bands'],minutes:15,days:3,program:{...fixture.program,weeks:[{title:'Test phase',workouts:[0,2,4].map(offset=>({offset,variants:[activity]}))}]}};
  await catalogue(db,older);
  for(const patch of [{equipment:['none'],minutes:20,days:3},{equipment:['bands'],minutes:10,days:3},{equipment:['bands'],minutes:20,days:2}])assert.equal((await op(db,b,'plan',{...profile,ageGroup:'65+',goal:'mobility',...patch})).plan,null);
  const matched=await op(db,b,'plan',{...profile,ageGroup:'65+',goal:'mobility',equipment:['bands'],minutes:20,days:3});assert.equal(matched.plan.daysPerWeek,3);assert.equal(matched.plan.minutesPerDay,15);
 }finally{await db.close();}
});
test('feedback adapts only reviewed future alternatives; replanning cannot bypass recovery',async()=>{
 const db=await setup();try{
  await catalogue(db);let s=await op(db,a,'plan',profile);s=await op(db,a,'start',{workoutId:s.today.id});s=await advance(db,a,s);
  await op(db,a,'feedback',{id:s.session.id,feedback:'easy'});
  let next=await op(db,a,'plan',profile);assert.equal(next.today,null,'new plan respects last training day');
  const futureId=next.plan.schedule.find(d=>d.workout).workout.id;
  await assert.rejects(op(db,a,'start',{workoutId:futureId}),/unavailable/);
  // Move the isolated test history back two days to simulate a later training day.
  await db.query("update v2_fit_workouts set day=day-2 where id=$1",[s.session.workout.id]);
  next=await op(db,a,'plan',profile);next=await op(db,a,'start',{workoutId:next.today.id});next=await advance(db,a,next);
  await op(db,a,'feedback',{id:next.session.id,feedback:'easy'});
  const variants=(await db.query('select variant from v2_fit_workouts where plan_id=$1 and day>(clock_timestamp() at time zone \'Asia/Kolkata\')::date',[next.plan.id])).rows;
  assert.ok(variants.length);assert.ok(variants.every(v=>v.variant===1));
  await op(db,a,'feedback',{id:next.session.id,feedback:'easy'});
  assert.equal((await db.query('select variant from v2_fit_workouts where plan_id=$1 order by day desc limit 1',[next.plan.id])).rows[0].variant,1);
 }finally{await db.close();}
});
test('RLS and API-role permissions prevent direct writes, cross-user reads and review bypass',async()=>{
 const db=await setup();try{
  await op(db,a,'plan',profile);await op(db,b,'load');
  for(const signature of ['v2_fit_operation(uuid,text,jsonb)','v2_fit_guardian(uuid,text,text,boolean)','v2_fit_review(uuid,text,jsonb)']){
   assert.equal((await db.query("select has_function_privilege('authenticated',$1,'execute') as yes",[signature])).rows[0].yes,false);
   assert.equal((await db.query("select has_function_privilege('anon',$1,'execute') as yes",[signature])).rows[0].yes,false);
  }
  await db.query('set role authenticated');
  try{
   const visible=(await db.query('select user_id from v2_fit_people')).rows;
   if(process.env.FITCOACH_REAL_DB==='1')assert.equal(visible.length,0); // no JWT subject is set
   if(process.env.FITCOACH_REAL_DB==='1'){
    await db.query("select set_config('request.jwt.claim.sub',$1,true)",[a]);
    assert.deepEqual((await db.query('select user_id from v2_fit_people')).rows.map(r=>r.user_id),[a]);
    await db.query("select set_config('request.jwt.claim.sub',$1,true)",[b]);
    assert.deepEqual((await db.query('select user_id from v2_fit_people')).rows.map(r=>r.user_id),[b]);
   }
   await assert.rejects(db.query("update v2_fit_people set safety_hold=null where user_id=$1",[a]),/permission denied/);
   await assert.rejects(db.query('select token_hash from v2_fit_consents'),/permission denied/);
  }finally{await db.query('reset role');}
 }finally{await db.close();}
});
test('age corrections are reviewed, audited and cannot clear an existing safety hold',async()=>{
 const db=await setup();try{
  await op(db,child,'plan',{...profile,ageGroup:'13-17'});await op(db,child,'safety',{safety:'concern'});
  await assert.rejects(db.query("select v2_fit_review($1,'age-correction',$2)",[b,{userId:child,ageGroup:'18-64',evidence:'TEST ONLY age proof'}]),/authorised/);
  await db.query("insert into staff_roles(user_id,role) values($1,'coach')",[a]);
  await db.query("select v2_fit_review($1,'age-correction',$2)",[a,{userId:child,ageGroup:'18-64',evidence:'TEST ONLY age proof'}]);
  const s=await op(db,child,'load');assert.equal(s.guardian.ageGroup,'18-64');assert.equal(s.profile,null);assert.equal(s.eligibility.allowed,false);
  assert.equal((await db.query("select count(*)::int n from v2_fit_events where user_id=$1 and kind='age-correction'",[child])).rows[0].n,1);
 }finally{await db.close();}
});
test('stopped sessions stay stopped across reloads and never count as completed',async()=>{
 const db=await setup();try{
  await catalogue(db);let s=await op(db,a,'plan',profile);s=await op(db,a,'start',{workoutId:s.today.id});const id=s.session.id;
  s=await op(db,a,'stop',{id});assert.equal(s.session.status,'stopped');assert.equal(s.today.status,'stopped');
  assert.equal((await op(db,a,'stop',{id})).session.status,'stopped');
  s=await op(db,a,'load');assert.equal(s.today.status,'stopped');assert.equal(s.progress.completedWorkouts,0);assert.equal(s.progress.completedExercises,0);
  await assert.rejects(op(db,a,'start',{workoutId:s.today.id}),/already ended/);
 }finally{await db.close();}
});
test('feedback from a superseded assessment cannot alter the current programme',async()=>{
 const db=await setup();try{
  await catalogue(db);let old=await op(db,a,'plan',profile);old=await op(db,a,'start',{workoutId:old.today.id});old=await advance(db,a,old);
  // An approved alternative plan has a different goal and its own review scope.
  await catalogue(db,{...fixture,slug:'mobility-test-only',goal:'mobility'});
  const current=await op(db,a,'plan',{...profile,goal:'mobility'});
  await db.query('update v2_fit_workouts set variant=1 where plan_id=$1',[current.plan.id]);
  await op(db,a,'feedback',{id:old.session.id,feedback:'hard'});
  const variants=(await db.query('select variant from v2_fit_workouts where plan_id=$1',[current.plan.id])).rows;
  assert.ok(variants.length);assert.ok(variants.every(row=>row.variant===1));
 }finally{await db.close();}
});

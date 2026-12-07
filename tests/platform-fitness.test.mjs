import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {PGlite} from '@electric-sql/pglite';
const a='11111111-1111-4111-8111-111111111111',b='22222222-2222-4222-8222-222222222222',c='33333333-3333-4333-8333-333333333333';
async function setup(){
 const db=new PGlite();await db.exec("create role anon;create role authenticated;create role service_role bypassrls;create schema auth;create table auth.users(id uuid primary key);create function auth.uid() returns uuid language sql stable as 'select null::uuid';");
 for(const name of ['20261203211245_launch_core.sql','20261204140200_atkind_fit_fuel.sql',...fs.readdirSync('supabase/migrations').filter(n=>n.includes('fitcoach_v2')||n.includes('platform_fitness_'))])await db.exec(fs.readFileSync('supabase/migrations/'+name,'utf8').replace('create extension if not exists pgcrypto;',''));
 for(const id of [a,b,c])await db.query('insert into auth.users values($1)',[id]);return db;
}
const settings=async(db,user,action,data={})=>(await db.query('select platform_fitness_settings($1,$2,$3) s',[user,action,data])).rows[0].s;
const permission=async(db,user)=>(await db.query('select platform_fitness_permission($1) s',[user])).rows[0].s;
test('account fitness processing is optional, explicit, owner-scoped and revocable',async()=>{
 const db=await setup();try{
  assert.equal((await permission(db,a)).allowed,false);
  await assert.rejects(settings(db,a,'enable',{ageGroup:'18-64',accept:false}),/confirm/);
  assert.equal((await settings(db,a,'enable',{ageGroup:'18-64',accept:true})).allowed,true);
  assert.equal((await permission(db,b)).allowed,false);assert.equal((await settings(db,a,'revoke')).allowed,false);
  await assert.rejects(settings(db,a,'enable',{ageGroup:'5-12',accept:true}),/platform correction/);
  assert.equal((await db.query('select count(*)::int n from v2_fit_people')).rows[0].n,0,'enabling adult saving does not create an assessment');
 }finally{await db.close();}
});
test('child account saving requires current child-specific verified guardian consent centrally',async()=>{
 const db=await setup();try{
  assert.equal((await settings(db,c,'enable',{ageGroup:'13-17',accept:true})).allowed,false);
  assert.equal((await db.query('select assessment from v2_fit_people where user_id=$1',[c])).rows[0].assessment,null);
  await db.query("insert into staff_roles(user_id,role) values($1,'coach')",[a]);
  await db.query("select v2_fit_review($1,'guardian-check',$2)",[a,{userId:b,childId:c,evidence:'Synthetic verification for isolated tests',expiresAt:new Date(Date.now()+86400000).toISOString()}]);
  await settings(db,c,'request-link',{hash:'a'.repeat(64)});
  await db.query("select v2_fit_guardian($1,$2,'grant',true)",[b,'a'.repeat(64)]);
  assert.equal((await permission(db,c)).allowed,true);
  await db.query("select v2_fit_guardian($1,$2,'revoke',false)",[b,'a'.repeat(64)]);assert.equal((await permission(db,c)).allowed,false);
  for(const f of ['platform_fitness_settings(uuid,text,jsonb)','platform_fitness_permission(uuid)'])assert.equal((await db.query("select has_function_privilege('authenticated',$1,'execute') yes",[f])).rows[0].yes,false);
 }finally{await db.close();}
});
test('a verified age correction renews central permission without clearing medical safety',async()=>{
 const db=await setup();try{
  await settings(db,c,'enable',{ageGroup:'13-17',accept:true});await db.query("insert into staff_roles(user_id,role) values($1,'coach')",[a]);
  await db.query("update v2_fit_people set safety_hold='concern' where user_id=$1",[c]);
  await db.query("select v2_fit_review($1,'age-correction',$2)",[a,{userId:c,ageGroup:'18-64',evidence:'Synthetic isolated age correction proof'}]);
  const p=await permission(db,c);assert.equal(p.ageGroup,'18-64');assert.equal(p.status,'revoked');assert.equal(p.allowed,false);
  assert.equal((await settings(db,c,'enable',{ageGroup:'18-64',accept:true})).allowed,true);
  assert.equal((await db.query('select safety_hold from v2_fit_people where user_id=$1',[c])).rows[0].safety_hold,'concern');
 }finally{await db.close();}
});
test('database operations recheck central permission atomically, including after withdrawal',async()=>{
 const db=await setup();try{
  await assert.rejects(db.query("select platform_fitness_operation($1,'load','{}')",[a]),/permission required/);
  await settings(db,a,'enable',{ageGroup:'18-64',accept:true});
  assert.equal((await db.query("select platform_fitness_operation($1,'load','{}') s",[a])).rows[0].s.profile,null);
  await settings(db,a,'revoke');await assert.rejects(db.query("select platform_fitness_operation($1,'load','{}')",[a]),/permission required/);
  assert.equal((await db.query("select has_function_privilege('authenticated','platform_fitness_operation(uuid,text,jsonb)','execute') yes")).rows[0].yes,false);
 }finally{await db.close();}
});
test('legacy API signatures also require central permission before taking row locks',async()=>{
 const db=await setup();try{
  await assert.rejects(db.query('select v1_fit_schedule($1,$2,current_date)',[a,b]),/permission required/);
  await settings(db,a,'enable',{ageGroup:'18-64',accept:true});await db.query('insert into profiles(user_id,adult_declared_at) values($1,now())',[a]);
  await assert.rejects(db.query('select v1_fit_schedule($1,$2,current_date)',[a,b]),/Reviewed routine unavailable/);
  await settings(db,a,'revoke');await assert.rejects(db.query("select v1_fit_action($1,$2,'start')",[a,b]),/permission required/);
  assert.equal((await db.query("select has_function_privilege('authenticated','v1_fit_schedule_internal(uuid,uuid,date)','execute') yes")).rows[0].yes,false);
 }finally{await db.close();}
});

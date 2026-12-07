import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { integrationOrigin, validOpaque, secureEqual, challengeFor, digest } from '../src/lib/cricbuddy-sso-config.ts';

const user='11111111-1111-4111-8111-111111111111';
const authSession='22222222-2222-4222-8222-222222222222';
const code='a'.repeat(64),token='b'.repeat(64),challenge='c'.repeat(43);
async function setup(){
  const db=new PGlite();
  await db.exec("create role anon; create role authenticated; create role service_role; create schema auth; create table auth.users(id uuid primary key); create table auth.sessions(id uuid primary key,user_id uuid,not_after timestamptz); create function auth.uid() returns uuid language sql stable as 'select null::uuid';");
  for(const name of ['20261203211245_launch_core.sql','20261204140000_atkind_passes.sql','20261204180000_atkind_cricbuddy_ai.sql','20261205153944_cricbuddy_sso.sql'])await db.exec(fs.readFileSync('supabase/migrations/'+name,'utf8').replace('create extension if not exists pgcrypto;',''));
  await db.query('insert into auth.users values($1)',[user]);
  await db.query('insert into auth.sessions values($1,$2,null)',[authSession,user]);
  await db.query('insert into public.profiles(user_id,adult_declared_at) values($1,now())',[user]);
  await db.query('insert into public.cricbuddy_sso_codes values($1,$2,$3,$4,$5,now()+interval \'1 minute\',null)',[code,user,authSession,challenge,'Test Player']);
  return db;
}
const exchange=(db,c=code,ch=challenge,t=token)=>db.query('select public.cricbuddy_sso_exchange($1,$2,$3) as result',[c,ch,t]);
async function paid(db){
  const plan=(await db.query("select id from public.v1_pass_plan_versions where tier='plus'")).rows[0].id;
  const order=(await db.query("insert into public.v1_pass_orders(user_id,client_key,purpose,target_tier,plan_version_id,amount_paise,credit_delta,snapshot,state) values($1,gen_random_uuid(),'base','plus',$2,19900,10,'{}','captured') returning id",[user,plan])).rows[0].id;
  const period=(await db.query("insert into public.v1_pass_periods(user_id,base_order_id,tier,starts_at,ends_at,status) values($1,$2,'plus',now()-interval '1 day',now()+interval '29 days','active') returning id",[user,order])).rows[0].id;
  await db.query("insert into public.v1_pass_credit_entries(user_id,period_id,order_id,kind,delta,source_key) values($1,$2,$3,'grant',10,'grant')",[user,period,order]);
  await db.query('update public.v1_ai_settings set enabled=true');
  return period;
}

test('SSO permits exact HTTPS origins and local development; rejects redirect injection',()=>{
  assert.equal(integrationOrigin('https://cricbuddy.example'),'https://cricbuddy.example');
  assert.equal(integrationOrigin('http://localhost:4173'),'http://localhost:4173');
  for(const value of [undefined,'http://external.example','https://x.example/path','https://user:pass@x.example','https://x.example/?next=//evil.example','javascript:alert(1)'])assert.throws(()=>integrationOrigin(value));
  assert.equal(validOpaque('x'.repeat(43)),true);assert.equal(validOpaque('x'.repeat(42)),false);
  assert.equal(validOpaque('../'+ 'a'.repeat(40)),false);assert.equal(secureEqual('abc','abc'),true);assert.equal(secureEqual('abc','abcd'),false);
  assert.equal(challengeFor('verifier').length,43);assert.equal(digest('secret').length,64);
});

test('one-time SSO codes enforce PKCE, expiry, session binding and replay protection',async()=>{
  const db=await setup();try{
    assert.equal((await exchange(db,code,'wrong')).rows[0].result,null);
    assert.equal((await exchange(db)).rows[0].result.user_id,user);
    assert.equal((await exchange(db)).rows[0].result,null);
    assert.ok((await db.query('select public.cricbuddy_sso_session($1) as result',[token])).rows[0].result);
    assert.equal((await db.query('select public.cricbuddy_sso_session($1) as result',['wrong'])).rows[0].result,null);
    await db.query('delete from auth.sessions where id=$1',[authSession]);
    assert.equal((await db.query('select public.cricbuddy_sso_session($1) as result',[token])).rows[0].result,null);
  }finally{await db.close();}
});

test('expired codes and revoked or expired source sessions cannot create SSO sessions',async()=>{
  const db=await setup();try{
    await db.exec("update public.cricbuddy_sso_codes set expires_at=now()-interval '1 second'");
    assert.equal((await exchange(db)).rows[0].result,null);
    await db.exec("update public.cricbuddy_sso_codes set expires_at=now()+interval '1 minute'; update auth.sessions set not_after=now()-interval '1 second'");
    assert.equal((await exchange(db)).rows[0].result,null);
    await db.exec('delete from auth.sessions');assert.equal((await exchange(db)).rows[0].result,null);
    assert.equal((await db.query('select count(*)::int as n from public.cricbuddy_sso_sessions')).rows[0].n,0);
  }finally{await db.close();}
});

test('SSO usage keeps paid membership, kill switch, credit and spend checks authoritative',async()=>{
  const db=await setup();try{
    await exchange(db);
    const session=(await db.query('select id from public.cricbuddy_sso_sessions')).rows[0].id;
    const reserve=(id,kind='coach')=>db.query('select public.cricbuddy_sso_reserve_usage($1,$2,$3)',[session,id,kind]);
    const request='33333333-3333-4333-8333-333333333333';
    await assert.rejects(()=>reserve(request),/Text AI is paused/);
    await db.exec('update public.v1_ai_settings set enabled=true');
    await assert.rejects(()=>reserve(request),/Active paid pass required/);
    const period=await paid(db);
    await reserve(request);
    const balance=()=>db.query('select sum(delta)::int as n from public.v1_pass_credit_entries where period_id=$1',[period]);
    assert.equal((await balance()).rows[0].n,9);
    assert.equal((await db.query('select status from public.v1_ai_requests where id=$1',[request])).rows[0].status,'unknown');
    assert.equal((await db.query('select public.v1_ai_claim() as job')).rows[0].job,null);
    await assert.rejects(()=>reserve(request),/already reserved/);
    await reserve('44444444-4444-4444-8444-444444444444','speak');assert.equal((await balance()).rows[0].n,9);
    await db.exec('update public.v1_ai_settings set daily_budget_paise=100');
    await assert.rejects(()=>reserve('55555555-5555-4555-8555-555555555555'),/spending cap/);
    await db.exec('update public.v1_ai_settings set daily_budget_paise=10000; update public.profiles set adult_declared_at=null');
    await assert.rejects(()=>reserve('55555555-5555-4555-8555-555555555555'),/Adult account/);
    await db.exec("update public.profiles set adult_declared_at=now(); update public.v1_pass_periods set status='revoked'");
    await assert.rejects(()=>reserve('55555555-5555-4555-8555-555555555555'),/Active paid pass/);
    await db.exec('delete from auth.sessions');
    await assert.rejects(()=>reserve('55555555-5555-4555-8555-555555555555'),/SSO session expired/);
  }finally{await db.close();}
});

test('SSO database operations cannot be invoked by browser roles',async()=>{
  const db=await setup();try{
    for(const role of ['anon','authenticated']){
      await db.exec('set role '+role);
      await assert.rejects(()=>exchange(db),/permission denied/);
      await assert.rejects(()=>db.query('select * from public.cricbuddy_sso_codes'),/permission denied/);
      await db.exec('reset role');
    }
  }finally{await db.close();}
});

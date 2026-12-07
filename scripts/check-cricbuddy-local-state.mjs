import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
const docker=path.join(process.env.LOCALAPPDATA,'Programs/DockerDesktop/resources/bin/docker.exe');
const call=args=>execFileSync(docker,args,{encoding:'utf8',windowsHide:true}).trim();
const sql=(project,query)=>call(['exec',`supabase_db_${project}`,'psql','-U','postgres','-d','postgres','-At','-v','ON_ERROR_STOP=1','-c',query]);
const parseEnv=file=>Object.fromEntries(fs.readFileSync(file,'utf8').split(/\r?\n/).filter(line=>line&&!line.startsWith('#')).map(line=>{const equals=line.indexOf('=');return [line.slice(0,equals),line.slice(equals+1)];}));
const atkind=parseEnv('.env.local'),native=parseEnv('.local/cricbuddy-v2/.env.local');
assert.equal(atkind.NEXT_PUBLIC_SUPABASE_URL,'http://127.0.0.1:54321');assert.equal(native.SUPABASE_URL,'http://127.0.0.1:54421');
assert.notEqual(atkind.SUPABASE_SECRET_KEY,native.SUPABASE_SECRET_KEY);assert.equal(atkind.CRICBUDDY_SSO_CLIENT_SECRET,native.ATKIND_SSO_CLIENT_SECRET);
assert.equal(atkind.ATKIND_V1_AI_ENABLED,'false');assert.equal(native.CRICBUDDY_PAID_AI_ENABLED,'false');assert.equal(atkind.ATKIND_V1_PAYMENTS_ENABLED,'false');
for(const values of [atkind,native]){
 assert.ok(!Object.entries(values).some(([key,value])=>key.startsWith('NEXT_PUBLIC_')&&/SECRET|SERVICE_ROLE/.test(key)&&value));
 assert.ok(!Object.values(values).some(value=>value.includes('.supabase.co')));
 assert.ok(!Object.keys(values).some(key=>/GEMINI|GROQ|OPENAI|AZURE|RAZORPAY/.test(key)));
}
const ids=call(['ps','--format','{{.Names}}']).split('\n').filter(name=>/_(?:atkind-play-local|cricbuddy-next-local)$/.test(name));
assert.equal(ids.length,18);
const containers=[];
for(const name of ids){
 const raw=JSON.parse(call(['inspect',name]))[0];
 assert.ok(raw.State.Running);if(raw.State.Health)assert.equal(raw.State.Health.Status,'healthy');
 const ports=Object.entries(raw.NetworkSettings.Ports||{}).flatMap(([container,bindings])=>(bindings||[]).map(binding=>({container,host:binding.HostIp,port:Number(binding.HostPort)})));
 assert.ok(ports.every(binding=>binding.host==='127.0.0.1'));
 containers.push({name,health:raw.State.Health?.Status||'running',ports,networks:Object.keys(raw.NetworkSettings.Networks),volumes:raw.Mounts.filter(m=>m.Type==='volume').map(m=>m.Name)});
}
const atkindVolumes=new Set(containers.filter(c=>c.name.endsWith('_atkind-play-local')).flatMap(c=>c.volumes));
assert.ok(containers.filter(c=>c.name.endsWith('_cricbuddy-next-local')).flatMap(c=>c.volumes).every(volume=>!atkindVolumes.has(volume)));
const localKeys=name=>JSON.parse(fs.readFileSync(`.local/stacks/${name}/supabase/signing_keys.json`,'utf8'));
assert.notDeepEqual(localKeys('atkind'),localKeys('cricbuddy'));
const nativeRls=JSON.parse(sql('cricbuddy-next-local',"select json_agg(json_build_object('table',tablename,'rls',rowsecurity)) from pg_tables where schemaname='public'"));
assert.equal(nativeRls.length,9);assert.ok(nativeRls.every(row=>row.rls));
const nativeFunctions=JSON.parse(sql('cricbuddy-next-local',"select json_agg(json_build_object('name',proname,'anon',has_function_privilege('anon',p.oid,'EXECUTE'),'authenticated',has_function_privilege('authenticated',p.oid,'EXECUTE'),'server',has_function_privilege('service_role',p.oid,'EXECUTE'))) from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public'"));
assert.equal(nativeFunctions.length,10);assert.ok(nativeFunctions.every(row=>!row.anon&&row.server&&(row.name==='cricbuddy_consume_ai_quota'?row.authenticated:!row.authenticated)));
assert.equal(sql('cricbuddy-next-local',"select has_table_privilege('authenticated','public.cricbuddy_v2_player_state','SELECT') or has_table_privilege('anon','public.cricbuddy_v2_player_state','UPDATE')"),'f');
assert.equal(sql('atkind-play-local','select enabled from public.v1_ai_settings where id=true'),'f');
assert.equal(sql('atkind-play-local',"select count(*) from pg_tables where schemaname='public' and tablename in ('cricbuddy_sso_codes','cricbuddy_sso_sessions') and rowsecurity"),'2');
assert.equal(sql('atkind-play-local',"select has_table_privilege('authenticated','public.cricbuddy_sso_codes','SELECT') or has_table_privilege('anon','public.cricbuddy_sso_sessions','SELECT')"),'f');
const aiPolicy=JSON.parse(sql('cricbuddy-next-local',"select json_build_object('enabled',enabled,'expiresAt',expires_at,'totalMicros',total_micros,'dailyMicros',daily_micros,'userDailyMicros',user_daily_micros) from public.cricbuddy_local_ai_policy where id"));
assert.ok(aiPolicy.totalMicros<=2000000&&aiPolicy.dailyMicros<=1000000&&aiPolicy.userDailyMicros<=500000);
const report={checkedAt:new Date().toISOString(),status:'passed',activeLocalOrigins:[atkind.NEXT_PUBLIC_SUPABASE_URL,native.SUPABASE_URL],independentDatabaseVolumes:true,independentSigningKeys:true,independentApiCredentials:true,productionPaidAiEnabled:false,controlledLocalAi:aiPolicy,providerCredentialsOnlyInPrivateFile:!!native.CRICBUDDY_LOCAL_AI_ENV_FILE,productionEndpointsConfigured:false,nativeRls,nativeFunctions,containers};
fs.writeFileSync('evidence/cricbuddy-v2-sso/local-services.json',JSON.stringify(report,null,2)+'\n');
console.log('PASS 18 healthy local containers; loopback-only ports, independent volumes/signing/API keys, actual RLS/RPC grants, local-only AI with finite safeguards; production AI/payments disabled.');

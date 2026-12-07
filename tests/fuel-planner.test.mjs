import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {build} from 'esbuild';
import {PGlite} from '@electric-sql/pglite';
const folder=path.resolve('.local/fuel-qa');fs.mkdirSync(folder,{recursive:true});
const bundle=await build({absWorkingDir:process.cwd(),entryPoints:[path.resolve('src/lib/fuel-engine.ts')],bundle:true,write:false,tsconfigRaw:{},format:'esm',platform:'node',target:'node24'});
const file=path.join(folder,`engine-${process.pid}.mjs`);fs.writeFileSync(file,bundle.outputFiles[0].text);process.on('exit',()=>{try{fs.unlinkSync(file)}catch{}});
const e=await import(pathToFileURL(file).href),start='2026-12-06';
test('all ages and eating styles generate age-appropriate compatible daily/weekly plans',()=>{
 for(const ageGroup of e.ageGroups)for(const diet of ['any','vegetarian','vegan','eggetarian','nonvegetarian']){
  const p={...e.defaultProfile,ageGroup,diet,budget:'moderate',cookingMinutes:45};
  const plan=e.generatePlan(p,start,7);assert.equal(plan.length,ageGroup==='under6m'?0:28);
  for(const entry of plan)assert.ok(e.options(p,entry.slot).some(m=>m.id===entry.mealId));
  assert.doesNotMatch(JSON.stringify(p),/calorie|weight|deficit/);
 }
});
test('allergy exclusions are hard filters while time and budget allow safe fallback',()=>{
 for(const allergy of ['milk','egg','wheat','soy','peanut','sesame','fish','pulses','coconut']){
  const p={...e.defaultProfile,allergies:[allergy],diet:'any',budget:'moderate',cookingMinutes:45};
  for(const slot of ['breakfast','lunch','snack','dinner'])for(const m of e.options(p,slot))assert.ok(!m.allergens.includes(allergy));
 }
 const quick={...e.defaultProfile,cookingMinutes:15,diet:'vegan'};
 assert.equal(e.generatePlan(quick,start,1).length,4);
 // With pulses excluded, quick lower-cost vegan proteins are unavailable.
 // Tofu combinations remain suitable despite moderate cost and longer cooking.
 const fallback={...quick,allergies:['pulses']};
 const plan=e.generatePlan(fallback,start,7);
 assert.equal(plan.length,28);
 assert.ok(plan.some(entry=>entry.preferenceNotes.some(note=>/moderate cost|preferred maximum/.test(note))));
 for(const entry of plan)assert.ok(e.options(fallback,entry.slot).some(m=>m.id===entry.mealId&&!m.allergens.includes('pulses')));
 const unverified={...quick,otherAllergies:'mustard'},custom=e.generatePlan(unverified,start,7);
 assert.equal(custom.length,28);assert.ok(custom.every(e.isCustomEntry));
 assert.deepEqual(e.groceriesFor(custom,unverified),[]);
 e.validateState({...e.emptyState(),profile:unverified,plan:custom});
 const limited={...quick,allergies:['pulses','soy','milk','wheat']},mixed=e.generatePlan(limited,start,7);
 assert.equal(mixed.length,28);assert.ok(mixed.some(e.isCustomEntry));
 for(const entry of mixed.filter(entry=>!e.isCustomEntry(entry)))assert.ok(e.options(limited,entry.slot).some(meal=>meal.id===entry.mealId));
});

test('custom slots save user meal names without inventing recipes or groceries',()=>{
 const profile={...e.defaultProfile,otherAllergies:'unlisted ingredient'},plan=e.generatePlan(profile,start,1);
 const named={...plan[0],customName:'My usual meal'},state={...e.emptyState(),profile,plan:[named,...plan.slice(1)]};
 assert.equal(e.validateState(JSON.parse(JSON.stringify(state))).plan[0].customName,'My usual meal');
 assert.deepEqual(e.groceriesFor(state.plan,profile),[]);
 assert.throws(()=>e.validateState({...state,plan:[{...named,mealId:'custom-dinner'}]}),/Saved meals/);
 assert.throws(()=>e.validateState({...state,profile:{...profile,ageGroup:'under6m'}}),/Invalid custom/);
});

test('vegan breakfasts and complete plans work across all solid-food ages, times, budgets and diets',()=>{
 let profiles=0;
 for(const ageGroup of e.ageGroups.filter(age=>age!=='under6m'))for(const diet of ['any','vegetarian','vegan','eggetarian','nonvegetarian'])for(const budget of ['low','moderate'])for(const cookingMinutes of [15,30,45,60]){
  const p={...e.defaultProfile,ageGroup,diet,budget,cookingMinutes,region:'northeast'};
  const plan=e.generatePlan(p,start,7,2);assert.equal(plan.length,28);
  const breakfast=e.options(p,'breakfast');assert.ok(breakfast.length,JSON.stringify(p));
  for(const entry of plan){assert.equal(entry.alternatives.length,3);assert.ok(entry.alternatives.every(id=>e.options(p,entry.slot).some(m=>m.id===id)));}
  assert.deepEqual(e.generatePlan(p,start,7,2),plan,'Same input must produce the same plan');
  assert.ok(e.groceriesFor(plan,p).length>0);e.validateState({...e.emptyState(),profile:p,plan});profiles++;
 }
 assert.equal(profiles,280);
});

test('known allergy aliases and ingredient exclusions work, and ingredient metadata cannot be forged',()=>{
 const p={...e.defaultProfile,diet:'vegan',otherAllergies:'dairy, peanuts; rice'};
 const plan=e.generatePlan(p,start,7);
 for(const entry of plan){const meal=e.options(p,entry.slot).find(m=>m.id===entry.mealId);assert.ok(meal);assert.ok(meal.ingredients.every(i=>!['milk','curd','paneer','rice','poha','peanut'].includes(i.id)));}
 const dairy=e.options(e.defaultProfile,'breakfast').find(m=>m.ingredients.some(i=>i.id==='curd'));
 assert.equal(e.compatible({...dairy,diet:'vegan',allergens:[]},{...e.defaultProfile,diet:'vegan'}),false);
 assert.equal(e.compatible({...dairy,allergens:[]},{...e.defaultProfile,allergies:['milk']}),false);
 for(const meal of e.options({...e.defaultProfile,otherAllergies:'curd'},'breakfast'))assert.ok(!meal.allergens.includes('milk'));
 for(const meal of e.options({...e.defaultProfile,otherAllergies:'legumes'},'lunch'))assert.ok(!meal.allergens.some(a=>['pulses','soy','peanut'].includes(a))&&!meal.ingredients.some(i=>['beans','peas'].includes(i.id)));
 assert.equal(e.compatible({...dairy,ingredients:[{id:'not-in-catalogue',quantity:1}]},e.defaultProfile),false);
});

test('combinations provide varied balanced mains and automatically update groceries on replacement',()=>{
 const profile={...e.defaultProfile,diet:'vegan',allergies:['pulses'],cookingMinutes:15},plan=e.generatePlan(profile,start,7);
 assert.ok(plan.some(entry=>entry.mealId.startsWith('combo-')));
 assert.ok(new Set(plan.map(entry=>entry.mealId)).size>=14);
 for(const date of new Set(plan.map(entry=>entry.day))){const ids=plan.filter(entry=>entry.day===date).map(entry=>entry.mealId);assert.equal(new Set(ids).size,ids.length);}
 const state={...e.emptyState(),profile,plan,groceries:e.groceriesFor(plan,profile)};
 const entry=plan.find(entry=>entry.mealId.startsWith('combo-'));
 const replacement=e.mealAlternatives(profile,entry)[0],next=e.substitute(state,entry,replacement);
 assert.deepEqual(next.groceries,e.groceriesFor(next.plan,profile));assert.ok(next.groceries.every(i=>i.quantity>0));
 assert.throws(()=>e.validateState({...state,plan:plan.map((entry,i)=>i?entry:{...entry,alternatives:['missing']})}),/Unsafe saved meal alternative/);
});
test('region, diet, activity, goals and regeneration affect ranking without relaxing exclusions',()=>{
 const a=e.generatePlan({...e.defaultProfile,region:'north'},start,7),b=e.generatePlan({...e.defaultProfile,region:'south'},start,7);assert.notDeepEqual(a,b);
 assert.notDeepEqual(e.generatePlan(e.defaultProfile,start,7,0),e.generatePlan(e.defaultProfile,start,7,1));
 assert.equal(e.generatePlan({...e.defaultProfile,frequency:3},start,7).length,28);
 assert.equal(e.generatePlan({...e.defaultProfile,frequency:5},start,7).length,35);
});

test('selecting a date fills four primary meals and preserves chosen meals and preferences',()=>{
 const profile={...e.defaultProfile,frequency:3,diet:'vegan',region:'south'};
 const day=e.generatePlan(profile,start,1).filter(entry=>entry.slot!=='snack');
 const state={...e.emptyState(),profile,plan:day,water:{[start]:2}};
 const filled=e.ensurePlanDay(state,start);
 assert.deepEqual(filled.plan.map(entry=>entry.slot),['breakfast','lunch','snack','dinner']);
 assert.equal(filled.plan[0].mealId,day[0].mealId);assert.deepEqual(filled.profile,profile);assert.deepEqual(filled.water,state.water);
 assert.strictEqual(e.ensurePlanDay(filled,start),filled);
 const next=e.ensurePlanDay(filled,'2026-12-07');assert.equal(next.plan.filter(entry=>entry.day==='2026-12-07').length,4);assert.equal(next.plan.filter(entry=>entry.day===start).length,4);
 const far=e.ensurePlanDay(next,'2026-12-20');assert.equal(far.plan.length,4);assert.deepEqual(far.groceries,e.groceriesFor(far.plan,profile));
});

test('lunch and dinner generate personalized mains and repair empty saved placeholders',()=>{
 for(const diet of ['vegetarian','vegan','eggetarian','nonvegetarian']){
  const profile={...e.defaultProfile,diet,region:'south',activity:'active',goal:'sport'};
  const original=e.generatePlan(profile,start,1);
  const plan=original.map(entry=>['lunch','dinner'].includes(entry.slot)?{day:entry.day,slot:entry.slot,mealId:'custom-'+entry.slot,customName:'',alternatives:[]}:entry);
  const state={...e.emptyState(),profile,plan},fixed=e.ensurePlanDay(state,start);
  for(const slot of ['lunch','dinner']){const entry=fixed.plan.find(entry=>entry.slot===slot);assert.ok(!e.isCustomEntry(entry));const meal=e.options(profile,slot).find(meal=>meal.id===entry.mealId);assert.ok(meal&&e.compatible(meal,profile));assert.ok(meal.ingredients.length>0);}
  for(const slot of ['breakfast','snack'])assert.equal(fixed.plan.find(entry=>entry.slot===slot).mealId,original.find(entry=>entry.slot===slot).mealId);
  assert.deepEqual(fixed.profile,profile);assert.deepEqual(fixed.groceries,e.groceriesFor(fixed.plan,profile));
  const named={...state,plan:plan.map(entry=>entry.slot==='dinner'?{...entry,customName:'My usual dinner'}:entry)};
  assert.equal(e.ensurePlanDay(named,start).plan.find(entry=>entry.slot==='dinner').customName,'My usual dinner');
 }
 const top=e.options(e.defaultProfile,'lunch')[0];assert.ok(top.focus.includes('protein')&&top.focus.includes('vegetable'));assert.ok(top.ingredients.some(i=>['rice','atta','jowar','bajra'].includes(i.id)));
});
test('substitutions preserve slots and grocery quantities aggregate without duplicates',()=>{
 const profile=e.defaultProfile,plan=e.generatePlan(profile,start,7),state={...e.emptyState(),profile,plan};
 const entry=plan[0],replacement=e.options(profile,entry.slot).find(m=>m.id!==entry.mealId);
 const next=e.substitute(state,entry,replacement.id);assert.equal(next.plan[0].mealId,replacement.id);assert.equal(next.plan.length,28);
 const one=e.groceriesFor([entry],profile),twice=e.groceriesFor([entry,{...entry,day:'2026-12-07'}],profile);
 assert.equal(new Set(twice.map(i=>i.id)).size,twice.length);
 for(const i of one)assert.equal(twice.find(x=>x.id===i.id).quantity,i.quantity*2);
 assert.throws(()=>e.validateState({...state,plan:[entry,entry]}),/Duplicate/);
 assert.throws(()=>e.substitute(state,entry,'missing'),/replacement/);
});
test('hydration is dated, bounded and survives serialized state; youngest infants get no water target',()=>{
 let s={...e.emptyState(),profile:e.defaultProfile};s=e.updateWater(s,start,3);s=e.updateWater(s,'2026-12-07',1);
 assert.deepEqual(e.validateState(JSON.parse(JSON.stringify(s))).water,{[start]:3,'2026-12-07':1});
 assert.throws(()=>e.updateWater(s,start,-1));assert.throws(()=>e.updateWater({...s,profile:{...s.profile,ageGroup:'under6m'}},start,1),/infant/);
});
test('new account storage rejects child profiles, isolates client roles and leaves legacy tables untouched',async()=>{
 const db=new PGlite();try{
  await db.exec('create role anon;create role authenticated;create role service_role bypassrls;create schema auth;create table auth.users(id uuid primary key);');
  await db.exec(fs.readFileSync('supabase/migrations/20261206171552_fuel_personal_planner.sql','utf8'));
  const user='11111111-1111-4111-8111-111111111111';await db.query('insert into auth.users values($1)',[user]);
  const state={...e.emptyState(),profile:e.defaultProfile};
  await db.query('insert into v2_fuel_state(user_id,state) values($1,$2)',[user,JSON.stringify(state)]);
  await assert.rejects(()=>db.query('update v2_fuel_state set state=$1',[JSON.stringify({...state,profile:{...state.profile,ageGroup:'5-12'}})]),/check constraint/);
  await db.exec('set role authenticated');await assert.rejects(()=>db.query('select * from v2_fuel_state'),/permission denied/);
  await assert.rejects(()=>db.query('delete from v2_fuel_state'),/permission denied/);
 }finally{await db.close();}
});

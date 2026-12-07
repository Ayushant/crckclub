import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {buildSyntheticPlan,buildPublicPlan} from './plan-selector.mjs';
const catalogue=JSON.parse(readFileSync(new URL('./exercises.json',import.meta.url),'utf8')).exercises;
const byId=new Map(catalogue.map(x=>[x.id,x]));
assert.equal(byId.size,catalogue.length);
for(const e of catalogue){assert.equal(e.reviewStatus,'draft');assert.equal(e.review,null);assert.equal(e.demonstrationUrl,null);assert(e.instructions.length>=2);if(e.alternativeId)assert(byId.has(e.alternativeId));}
let tested=0;
const defaults={ageGroup:'5-12',goal:'general',experience:'beginner',sport:'none',location:'home',equipment:['none'],minutes:10,days:2,safety:'none'};
for(const ageGroup of ['5-12','13-17','18-64','65+','under5'])for(const goal of ['general','strength','stamina','cricket','mobility'])for(const experience of ['beginner','intermediate','advanced'])for(const location of ['home','gym','outdoors'])for(const equipment of [['none'],['mat'],['bands'],['dumbbells'],['gym'],['dumbbells','mat','bands','gym']])for(const minutes of [10,15,20,30,45,60])for(const days of [2,3,4,5,6]){
 const p={...defaults,ageGroup,goal,experience,location,equipment,minutes,days,sport:goal==='cricket'?'cricket':'none'};
 const res=buildSyntheticPlan(p,{caregiverPlayReady:ageGroup==='under5',confirmedSetup:['stable support','stable wall','stable chair','stationary bike','treadmill','leg press machine','row machine'],equipmentInstructionConfirmed:true});
 assert(res.ok,JSON.stringify({p,res}));assert(res.syntheticOnly);assert.equal(res.plan.schedule.length,7);assert(res.plan.daysPerWeek<=days);
 let hardDays=[];
 for(const [i,d] of res.plan.schedule.entries())if(d.workout){const w=d.workout;assert(w.minutes<=minutes);assert.equal(w.plannedSeconds,w.exercises.reduce((a,e)=>a+e.activeSeconds+e.restSeconds,0));assert(w.plannedSeconds<=w.minutes*60);assert.equal(w.exercises[0].phase,'warmup');assert.equal(w.exercises.at(-1).phase,'cooldown');assert(w.exercises.some(e=>e.phase==='main'));assert.equal(new Set(w.exercises.map(e=>e.id)).size,w.exercises.length);if(w.strengthDay)hardDays.push(i);
 for(const e of w.exercises){const raw=byId.get(e.catalogueId);assert(raw.ageGroups.includes(ageGroup));assert(raw.locations.includes(location));assert(raw.equipment.every(eq=>equipment.includes(eq)));if(['under5','5-12','13-17','65+'].includes(ageGroup))assert(!raw.equipment.some(eq=>['bands','dumbbells','gym'].includes(eq)));}}
 assert(hardDays.every((d,i)=>i===0||d-hardDays[i-1]>=2));assert.equal(res.plan.schedule.filter(d=>d.workout).length,res.plan.daysPerWeek);tested++;
}
for(const safety of ['concern','unsure'])assert.equal(buildSyntheticPlan({...defaults,safety}).reason,'safety_hold');
assert.equal(buildSyntheticPlan(defaults,{feedback:'pain'}).reason,'safety_hold');assert.equal(buildSyntheticPlan({...defaults,ageGroup:'under5'}).reason,'caregiver_play');assert.equal(buildSyntheticPlan({...defaults,ageGroup:'bad'}).reason,'invalid_profile');assert.equal(buildPublicPlan(defaults).reason,'review_required');
const home=buildSyntheticPlan(defaults);assert(home.ok);assert(home.plan.schedule.filter(d=>d.workout).every(d=>d.workout.exercises.every(e=>!e.setup&&!e.equipment.length)));
const adult={...defaults,ageGroup:'18-64',goal:'strength',minutes:20,experience:'intermediate',days:4,equipment:['dumbbells','mat']};
const x=buildSyntheticPlan(adult,{equipmentInstructionConfirmed:true});assert(x.ok);assert(x.plan.schedule.some(d=>d.workout?.exercises.some(e=>e.equipment.includes('dumbbells'))));
const hard=buildSyntheticPlan(adult,{feedback:'hard'});assert(hard.ok);assert(hard.plan.minutesPerDay<=buildSyntheticPlan(adult).plan.minutesPerDay);
console.log(`${catalogue.length} draft exercise records; ${tested} synthetic profile combinations passed; safety, equipment, review gate and adaptation checks passed.`);
for(const ageGroup of ['under5','5-12','13-17','18-64','65+'])for(const goal of ['general','strength','stamina','cricket','mobility'])for(const location of ['home','gym','outdoors']){
 const r=buildSyntheticPlan({...defaults,ageGroup,goal,location,equipment:['gym','bands','dumbbells','mat']},{caregiverPlayReady:ageGroup==='under5'});assert(r.ok);for(const d of r.plan.schedule)for(const e of d.workout?.exercises??[]){assert(!e.setup);assert.notEqual(e.supervision,'equipment-instruction');}
}
console.log('75 additional no-setup/no-instruction combinations passed.');

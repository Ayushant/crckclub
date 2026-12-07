import {z} from 'zod';
import {meals,mealById,ingredients,mealDiet,type Meal,type Slot} from './fuel-catalogue';
export const ageGroups=['under6m','6-11m','12-23m','2-4','5-12','13-17','18-64','65+'] as const;
export const profileSchema=z.object({ageGroup:z.enum(ageGroups),goal:z.enum(['balanced','energy','sport','growth','budget']),activity:z.enum(['light','moderate','active']),diet:z.enum(['any','vegetarian','vegan','eggetarian','nonvegetarian']),allergies:z.array(z.enum(['milk','egg','wheat','soy','peanut','sesame','fish','pulses','coconut'])).max(9),otherAllergies:z.string().trim().max(160),region:z.enum(['any','north','south','east','west','central','northeast']),budget:z.enum(['low','moderate']),cookingMinutes:z.union([z.literal(15),z.literal(30),z.literal(45),z.literal(60)]),frequency:z.union([z.literal(3),z.literal(4),z.literal(5)])}).strict();
export type Profile=z.infer<typeof profileSchema>;
export const defaultProfile:Profile={ageGroup:'18-64',goal:'balanced',activity:'moderate',diet:'vegetarian',allergies:[],otherAllergies:'',region:'any',budget:'low',cookingMinutes:30,frequency:4};
export const entrySchema=z.object({day:z.iso.date(),slot:z.enum(['breakfast','lunch','snack','snack2','dinner']),mealId:z.string().max(60),customName:z.string().max(120).optional(),alternatives:z.array(z.string().max(60)).max(3).optional(),preferenceNotes:z.array(z.string().max(180)).max(4).optional()}).strict();
export type Entry=z.infer<typeof entrySchema>;
export const grocerySchema=z.object({id:z.string().min(1).max(100),name:z.string().trim().min(1).max(100),quantity:z.number().min(0).max(100000),unit:z.enum(['g','ml','count']),checked:z.boolean(),manual:z.boolean()}).strict();
export type Grocery=z.infer<typeof grocerySchema>;
export const stateSchema=z.object({version:z.literal(1),profile:profileSchema.nullable(),plan:z.array(entrySchema).max(35),generation:z.number().int().min(0).max(100000),groceries:z.array(grocerySchema).max(200),water:z.record(z.iso.date(),z.number().int().min(0).max(30)).refine(value=>Object.keys(value).length<=366,'Keep up to one year of hydration history.')}).strict();
export type FuelState=z.infer<typeof stateSchema>;
export const emptyState=():FuelState=>({version:1,profile:null,plan:[],generation:0,groceries:[],water:{}});
export const storageKey='atkind-fuel-device-v1';
export const indiaDay=(now=new Date())=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Kolkata',year:'numeric',month:'2-digit',day:'2-digit'}).format(now);
export function addDays(day:string,amount:number){z.iso.date().parse(day);return new Date(Date.parse(day+'T12:00:00Z')+amount*86400000).toISOString().slice(0,10);}
export function isAdult(profile:Profile){return profile.ageGroup==='18-64'||profile.ageGroup==='65+';}
export function slotsFor(profile:Profile):Entry['slot'][] {return profile.frequency===5?['breakfast','lunch','snack','snack2','dinner']:['breakfast','lunch','snack','dinner'];}
export const baseSlot=(slot:Entry['slot']):Slot=>slot==='snack2'?'snack':slot;
export const isCustomEntry=(entry:Entry)=>entry.mealId===`custom-${baseSlot(entry.slot)}`;
const allergyAliases:Record<string,string>={dairy:'milk',lactose:'milk',eggs:'egg',gluten:'wheat',peanuts:'peanut',groundnut:'peanut',groundnuts:'peanut',soya:'soy',legumes:'pulses',lentils:'pulses',dal:'pulses'};
function exclusions(profile:Profile){
 const tags=new Set<string>(profile.allergies),ids=new Set<string>();let unknown=false;
 for(const raw of profile.otherAllergies.split(/[,;\n]+/).map(x=>x.trim().toLowerCase()).filter(Boolean)){
  if(raw==='legumes'){for(const a of ['pulses','soy','peanut'])tags.add(a);for(const id of ['beans','peas'])ids.add(id);continue;}
  const tag=allergyAliases[raw]??raw;
  if(profileSchema.shape.allergies.element.options.includes(tag as Profile['allergies'][number]))tags.add(tag);
  else if(ingredients[tag]){ids.add(tag);for(const a of ingredients[tag].allergens)tags.add(a);if(tag==='rice')ids.add('poha');}
  else unknown=true;
 }
 return {tags,ids,unknown};
}
function safeFor(meal:Meal,profile:Profile,excluded:ReturnType<typeof exclusions>){
 if(profile.ageGroup==='under6m'||excluded.unknown||!meal.ingredients.length)return false;
 if(meal.ingredients.some(i=>!ingredients[i.id]||!Number.isFinite(i.quantity)||i.quantity<=0))return false;
 const diet=mealDiet(meal);
 if(profile.diet==='vegan'&&diet!=='vegan')return false;
 if(profile.diet==='vegetarian'&&!['vegan','vegetarian'].includes(diet))return false;
 if(profile.diet==='eggetarian'&&diet==='nonvegetarian')return false;
 if(meal.ingredients.some(i=>excluded.ids.has(i.id)||ingredients[i.id].allergens.some(a=>excluded.tags.has(a))))return false;
 if(meal.allergens.some(a=>excluded.tags.has(a)))return false;
 if(['6-11m','12-23m'].includes(profile.ageGroup)&&!meal.infant)return false;
 if(['2-4','5-12'].includes(profile.ageGroup)&&meal.ingredients.some(i=>['peanut','sesame','makhana'].includes(i.id)))return false;
 return true;
}
/** Hard safety checks only. Cuisine, cost band and cooking time never bypass these checks. */
export function compatible(meal:Meal,profile:Profile){return safeFor(meal,profile,exclusions(profile));}
export function preferenceScore(meal:Meal,p:Profile,slot?:Entry['slot']){
 const has=(id:string)=>meal.ingredients.some(i=>i.id===id);
 const grain=meal.focus.includes('grain'),protein=meal.focus.includes('protein'),produce=meal.focus.includes('vegetable')||meal.focus.includes('fruit');
 return (meal.region===p.region&&p.region!=='any'?22:meal.region==='any'?8:0)
  +(meal.minutes<=p.cookingMinutes?12:-Math.min(24,(meal.minutes-p.cookingMinutes)*0.7))
  +(p.budget==='low'?(meal.budget==='low'?18:-12):12)
  +(p.diet==='nonvegetarian'&&mealDiet(meal)==='nonvegetarian'?10:p.diet==='eggetarian'&&mealDiet(meal)==='eggetarian'?10:0)
  +(p.activity==='active'&&grain&&protein?6:p.activity==='light'&&produce?3:protein?2:0)
  +(p.goal==='sport'&&grain&&protein?6:p.goal==='energy'&&grain?5:p.goal==='growth'&&['curd','milk','paneer','ragi','tofu','moong','masoor'].some(has)?6:p.goal==='budget'&&meal.budget==='low'?8:p.goal==='balanced'&&protein&&produce?4:0)
  +(!isAdult(p)&&protein&&produce?4:0)+(p.ageGroup==='65+'&&meal.infant?5:0)
  +((slot==='lunch'||slot==='dinner')&&protein&&meal.focus.includes('vegetable')&&['rice','atta','jowar','bajra'].some(has)?20:0)
  +(slot==='dinner'&&/khichdi|khichuri|roti/i.test(meal.name)?4:0);
}
export function options(profile:Profile,slot:Entry['slot']){const excluded=exclusions(profile);return meals.filter(m=>m.slots.includes(baseSlot(slot))&&safeFor(m,profile,excluded)).sort((a,b)=>preferenceScore(b,profile,slot)-preferenceScore(a,profile,slot)||a.id.localeCompare(b.id,'en'));}
export function mealAlternatives(profile:Profile,entry:Pick<Entry,'slot'|'mealId'>,limit=3){return options(profile,entry.slot).filter(m=>m.id!==entry.mealId).slice(0,Math.max(0,Math.min(3,limit))).map(m=>m.id);}
function preferenceNotes(meal:Meal,p:Profile){return [
 meal.minutes>p.cookingMinutes?`Safe alternative: ${meal.minutes} minutes; preferred maximum ${p.cookingMinutes}.`:null,
 p.budget==='low'&&meal.budget==='moderate'?'Safe alternative in the moderate cost band; prices vary locally.':null,
 p.region!=='any'&&meal.region!==p.region&&meal.region!=='any'?`Compatible ${meal.region} Indian alternative to ${p.region} cuisine.`:null,
 ].filter((note):note is string=>note!==null);}
export function generatePlan(profile:Profile,start:string,days:1|7,generation=0):Entry[]{
 profileSchema.parse(profile);z.iso.date().parse(start);
 if(profile.ageGroup==='under6m')return [];
 const result:Entry[]=[],used=new Map<string,number>(),families=new Map<string,number>();
 const pools=new Map(slotsFor(profile).map(slot=>[slot,options(profile,slot)]));
 const family=(meal:Meal)=>meal.ingredients.filter(i=>['grain','protein'].includes(ingredients[i.id].group)).map(i=>i.id).sort().join('-');
 for(let d=0;d<days;d++)for(const slot of slotsFor(profile)){
  const available=pools.get(slot)!;
  if(!available.length){result.push({day:addDays(start,d),slot,mealId:`custom-${baseSlot(slot)}`,customName:'',alternatives:[],preferenceNotes:['Use your usual tolerated meal; no ingredients or quantities have been assumed.']});continue;}
  const todayNames=new Set(result.filter(e=>e.day===addDays(start,d)).map(e=>mealById.get(e.mealId)?.name));
  const varied=available.filter(m=>!todayNames.has(m.name)),candidates=varied.length?varied:available;
  const ranked=candidates.map((meal,index)=>({meal,value:preferenceScore(meal,profile,slot)-(used.get(meal.name)??0)*22-(families.get(family(meal))??0)*5-((index-generation%candidates.length+candidates.length)%candidates.length)*0.08})).sort((a,b)=>b.value-a.value||a.meal.id.localeCompare(b.meal.id,'en'));
  const chosen=ranked[0].meal;used.set(chosen.name,(used.get(chosen.name)??0)+1);families.set(family(chosen),(families.get(family(chosen))??0)+1);
  const alternatives=available.filter(m=>m.id!==chosen.id).slice(0,3).map(m=>m.id);
  result.push({day:addDays(start,d),slot,mealId:chosen.id,alternatives,preferenceNotes:preferenceNotes(chosen,profile)});
 }
 return result;
}
export function validateState(value:unknown):FuelState{
 const s=stateSchema.parse(value),keys=new Set<string>();
 if(!s.profile&&s.plan.length)throw Error('A plan needs saved food preferences.');
 for(const entry of s.plan){const key=entry.day+entry.slot;if(keys.has(key))throw Error('Duplicate meal slot.');keys.add(key);if(isCustomEntry(entry)){if(!s.profile||s.profile.ageGroup==='under6m'||!slotsFor(s.profile).includes(entry.slot)||entry.alternatives?.length)throw Error('Invalid custom meal slot.');continue;}const meal=mealById.get(entry.mealId);if(!meal||!s.profile||!slotsFor(s.profile).includes(entry.slot)||!meal.slots.includes(baseSlot(entry.slot))||!compatible(meal,s.profile))throw Error('Saved meals do not match food preferences. Generate a new plan.');for(const id of entry.alternatives??[]){const alternative=mealById.get(id);if(!alternative||!alternative.slots.includes(baseSlot(entry.slot))||!compatible(alternative,s.profile))throw Error('Unsafe saved meal alternative.');}}
 return s;
}
/** Fill the selected date from saved preferences without replacing existing meal choices. */
export function ensurePlanDay(state:FuelState,day:string):FuelState{
 z.iso.date().parse(day);
 if(!state.profile||state.profile.ageGroup==='under6m')return state;
 const existing=state.plan.filter(entry=>entry.day===day);
 const repair=new Set(slotsFor(state.profile).filter(slot=>{const entry=existing.find(e=>e.slot===slot);return !entry||isCustomEntry(entry)&&!entry.customName?.trim()&&options(state.profile!,slot).length>0;}));
 if(!repair.size)return state;
 const generated=generatePlan(state.profile,day,1,state.generation+Math.floor(Date.parse(day+'T12:00:00Z')/86400000));
 const additions=generated.filter(entry=>repair.has(entry.slot));
 const first=state.plan.map(e=>e.day).sort()[0]??day;
 const start=day<first?day:day>addDays(first,6)?addDays(day,-6):first;
 const plan=[...state.plan.filter(entry=>entry.day!==day||!repair.has(entry.slot)),...additions].filter(entry=>entry.day>=start&&entry.day<=addDays(start,6)).sort((a,b)=>a.day.localeCompare(b.day)||slotsFor(state.profile!).indexOf(a.slot)-slotsFor(state.profile!).indexOf(b.slot));
 return {...state,plan,groceries:groceriesFor(plan,state.profile,state.groceries)};
}
export function substitute(state:FuelState,entry:Entry,mealId:string):FuelState{
 if(!state.profile)throw Error('Complete the assessment first.');
 const meal=options(state.profile,entry.slot).find(m=>m.id===mealId);
 if(!meal)throw Error('This replacement does not match your food preferences.');
 if(!state.plan.some(p=>p.day===entry.day&&p.slot===entry.slot))throw Error('Meal slot unavailable.');
 const plan=state.plan.map(p=>p.day===entry.day&&p.slot===entry.slot?{...p,mealId,alternatives:mealAlternatives(state.profile!,{slot:entry.slot,mealId}),preferenceNotes:preferenceNotes(meal,state.profile!)}:p);
 return {...state,plan,groceries:groceriesFor(plan,state.profile,state.groceries)};
}
export function groceriesFor(plan:Entry[],profile:Profile,previous:Grocery[]=[]):Grocery[]{
 const scale=['6-11m','12-23m'].includes(profile.ageGroup)?0.25:profile.ageGroup==='2-4'?0.5:profile.ageGroup==='5-12'?0.75:1;
 const combined=new Map<string,Grocery>();
 for(const entry of plan){
  if(isCustomEntry(entry))continue;
  const meal=mealById.get(entry.mealId);if(!meal||!compatible(meal,profile))throw Error('Update the meal plan before creating groceries.');
  const serving=new Map<string,Grocery>();
  for(const part of meal.ingredients){const ingredient=ingredients[part.id],key=part.id+'-'+ingredient.unit,existing=serving.get(key),quantity=part.quantity*scale;if(existing)existing.quantity+=quantity;else serving.set(key,{id:key,name:ingredient.name,quantity,unit:ingredient.unit,checked:false,manual:false});}
  // A week's quantities must equal the sum of the same rounded servings deducted by Done.
  for(const item of serving.values()){const quantity=Math.round(item.quantity*100)/100,existing=combined.get(item.id);if(existing)existing.quantity+=quantity;else combined.set(item.id,{...item,quantity});}
 }
 return [...combined.values()].map(i=>({...i,quantity:Math.round(i.quantity*100)/100})).sort((a,b)=>a.name.localeCompare(b.name)).concat(previous.filter(i=>i.manual));
}
export function updateWater(state:FuelState,day:string,glasses:number):FuelState{
 z.iso.date().parse(day);z.number().int().min(0).max(30).parse(glasses);
 if(state.profile?.ageGroup==='under6m')throw Error('Use your infant feeding guidance; Fuel does not set water targets for young babies.');
 const water={...state.water,[day]:glasses};const dates=Object.keys(water).sort();for(const old of dates.slice(0,Math.max(0,dates.length-366)))delete water[old];return {...state,water};
}
export function ageGuidance(profile:Profile){
 if(profile.ageGroup==='under6m')return 'Milk feeds suited to your baby’s usual breastmilk or infant-formula feeding routine.';
 if(['6-11m','12-23m'].includes(profile.ageGroup))return 'Soft, mashed complementary meals alongside usual milk feeds, adapted by a caregiver to feeding skills and appetite.';
 if(!isAdult(profile))return 'Balanced meals for growth and everyday play, with portions and textures adapted to age and appetite.';
 return profile.ageGroup==='65+'?'Regular balanced meals with comfortable textures and portions suited to appetite.':'Balanced everyday meals with portions suited to appetite and activity.';
}

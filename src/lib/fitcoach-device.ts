// Entirely local computation. This module has no fetch, cookies, Auth, analytics,
// account identifiers, fingerprinting, geolocation or provider dependencies.
import { z } from 'zod';
import { assessment, libraryEntry, reviewedWorkout } from './fitcoach-rules';
import type { Profile, Snapshot, SessionAction, Feedback, Workout, Session,ActivitySetup } from '../app/tools/fitcoach/fitcoach-v2-api';

export type DeviceCatalogue = { id:string; content:z.infer<typeof libraryEntry> }[];
type LocalPlan={id:string;libraryId:string;profile:Profile;startDay:string;createdAt:string;variants:Record<string,number>;setup?:ActivitySetup;baseVariant?:number};
const emptySetup=():ActivitySetup=>({confirmedSetup:[],caregiverPlayReady:false,adultOrCoachPresent:false,equipmentInstructionConfirmed:false});
const setupSchema=z.object({confirmedSetup:z.array(z.enum(['stable support','stable wall','stable chair','stationary bike','treadmill','leg press machine','row machine','floor mat'])).max(8),caregiverPlayReady:z.boolean(),adultOrCoachPresent:z.boolean(),equipmentInstructionConfirmed:z.boolean()}).strict();
type LocalSession=Session&{planId:string;day:string;createdAt:string;endedAt:string|null;pausedRest:number;pausedMinimumRest:number};
const planSchema=z.object({id:z.uuid(),libraryId:z.string().max(100),profile:assessment,startDay:z.iso.date(),createdAt:z.iso.datetime(),variants:z.record(z.string(),z.number().int().min(0).max(2)),setup:setupSchema.optional(),baseVariant:z.number().int().min(0).max(2).optional()}).strict();
const workoutSchema=reviewedWorkout.safeExtend({id:z.string().max(150),status:z.enum(['scheduled','completed','stopped','rest']),safetyInstructions:z.array(z.string()).optional(),supervision:z.string().optional()});
const sessionSchema=z.object({id:z.uuid(),workout:workoutSchema,planId:z.uuid(),day:z.iso.date(),createdAt:z.iso.datetime(),endedAt:z.iso.datetime().nullable(),index:z.number().int().min(0).max(24),completedExerciseIds:z.array(z.string()).max(24),status:z.enum(['running','paused','completed','stopped']),restUntil:z.iso.datetime().nullable(),elapsedSeconds:z.number().min(0),startedAt:z.iso.datetime().nullable(),feedback:z.enum(['easy','right','hard','pain']).nullable().optional(),exerciseElapsedSeconds:z.number().min(0),exerciseStartedAt:z.iso.datetime().nullable(),minimumRestUntil:z.iso.datetime().nullable(),pausedRest:z.number().min(0),pausedMinimumRest:z.number().min(0)}).strict();
const stateSchema=z.object({version:z.literal(1),profile:assessment.nullable(),safetyHold:z.enum(['concern','unsure','pain']).nullable(),plans:z.array(planSchema).max(100),currentPlanId:z.uuid().nullable(),sessions:z.array(sessionSchema).max(1000),setup:setupSchema.optional()}).strict();
type State={version:1;profile:Profile|null;safetyHold:'concern'|'unsure'|'pain'|null;plans:LocalPlan[];currentPlanId:string|null;sessions:LocalSession[];setup?:ActivitySetup};
type Selection={ok:true;entry:DeviceCatalogue[number];defaultVariant:number}|{ok:false;message:string};
export type DeviceOptions={now?:()=>number;storage?:{read:()=>string|null;write:(value:string)=>void;clear:()=>void};exclusive?:<T>(fn:()=>Promise<T>)=>Promise<T>;programmeFactory?:(profile:Profile,config:{startDay:string;setup:ActivitySetup})=>Selection;requireSetupConfirmation?:boolean;autoPlanSavedAssessment?:boolean};
const blank=():State=>({version:1,profile:null,safetyHold:null,plans:[],currentPlanId:null,sessions:[]});
const day=(now:number)=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kolkata',year:'numeric',month:'2-digit',day:'2-digit'}).format(now);
const datePlus=(date:string,n:number)=>new Date(Date.parse(date+'T00:00:00Z')+n*86400000).toISOString().slice(0,10);
const iso=(n:number)=>new Date(n).toISOString();
const segment=(start:string|null,now:number)=>start?Math.max(0,(now-Date.parse(start))/1000):0;
export function createDeviceFitCoach(input:DeviceCatalogue,options:DeviceOptions={}){
 const catalogue=input.map(entry=>({id:entry.id,content:libraryEntry.parse(entry.content)}));
 const clock=options.now??Date.now;
 let state=blank(),notice:string|null=null,pendingHold:State['safetyHold']=null;
 function refresh(){
  if(!options.storage)return;
  try{const raw=options.storage.read();if(raw&&raw.length>5000000)throw Error('Oversized device data');state=raw?stateSchema.parse(JSON.parse(raw)) as State:blank();}
  catch{notice='Saved device data could not be read. No data was uploaded. Clear this device to begin again.';}
  for(const s of state.sessions){const p=state.plans.find(p=>p.id===s.planId);if((s.status==='running'||s.status==='paused')&&!libFor(p)){stop(s);notice='This programme is no longer available in the reviewed device catalogue. Update your assessment before training.';}}
  if(pendingHold){state.safetyHold=pendingHold;for(const s of state.sessions)if(s.status==='running'||s.status==='paused')stop(s);}
 }
 const clone=<T>(value:T):T=>structuredClone(value);
 const programmeCache=new Map<string,z.infer<typeof libraryEntry>>();
 const libFor=(plan:LocalPlan|undefined)=>{
  if(!plan)return undefined;
  if(options.programmeFactory){
   if(!programmeCache.has(plan.id)){const selected=options.programmeFactory(plan.profile,{startDay:plan.startDay,setup:plan.setup??emptySetup()});if(!selected.ok||selected.entry.id!==plan.libraryId)return undefined;programmeCache.set(plan.id,libraryEntry.parse(selected.entry.content));}
   return programmeCache.get(plan.id);
  }
  return catalogue.find(l=>l.id===plan.libraryId)?.content;
 };
 const current=()=>state.plans.find(p=>p.id===state.currentPlanId);
 const active=()=>state.sessions.find(s=>s.status==='running'||s.status==='paused');
 function save(){if(options.storage){options.storage.write(JSON.stringify(state));if(state.safetyHold===pendingHold)pendingHold=null;}}
 function transact<T>(fn:()=>T):T{const before=clone(state);try{const result=fn();save();return result;}catch(error){state=before;throw error;}}
 function elapsed(s:LocalSession,t=clock()){return Math.min(s.workout.minutes*120,s.elapsedSeconds+(s.status==='running'?segment(s.startedAt,t):0));}
 function stop(s:LocalSession,t=clock()){s.elapsedSeconds=elapsed(s,t);s.status='stopped';s.startedAt=null;s.exerciseStartedAt=null;s.restUntil=null;s.minimumRestUntil=null;s.endedAt=iso(t);}
 function workouts(p:LocalPlan){
  const lib=libFor(p);if(!lib)return [];
  return lib.program.weeks.flatMap((week,i)=>week.workouts.map(slot=>{
   const id=`${p.id}-${i}-${slot.offset}`,variant=p.variants[id]??p.baseVariant??0;
   const existing=state.sessions.find(s=>s.workout.id===id);
   const selected=clone(slot.variants[variant]);
   const setupRequirements=selected.setupRequirements??(lib.program.supervision==='caregiver-guided-play'?['caregiver actively guiding play']:lib.program.supervision==='guardian-supervised'?['appropriate adult or coach supervision']:[]);
   const workout:Workout={...selected,setupRequirements,id,status:existing?.status==='completed'?'completed':existing?.status==='stopped'?'stopped':'scheduled',safetyInstructions:lib.program.safetyInstructions,supervision:lib.program.supervision};
   return {day:datePlus(p.startDay,i*7+slot.offset),workout,variants:slot.variants};
  }));
 }
 function trainingReady(s?:LocalSession){
  if(state.safetyHold)throw Error('Training is paused for a safety concern. Seek appropriate professional guidance before further exercise.');
  if(s){if(s.status!=='running'&&s.status!=='paused')throw Error('This workout has already ended.');if(s.status==='running'&&s.startedAt&&clock()-Date.parse(s.startedAt)>21600000)throw Error('This workout expired. Stop it before continuing.');if(s.planId!==state.currentPlanId||!libFor(current()))throw Error('This workout is no longer eligible. Stop it and follow your current schedule.');}
 }
 function snapshot(selected?:LocalSession):Snapshot{
  const t=clock(),today=day(t),p=current(),lib=libFor(p);let plan:Snapshot['plan']=null,todayWorkout:Workout|null=null;
  if(p&&lib){
   const all=workouts(p),number=Math.min(lib.program.weeks.length,Math.max(1,Math.floor((Date.parse(today)-Date.parse(p.startDay))/604800000)+1)),start=datePlus(p.startDay,(number-1)*7);
   const schedule=Array.from({length:7},(_,i)=>{const date=datePlus(start,i);return {date,label:new Intl.DateTimeFormat('en',{weekday:'short',timeZone:'UTC'}).format(new Date(date+'T00:00:00Z')),workout:all.find(w=>w.day===date)?.workout??null}});
   plan={id:p.id,title:lib.title,explanation:lib.explanation,durationWeeks:lib.program.weeks.length,currentWeek:number,daysPerWeek:lib.days,minutesPerDay:lib.minutes,schedule,weeks:lib.program.weeks.map((w,i)=>({number:i+1,title:w.title,status:all.filter(d=>d.day>=datePlus(p.startDay,i*7)&&d.day<datePlus(p.startDay,(i+1)*7)).every(d=>d.workout.status==='completed')?'completed':today>=datePlus(p.startDay,(i+1)*7)?'elapsed':i+1===number?'current':'upcoming'}))};
   todayWorkout=all.find(w=>w.day===today)?.workout??null;
  }
  const complete=state.sessions.filter(s=>s.status==='completed'),session=selected??active()??[...complete].reverse().find(s=>!s.feedback)??[...state.sessions].reverse().find(s=>s.status==='stopped'&&s.planId===state.currentPlanId)??null;
  return clone({profile:state.profile,plan,today:todayWorkout,session,progress:{completedWorkouts:complete.length,completedMinutes:Math.floor(complete.reduce((n,s)=>n+s.elapsedSeconds,0)/60),completedExercises:complete.reduce((n,s)=>n+s.completedExerciseIds.length,0),history:[...complete].reverse().map(s=>({date:s.day,title:s.workout.title,minutes:Math.floor(s.elapsedSeconds/60)}))},eligibility:{allowed:!state.safetyHold,message:state.safetyHold?'Training is paused. Seek appropriate professional guidance before further exercise.':notice??undefined},guardian:{required:false,consented:false,ageGroup:state.profile?.ageGroup??null},notice,serverTime:iso(t),receivedAt:t});
 }
 function safety(reason:'concern'|'unsure'|'pain'){
  // A failed persistence write must never re-enable training in memory.
  pendingHold=reason;state.safetyHold=reason;for(const s of state.sessions)if(s.status==='running'||s.status==='paused')stop(s);
  save();return snapshot();
 }
 const methods={
  load:async()=>options.autoPlanSavedAssessment&&state.profile&&!current()&&!state.safetyHold&&state.profile.safety==='none'?methods.generate(state.profile):snapshot(),
  configureSetup:async(setup:ActivitySetup)=>transact(()=>{if(active())throw Error('Stop the active workout before changing activity setup.');state.setup=setupSchema.parse(setup);return snapshot();}),
  generate:async(raw:Profile)=>{
   const profile=assessment.parse(raw);if(profile.safety!=='none')return safety(profile.safety);
   return transact(()=>{
   trainingReady();if(active())throw Error('Stop the active workout before updating your assessment.');
   if(state.plans.length>=100)throw Error('This device has reached its local plan limit. Clear device data before creating another plan.');
   const sameAge=state.profile?.ageGroup===profile.ageGroup;
   const candidates=catalogue.filter(({content:l})=>l.age_group===profile.ageGroup&&l.goal===profile.goal&&l.experience===profile.experience&&l.sports.includes(profile.sport)&&l.locations.includes(profile.location)&&l.equipment.every(e=>profile.equipment.includes(e))&&l.minutes<=profile.minutes&&l.days<=profile.days).sort((a,b)=>b.content.days-a.content.days||b.content.minutes-a.content.minutes||b.content.equipment.length-a.content.equipment.length||b.content.version-a.content.version||a.id.localeCompare(b.id));
   state.profile=profile;let match=candidates[0],baseVariant=0;
   if(options.programmeFactory){const selected=options.programmeFactory(profile,{startDay:day(clock()),setup:state.setup??emptySetup()});if(!selected.ok){state.currentPlanId=null;notice=selected.message;return snapshot();}match=selected.entry;baseVariant=selected.defaultVariant;libraryEntry.parse(match.content);}
   if(!match){state.currentPlanId=null;notice='Preferences saved only on this device. No reviewed programme currently matches this age group and these preferences.';return snapshot();}
   let start=day(clock());
   if(sameAge)for(const s of state.sessions){if(s.status==='completed'||s.completedExerciseIds.length||s.elapsedSeconds>=60){const old=state.plans.find(p=>p.id===s.planId),recovery=Math.max(match.content.program.minimumRecoveryDays,libFor(old)?.program.minimumRecoveryDays??1);const next=datePlus(s.day,recovery);if(next>start)start=next;}}
   if(options.programmeFactory&&start!==day(clock())){const selected=options.programmeFactory(profile,{startDay:start,setup:state.setup??emptySetup()});if(!selected.ok)throw Error(selected.message);match=selected.entry;}
   const p:LocalPlan={id:crypto.randomUUID(),libraryId:match.id,profile:clone(profile),startDay:start,createdAt:iso(clock()),variants:{},...(options.programmeFactory?{setup:clone(state.setup??emptySetup()),baseVariant}:{})};
   if(options.programmeFactory)programmeCache.set(p.id,libraryEntry.parse(match.content));
   state.plans.push(p);state.currentPlanId=p.id;notice=null;return snapshot();
  });},
  start:async(id:string,setupConfirmed=false)=>transact(()=>{
   trainingReady();const p=current(),entry=p&&workouts(p).find(w=>w.workout.id===id);if(!p||!entry)throw Error('The selected workout is unavailable.');
   if(options.requireSetupConfirmation!==false&&entry.workout.setupRequirements?.length&&!setupConfirmed)throw Error('Confirm the required activity setup and supervision before starting.');
   const existing=state.sessions.find(s=>s.workout.id===id);if(existing){if(existing.status==='running'||existing.status==='paused')return snapshot(existing);throw Error('This workout has already ended. Follow your recovery schedule.');}
   if(active())throw Error('Finish the active workout first.');if(state.sessions.length>=1000)throw Error('This device has reached its local history limit.');
   const t=iso(clock()),s:LocalSession={id:crypto.randomUUID(),planId:p.id,day:entry.day,createdAt:t,endedAt:null,workout:clone(entry.workout),index:0,completedExerciseIds:[],status:'running',restUntil:null,elapsedSeconds:0,startedAt:t,feedback:null,exerciseElapsedSeconds:0,exerciseStartedAt:t,minimumRestUntil:null,pausedRest:0,pausedMinimumRest:0};state.sessions.push(s);return snapshot(s);
  }),
  session:async(id:string,action:SessionAction)=>transact(()=>{
   const s=state.sessions.find(s=>s.id===id);if(!s)throw Error('Workout unavailable.');const t=clock();
   if(action.action==='complete'&&s.status==='completed')return snapshot(s);
   if(action.action==='stop'){if(s.status==='running'||s.status==='paused')stop(s,t);else if(s.status!=='stopped')throw Error('This workout has already ended.');return snapshot(s);}
   if(action.action==='pause'){
    if(s.status==='running'){s.elapsedSeconds=elapsed(s,t);s.exerciseElapsedSeconds+=segment(s.exerciseStartedAt,t);s.pausedRest=segment(iso(t),s.restUntil?Date.parse(s.restUntil):t);s.pausedMinimumRest=segment(iso(t),s.minimumRestUntil?Date.parse(s.minimumRestUntil):t);s.restUntil=null;s.minimumRestUntil=null;s.startedAt=null;s.exerciseStartedAt=null;s.status='paused';}
    else if(s.status!=='paused')throw Error('This workout has already ended.');return snapshot(s);
   }
   if(action.action==='resume'&&s.status==='stopped'){
    trainingReady();
    if(s.planId!==state.currentPlanId||!libFor(current()))throw Error('This workout is no longer eligible. Follow your current schedule.');
    if(options.requireSetupConfirmation!==false&&s.workout.setupRequirements?.length&&!action.setupConfirmed)throw Error('Confirm the required activity setup and supervision before resuming.');
    // Older Stop actions ended the session. Reopen only on explicit resume,
    // retaining exercise progress and restoring the previous exercise's recovery.
    const recovery=s.index>0?s.workout.exercises[s.index-1]?.restSeconds??0:0;
    s.pausedRest=Math.max(s.pausedRest,recovery);s.pausedMinimumRest=Math.max(s.pausedMinimumRest,recovery);
    s.status='paused';s.endedAt=null;
   }
   trainingReady(s);
   if(action.action==='resume'){
    if(options.requireSetupConfirmation!==false&&s.workout.setupRequirements?.length&&!action.setupConfirmed)throw Error('Confirm the required activity setup and supervision before resuming.');
    if(s.status==='paused'){s.status='running';s.startedAt=iso(t);s.exerciseStartedAt=iso(t+s.pausedRest*1000);s.restUntil=s.pausedRest?iso(t+s.pausedRest*1000):null;s.minimumRestUntil=s.pausedMinimumRest?iso(t+s.pausedMinimumRest*1000):null;s.pausedRest=0;s.pausedMinimumRest=0;}return snapshot(s);
   }
   if(s.status!=='running')throw Error('Resume the workout first.');
   if(action.action==='next'){
    if(action.exerciseId&&s.completedExerciseIds.includes(action.exerciseId))return snapshot(s);
    const ex=s.workout.exercises[s.index];if(!ex||ex.id!==action.exerciseId)throw Error('Complete exercises in order.');
    if(s.restUntil&&Date.parse(s.restUntil)>t)throw Error('Finish the recovery period first.');
    if(s.exerciseElapsedSeconds+segment(s.exerciseStartedAt,t)<ex.minSeconds)throw Error('Follow the reviewed minimum activity time before confirming completion.');
    s.completedExerciseIds.push(ex.id);s.index++;s.exerciseElapsedSeconds=0;s.exerciseStartedAt=iso(t+ex.restSeconds*1000);s.restUntil=ex.restSeconds?iso(t+ex.restSeconds*1000):null;s.minimumRestUntil=ex.minRestSeconds?iso(t+ex.minRestSeconds*1000):null;
   }else if(action.action==='skip-rest'){
    if(!s.restUntil)throw Error('There is no active recovery period.');if(s.minimumRestUntil&&Date.parse(s.minimumRestUntil)>t)throw Error('This minimum recovery period cannot be skipped.');
    if(s.exerciseStartedAt&&Date.parse(s.exerciseStartedAt)>t)s.exerciseStartedAt=iso(t);s.restUntil=null;s.minimumRestUntil=null;
   }else if(action.action==='complete'){
    if(s.index!==s.workout.exercises.length||(s.restUntil&&Date.parse(s.restUntil)>t))throw Error('Complete every exercise and recovery period first.');
    s.elapsedSeconds=elapsed(s,t);s.status='completed';s.startedAt=null;s.exerciseStartedAt=null;s.endedAt=iso(t);
   }
   return snapshot(s);
  }),
  feedback:async(id:string,feedback:Feedback)=>transact(()=>{
   const s=state.sessions.find(s=>s.id===id);if(!s||s.status!=='completed')throw Error('Complete the workout before giving feedback.');
   if(s.feedback&&s.feedback!==feedback)throw Error('Feedback has already been saved.');if(s.feedback)return snapshot(s);s.feedback=feedback;
   if(feedback==='pain'){pendingHold='pain';state.safetyHold='pain';for(const other of state.sessions)if(other.status==='running'||other.status==='paused')stop(other);}
   else if(!state.safetyHold){
    const p=current(),source=state.plans.find(p=>p.id===s.planId);
    if(p&&source&&source.libraryId===p.libraryId&&JSON.stringify(source.profile)===JSON.stringify(p.profile)&&JSON.stringify(source.setup)===JSON.stringify(p.setup)){
     const recent=[...state.sessions].reverse().filter(s=>{const old=state.plans.find(p=>p.id===s.planId);return s.feedback&&old?.libraryId===p.libraryId&&JSON.stringify(old.profile)===JSON.stringify(p.profile)}).slice(0,2);
     for(const w of workouts(p).filter(w=>w.day>day(clock())&&!state.sessions.some(s=>s.workout.id===w.workout.id))){const prior=p.variants[w.workout.id]??p.baseVariant??0;if(feedback==='hard')p.variants[w.workout.id]=Math.max(0,prior-1);else if(!options.programmeFactory&&feedback==='easy'&&recent.length===2&&recent.every(s=>s.feedback==='easy'))p.variants[w.workout.id]=Math.min(w.variants.length-1,prior+1);}
    }
   }
   return snapshot(s);
  }),
  safety:async(reason:'concern'|'unsure')=>safety(reason),
  clearDevice:async()=>{options.storage?.clear();state=blank();pendingHold=null;notice=null;return snapshot();},
 };
 // Web Locks serialize browser tabs; refresh before every operation keeps resumed
 // timers and history coherent. No tab/device identity is generated or retained.
 return new Proxy(methods,{get(target,key){const method=Reflect.get(target,key);if(typeof method!=='function')return method;return(...args:unknown[])=>{const run=async()=>{refresh();return Reflect.apply(method,target,args)};return options.exclusive?options.exclusive(run):run();}}});
}

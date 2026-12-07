/** FitCoach v2 UI/backend boundary. Implement these authenticated routes locally before switching the live page. */
export type Profile = {
  ageGroup: 'under5' | '5-12' | '13-17' | '18-64' | '65+';
  goal: 'general' | 'strength' | 'stamina' | 'cricket' | 'mobility';
  experience: 'beginner' | 'intermediate' | 'advanced';
  sport: 'cricket' | 'other' | 'none';
  location: 'home' | 'gym' | 'outdoors';
  equipment: string[];
  minutes: number;
  days: number;
  safety: 'none' | 'concern' | 'unsure';
};
export type ActivitySetup={confirmedSetup:string[];caregiverPlayReady:boolean;adultOrCoachPresent:boolean;equipmentInstructionConfirmed:boolean};
export type Exercise = { id:string; name:string; instructions:string[]; dosage:string; minSeconds:number;restSeconds:number;minRestSeconds:number; demonstrationUrl?:string; alternative?:string;catalogueId?:string;catalogueVersion?:string;setup?:string;equipment?:string[];supervision?:string;pattern?:string };
export type Workout = { id:string; title:string; minutes:number; exercises:Exercise[]; status:'scheduled'|'completed'|'stopped'|'rest';safetyInstructions?:string[];supervision?:string;setupRequirements?:string[] };
export type Plan = { id:string; title:string; explanation:string; durationWeeks:number; currentWeek:number; daysPerWeek:number; minutesPerDay:number; weeks:{number:number; title:string; status:'current'|'completed'|'elapsed'|'upcoming'}[]; schedule:{date:string; label:string; workout:Workout|null}[] };
export type Session = { id:string; workout:Workout; index:number; completedExerciseIds:string[]; status:'running'|'paused'|'completed'|'stopped'; restUntil:string|null; elapsedSeconds:number; startedAt:string|null; feedback?:Feedback|null;exerciseElapsedSeconds:number;exerciseStartedAt:string|null;minimumRestUntil:string|null };
export type Snapshot = { profile:Profile|null; plan:Plan|null; today:Workout|null; session:Session|null; progress:{completedWorkouts:number; completedMinutes:number; completedExercises:number; history:{date:string;title:string;minutes:number}[]}; eligibility:{allowed:boolean; message?:string}; guardian:{required:boolean;consented:boolean;ageGroup:Profile['ageGroup']|null;link?:string}; notice?:string|null;serverTime:string;receivedAt:number };
export type SessionAction = {action:'next'|'pause'|'resume'|'stop'|'complete'|'skip-rest'; exerciseId?:string;supervised?:boolean;setupConfirmed?:boolean};
export type Feedback = 'easy'|'right'|'hard'|'pain';
const ROOT='/api/v1/fitcoach/personal';
let accountKey='';
const pendingSafety=new Map<string,'concern'|'unsure'>();
function storedConcern(){
  let stored:string|null=null;try{stored=localStorage.getItem('fitcoach-safety-'+accountKey);}catch{ /* The server report must still work when browser storage is disabled. */ }
  return pendingSafety.get(accountKey)??stored;
}
function clearConcern(){pendingSafety.delete(accountKey);try{localStorage.removeItem('fitcoach-safety-'+accountKey);}catch{ /* No stored queue exists. */ }}
async function call<T>(path:string, method='GET', data?:object):Promise<T>{
  const res=await fetch(ROOT+path,{method,credentials:'same-origin',cache:'no-store',signal:AbortSignal.timeout(20000),headers:data?{'content-type':'application/json'}:undefined,body:data?JSON.stringify(data):undefined});
  const payload=await res.json().catch(()=>null);
  if(res.status===403&&payload?.code==='platform-permission-required'){window.location.assign(new URL('/tools/fitcoach',window.location.origin).href);throw new Error('Continuing with device-only planning.');}
  if(!res.ok)throw new Error(typeof payload?.message==='string'?payload.message:typeof payload?.error==='string'?payload.error:'FitCoach could not complete this request. Please try again.');
  if(!payload||typeof payload!=='object')throw new Error('Invalid FitCoach response.');
  return {...payload,receivedAt:Date.now()} as T;
}
export const fitcoachApi={
  load:async()=>{
    let snapshot=await call<Snapshot&{accountKey:string}>('');accountKey=snapshot.accountKey;
    const pending=storedConcern();
    if(pending==='concern'||pending==='unsure'){
      snapshot=await call<Snapshot&{accountKey:string}>('/safety','POST',{safety:pending});
      clearConcern();
    }
    return snapshot;
  },
  safety:async(safety:'concern'|'unsure')=>{
    if(accountKey){pendingSafety.set(accountKey,safety);try{localStorage.setItem('fitcoach-safety-'+accountKey,safety);}catch{ /* Always attempt the actual server report. */ }}
    const snapshot=await call<Snapshot>('/safety','POST',{safety});
    if(accountKey)clearConcern();
    return snapshot;
  },
  generate:(profile:Profile)=>call<Snapshot>('/plan','POST',profile),
  start:(workoutId:string,setupConfirmed=false)=>call<Snapshot>('/sessions','POST',{workoutId,setupConfirmed,supervised:setupConfirmed}),
  configureSetup:async(setup:ActivitySetup):Promise<Snapshot>=>{void setup;throw new Error('Draft activity setup is available only in isolated local testing.');},
  clearDevice:async():Promise<Snapshot>=>{throw new Error('Device data is managed in the device-only version of FitCoach.');},
  session:(id:string,action:SessionAction)=>call<Snapshot>('/sessions/'+encodeURIComponent(id),'PATCH',{...action,supervised:action.setupConfirmed??false}),
  feedback:(id:string,feedback:Feedback)=>call<Snapshot>('/sessions/'+encodeURIComponent(id)+'/feedback','POST',{feedback}),
};

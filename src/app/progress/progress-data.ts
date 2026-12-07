export type ProgressRecord = {
  focus: {source_type:string; source_id:string; actual_seconds:number | null; completed_at:string}[];
  lessons: {lesson_version:number|string; correct_count:number; question_count:number; created_at:string}[];
  matches: {kind:string; score:number; created_at:string}[];
};
export type Activity = {id:string; title:string; timestamp:string; status:'Completed'|'Attempted'; art:'focus'|'learn'|'entertainment'; detail:string; href:string};
const dayFormatter = new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kolkata',year:'numeric',month:'2-digit',day:'2-digit'});
function dayNumber(value:string|Date) {const d=new Date(value);if(!Number.isFinite(d.getTime()))return null;const parts=dayFormatter.formatToParts(d);const part=(name:string)=>Number(parts.find(p=>p.type===name)?.value);return Date.UTC(part('year'),part('month')-1,part('day'))/86400000;}
export function formatDuration(seconds:number){const minutes=Math.floor(seconds/60);const h=Math.floor(minutes/60);const m=minutes%60;return h?`${h} h ${m} m`:`${m} m`;}
export function summarize(record:ProgressRecord,now=new Date()){
 const activities:Activity[]=[...record.focus.map((e):Activity=>({id:`focus:${e.source_type}:${e.source_id}`,title:e.source_type==='task'?'Focus task':'Focus session',timestamp:e.completed_at,status:'Completed',art:'focus',detail:e.source_type==='session'&&typeof e.actual_seconds==='number'&&Number.isFinite(e.actual_seconds)&&e.actual_seconds>=0?formatDuration(e.actual_seconds):'',href:'/tools/focus'})),...record.lessons.map((e,i):Activity=>({id:`iq:${i}:${e.created_at}`,title:'Cricket IQ',timestamp:e.created_at,status:'Attempted',art:'learn',detail:`Lesson v${e.lesson_version} · ${e.correct_count}/${e.question_count}`,href:'/tools/cricket-iq'})),...record.matches.map((e,i):Activity=>({id:`match:${i}:${e.created_at}`,title:`Matchroom · ${e.kind}`,timestamp:e.created_at,status:'Attempted',art:'entertainment',detail:`${e.score} points`,href:'/tools/matchroom'}))];
 activities.sort((a,b)=>(Date.parse(b.timestamp)||0)-(Date.parse(a.timestamp)||0));
 const seconds=record.focus.reduce((total,e)=>total+(e.source_type==='session'&&typeof e.actual_seconds==='number'&&Number.isFinite(e.actual_seconds)?Math.max(0,e.actual_seconds):0),0);
 const today=dayNumber(now);const days=new Set(activities.map(e=>dayNumber(e.timestamp)).filter((d):d is number=>d!==null));let streak=0;
 if(today!==null){let cursor=days.has(today)?today:today-1;while(days.has(cursor)){streak++;cursor--;}}
 return {activities,completed:record.focus.length,seconds,streak};
}

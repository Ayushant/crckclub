'use client';
import {simpleEnglish} from '@/lib/simple-english';
import type { ReactNode } from 'react';
import { CalendarDays, Clock, Dumbbell, Leaf, Check, ChevronDown } from 'lucide-react';
import './fitcoach-unified-home.css';

type Workout = { title:string; minutes:number; status:string };
type Day = { date:string; label:string; workout:Workout|null };
type Week = { number:number; title:string; status:string };
type Program = {title:string; durationWeeks:number; currentWeek:number; daysPerWeek:number; minutesPerDay:number; weeks:Week[]; schedule:Day[]};
const dateKey = (now:number) => now>0 ? new Intl.DateTimeFormat('sv-SE',{year:'numeric',month:'2-digit',day:'2-digit',timeZone:'Asia/Kolkata'}).format(new Date(now)) : '';
function shortDate(date:string){const d=new Date(`${date}T00:00:00Z`);return Number.isFinite(d.getTime())?new Intl.DateTimeFormat('en-US',{month:'short',day:'2-digit',timeZone:'UTC'}).format(d):date;}
function isTraining(d:Day){return !!d.workout&&d.workout.status!=='rest';}
function dayStatus(d:Day){return !isTraining(d)?'Recovery':d.workout?.status==='completed'?'Completed':d.workout?.status==='stopped'?'Stopped':'Workout';}
export default function FitCoachUnifiedHome({plan,now,hasWorkout,children,adjust,selectedDate,onSelectDay}:{plan:Program;now:number;hasWorkout:boolean;children:ReactNode;adjust?:ReactNode;selectedDate?:string;onSelectDay:(date:string)=>void}){
  const todayKey=dateKey(now);
  const currentIndex=plan.schedule.findIndex(d=>d.date>=todayKey);
  const startIndex=Math.floor(Math.max(0,currentIndex<0?plan.schedule.length-1:currentIndex)/7)*7;
  const week=plan.schedule.slice(startIndex,startIndex+7);
  const nextRest=todayKey?plan.schedule.find(d=>d.date>todayKey&&!isTraining(d)):undefined;
  const progress=Math.min(100,Math.max(0,Math.round(plan.weeks.filter(w=>w.status==='completed').length/Math.max(1,plan.durationWeeks)*100)));
  return <section className="fc2-dashboard fcu-home" aria-label="FitCoach home">
    <header className="fcu-heading"><div><p className="fcu-kicker">YOUR PROGRAM</p><h1>My plan</h1><p className="fcu-lead">{simpleEnglish(plan.title)} · {plan.durationWeeks} weeks</p></div></header>
    <div className="fcu-top">
      <section className="fcu-card fcu-program" aria-labelledby="fcu-program-title">
        <div className="fcu-program-intro"><h2 id="fcu-program-title">{simpleEnglish(plan.title)}</h2><p>Your current program</p></div>
        <div className="fcu-plan-bottom"><div className="fcu-progress-caption"><strong>Week {plan.currentWeek} of {plan.durationWeeks}</strong><span>{progress}% complete</span></div>
        <div className="fcu-bar" role="progressbar" aria-label="Completed training weeks" aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress}><span style={{width:`${progress}%`}}/></div>
        <div className="fcu-plan-meta"><span><CalendarDays size={20}/><strong>{plan.daysPerWeek} days/week</strong></span><span><Clock size={20}/><strong>{plan.minutesPerDay} min/day</strong></span></div></div>
      </section>
      <div className={`fcu-workout${hasWorkout?' fcu-has-workout':''}`}>{children}</div>
      <section className="fcu-card fcu-recovery"><span className="fcu-recovery-icon"><Leaf size={26}/></span><h2>Next rest day</h2><p>{nextRest?`${nextRest.label} · ${nextRest.date}`:'No rest day is planned next.'}</p></section>
    </div>
    <section className="fcu-card fcu-week" aria-labelledby="fcu-week-title"><h2 id="fcu-week-title">This week’s exercise</h2><p>Your plan for this week at a glance.</p>
      {week.length?<div className="fcu-days">{week.map(d=><button type="button" onClick={()=>onSelectDay(d.date)} aria-pressed={d.date===(selectedDate??todayKey)} aria-label={`${d.label} ${d.date}: ${dayStatus(d)}`} key={d.date} className={`fcu-day ${isTraining(d)?'training':'recovery'}${d.date===(selectedDate??todayKey)?' current':''}`} aria-current={d.date===todayKey?'date':undefined}><strong>{d.label}</strong><small>{shortDate(d.date)}</small><span className="fcu-day-icon">{d.workout?.status==='completed'?<Check size={20}/>:isTraining(d)?<Dumbbell size={20}/>:<Leaf size={20}/>}</span><span className="fcu-day-status">{dayStatus(d)}</span></button>)}</div>:<p className="fcu-empty">Your training schedule will appear here when it is available.</p>}
    </section>
    <section id="fitcoach-scheduled-workouts" className="fcu-card fcu-schedule" aria-labelledby="fcu-schedule-title"><h2 id="fcu-schedule-title">Planned workouts</h2><p>All workouts and rest days in your plan.</p>
      {plan.schedule.length?<ul>{plan.schedule.map(d=><li key={d.date} className={isTraining(d)?'training':'recovery'}><div className="fcu-schedule-date"><CalendarDays size={19}/><strong>{d.label} · {d.date}</strong></div><div className="fcu-schedule-copy"><span className="fcu-activity">{isTraining(d)?<Dumbbell size={16}/>:<Leaf size={16}/>}<span>{isTraining(d)?d.workout?.title:"Rest day"}</span></span>{isTraining(d)&&d.workout?.status==='completed'&&<small>Completed</small>}{isTraining(d)&&d.workout?.status==='stopped'&&<small>Stopped</small>}</div><div className="fcu-schedule-time">{isTraining(d)?<><Clock size={17}/><span>{d.workout?.minutes} min</span></>:<span aria-label="Rest day">–</span>}</div></li>)}</ul>:<p className="fcu-empty">No scheduled workouts yet.</p>}
      <details className="fcu-program-details"><summary>Full training program <ChevronDown size={18}/></summary><div>{plan.weeks.map(w=><div className={`fcu-program-week${w.status==='current'?' current':''}`} key={w.number}><span className="fcu-week-number">{w.number}</span><div><strong>Week {w.number}</strong><small>{w.title}</small></div><span>{w.status==='completed'?'Completed':w.status==='elapsed'?'Time elapsed':w.status==='current'?'Current':'Upcoming'}</span></div>)}{adjust&&<div className="fcu-adjust">{adjust}</div>}</div></details>
    </section>
  </section>;
}

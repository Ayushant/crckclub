// Adapted from plan-selector.mjs: injected catalogue instead of Node filesystem I/O.
// Selection algorithm and fail-closed public function are unchanged.
export function createSyntheticSelector(catalogue){
const AGE = ['under5','5-12','13-17','18-64','65+'];
const GOALS = ['general','strength','stamina','cricket','mobility'];
const LEVELS = ['beginner','intermediate','advanced'];
const PLACES = ['home','gym','outdoors'];
const EQUIPMENT = ['none','dumbbells','bands','gym','mat'];
const TIMES = [10,15,20,30,45,60];
const DAYS = [2,3,4,5,6];
const CONFIG = {
 'under5':{cap:6,days:3,hard:0, warm:1, cool:1},
 '5-12':{cap:20,days:5,hard:0,warm:2,cool:1},
 '13-17':{cap:30,days:5,hard:2,warm:2,cool:2},
 '18-64':{cap:45,days:6,hard:3,warm:2,cool:2},
 '65+':{cap:20,days:5,hard:2,warm:2,cool:2},
};
const STRENGTH=['squat','hinge','push','pull','lower-strength','core'];
const MOBILITY=['upper-mobility','lower-mobility','balance','recovery'];
const PLAY=['play','coordination','cardio','cricket','balance','upper-mobility','lower-mobility'];
const FOCUS={general:['cardio','squat','push','pull','balance','hinge','lower-mobility','core'],strength:['squat','push','hinge','pull','lower-strength','core'],stamina:['cardio','coordination','cricket','cardio','balance'],cricket:['cricket','coordination','balance','hinge','core','cardio','lower-mobility'],mobility:['lower-mobility','upper-mobility','balance','core','upper-mobility']};
function denied(reason,message){return {ok:false,reason,message};}
function validate(p){return p&&AGE.includes(p.ageGroup)&&GOALS.includes(p.goal)&&LEVELS.includes(p.experience)&&['cricket','other','none'].includes(p.sport)&&PLACES.includes(p.location)&&Array.isArray(p.equipment)&&p.equipment.length>0&&p.equipment.every(x=>EQUIPMENT.includes(x))&&!(p.equipment.includes('none')&&p.equipment.length>1)&&TIMES.includes(p.minutes)&&DAYS.includes(p.days)&&['none','concern','unsure'].includes(p.safety);}
function order(rows, offset, preference){return [...rows].sort((a,b)=>preference(b)-preference(a)||((catalogue.exercises.indexOf(a)+offset)%catalogue.exercises.length)-((catalogue.exercises.indexOf(b)+offset)%catalogue.exercises.length));}
function dateKey(day,offset){const d=new Date(day+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+offset);return d.toISOString().slice(0,10);}
function eligibleRows(p,setup,trained){return catalogue.exercises.filter(e=>e.ageGroups.includes(p.ageGroup)&&e.locations.includes(p.location)&&LEVELS.indexOf(e.minimumExperience)<=LEVELS.indexOf(p.experience)&&e.equipment.every(x=>p.equipment.includes(x))&&(!e.setup||setup.has(e.setup))&&(e.supervision!=='equipment-instruction'||trained));}
// Intentionally private. This is a conservative trial algorithm for synthetic fixtures only.
// Real publication needs a qualified review of exercise records AND algorithm/rules, including age-specific dosage.
function makePlan(p,{startDay='2026-12-07',confirmedSetup=[],equipmentInstructionConfirmed=false,caregiverPlayReady=false,feedback='right',week=1}={}){
 if(!validate(p))return denied('invalid_profile','Complete the fitness assessment with valid choices.');
 if(p.safety!=='none'||feedback==='pain')return denied('safety_hold','Do not start or resume a workout until you have appropriate guidance.');
 if(p.ageGroup==='under5'&&!caregiverPlayReady)return denied('caregiver_play','Show caregiver activity information. Confirm the child is aged 3–4 and comfortable with independent walking before offering these draft play activities. Infants and younger toddlers need a separate reviewed pathway.');
 if(!Number.isInteger(week)||week<1||week>4||!/^\d{4}-\d{2}-\d{2}$/.test(startDay)||!Number.isFinite(Date.parse(startDay)))return denied('invalid_schedule','Invalid programme dates.');
 const cfg=CONFIG[p.ageGroup]; const youth=['under5','5-12'].includes(p.ageGroup);
 const cap=Math.min(cfg.cap,p.experience==='beginner'&&!youth?20:cfg.cap,p.minutes);
 const available=Math.max(youth?5:8,Math.floor(cap*(feedback==='hard'?0.8:1)));
 const count=Math.min(cfg.days,p.days);
 const rows=eligibleRows(p,new Set(confirmedSetup),equipmentInstructionConfirmed);
 const warm=rows.filter(x=>x.phase==='warmup'), cool=rows.filter(x=>x.phase==='cooldown'), main=rows.filter(x=>x.phase==='main');
 if(!warm.length||!cool.length||!main.length)return denied('no_match','No matching activity is available.');
 // Keep the first day available, distribute the rest across the 7-day block.
 const selected=new Set(Array.from({length:count},(_,i)=>Math.floor(i*7/count)));
 let ordinal=0, lastHard=-2, hardCount=0; const schedule=[];
 for(let d=0;d<7;d++){
  const date=dateKey(startDay,d);const label=new Intl.DateTimeFormat('en',{weekday:'short',timeZone:'UTC'}).format(new Date(date+'T12:00:00Z'));
  if(!selected.has(d)){schedule.push({date,label,workout:null});continue;}
  const hard=!youth&&['general','strength','cricket'].includes(p.goal)&&hardCount<cfg.hard&&d-lastHard>=2&&ordinal%2===0;
  if(hard){lastHard=d;hardCount++;}
  const offset=ordinal*7+(week-1)*11;
  let focus=p.ageGroup==='under5'?['play']:p.ageGroup==='5-12'?(p.goal==='mobility'?['balance','upper-mobility','lower-mobility','play']:p.goal==='cricket'||p.sport==='cricket'?['cricket','coordination','balance','cardio','play']:p.goal==='strength'?['play','coordination','balance','upper-mobility']:['play','cardio','coordination','balance']):hard?FOCUS[p.goal]:p.goal==='mobility'?FOCUS.mobility:['cardio','balance','upper-mobility','lower-mobility','coordination',...(p.goal==='cricket'?['cricket']:[])];
  if(p.ageGroup==='65+'&&!hard)focus=['balance','cardio','lower-mobility','upper-mobility'];
  if(p.sport==='cricket'&&p.ageGroup!=='under5'&&p.goal==='general'&&!hard)focus=['cricket',...focus];
  const matched=main.filter(x=>(youth||hard||!STRENGTH.includes(x.pattern)||x.pattern==='core'&&p.goal==='mobility')&&focus.includes(x.pattern)&&(x.goals.includes(p.goal)||(!hard&&x.goals.includes('general'))||youth));
  const pool=matched.length?matched:main.filter(x=>!STRENGTH.includes(x.pattern));
  const w=order(warm,offset,()=>0).slice(0,cfg.warm);const c=order(cool,offset,()=>0).slice(0,cfg.cool);
  let seconds=[...w,...c].reduce((n,x)=>n+x.trialActiveSeconds+x.trialRestSeconds,0);
  const chosen=[];const used=new Set();
  const maxMain=youth?Math.min(8,available):p.experience==='beginner'?8:12;
  const pref=e=>(e.goals.includes(p.goal)?2:0)+(p.sport==='cricket'&&e.pattern==='cricket'?3:0)+(e.equipment.length?2:0)+(p.ageGroup==='65+'&&e.pattern==='balance'?3:0);
  for(let i=0;i<maxMain&&pool.length;i++){
   const pattern=focus[(i+(hard?0:ordinal%focus.length))%focus.length];
   const possible=order(pool.filter(x=>!used.has(x.id)&&seconds+x.trialActiveSeconds+x.trialRestSeconds<=available*60),offset,pref);
   const next=possible.find(x=>x.pattern===pattern)||possible[0];if(!next)break;
   chosen.push(next);used.add(next.id);seconds+=next.trialActiveSeconds+next.trialRestSeconds;
  }
  if(!chosen.length)return denied('no_match','No matching activity fits the available time.');
  const id=`trial-w${week}-${date}`;
  const title=p.ageGroup==='under5'?'Caregiver-led active play':p.ageGroup==='5-12'?(p.goal==='cricket'?'Cricket movement games':'Play and coordination'):hard?(p.goal==='cricket'?'Cricket movement and strength':'Full-body foundations'):p.goal==='mobility'||p.ageGroup==='65+'?'Mobility and balance':'Movement and endurance';
  const exercises=[...w,...chosen,...c].map((e,i)=>({id:`${id}-${i+1}`,catalogueId:e.id,name:e.name,phase:e.phase,pattern:e.pattern,instructions:e.instructions,dosage:`${e.trialActiveSeconds} sec easy trial activity`,activeSeconds:e.trialActiveSeconds,restSeconds:e.trialRestSeconds,equipment:e.equipment,setup:e.setup,supervision:e.supervision}));
  const minutes=Math.ceil(seconds/60);
  schedule.push({date,label,workout:{id,title,minutes,plannedSeconds:seconds,exercises,status:'scheduled',strengthDay:hard}});ordinal++;
 }
 return {ok:true,syntheticOnly:true,reviewStatus:'draft',notice:'SOFTWARE TEST ONLY — NOT A REVIEWED WORKOUT',plan:{id:`trial-${startDay}-w${week}`,title:p.ageGroup==='under5'?'Active play':p.ageGroup==='5-12'?'Movement and play':p.goal==='cricket'?'Cricket movement foundations':p.goal==='mobility'?'Comfortable movement':p.goal==='strength'?'Strength foundations':p.goal==='stamina'?'Movement and stamina':'Everyday fitness foundations',explanation:'Draft preview uses age, goals, activity experience, equipment, space, schedule and safety answers. Times are conservative limits, not total daily activity targets.',durationWeeks:4,currentWeek:week,daysPerWeek:count,minutesPerDay:Math.max(...schedule.map(d=>d.workout?.minutes||0)),weeks:Array.from({length:4},(_,i)=>({number:i+1,title:'Practice and review',status:i+1===week?'current':'upcoming'})),schedule}};
}
// Offline synthetic fixtures only. No production API should call this export or accept its output.
function buildSyntheticPlan(profile,options){return makePlan(profile,options);}
// Explicit fail-closed boundary. Publication adapter must use trusted approved versioned records and independently approved programme rules.
// This bundle supplies neither a professional approval nor a production authorization mechanism.
function buildPublicPlan(){return denied('review_required','Suitable professionally reviewed programme content is not yet available.');}
return {buildSyntheticPlan,buildPublicPlan};
}

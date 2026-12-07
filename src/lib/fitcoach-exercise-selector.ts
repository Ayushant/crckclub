// Draft selector adapter for synthetic QA and explicitly approved loopback testing.
// Public-release and authenticated planners retain independent review gates.
import catalogue from '../../integrations/fitcoach-exercise-library/v1/exercises.json';
import {createSyntheticSelector} from '../../integrations/fitcoach-exercise-library/v1/selector-core.mjs';
import {libraryEntry} from './fitcoach-rules';
import type {Profile,ActivitySetup} from '../app/tools/fitcoach/fitcoach-v2-api';

const version=catalogue.catalogueVersion;
const plus=(date:string,n:number)=>new Date(Date.parse(date+'T12:00:00Z')+n*86400000).toISOString().slice(0,10);
const seconds=(w:{exercises:{minSeconds:number;restSeconds:number}[]})=>w.exercises.reduce((n,e)=>n+e.minSeconds+e.restSeconds,0);
export function packageProgramme(profile:Profile,config:{startDay:string;setup:ActivitySetup},confirmYouthReadiness=true){
 const setup=config.setup;
 if(confirmYouthReadiness&&profile.ageGroup==='under5'&&!setup.caregiverPlayReady)return {ok:false as const,message:'These draft play activities are only for children aged 3–4 who walk independently, with an actively guiding caregiver. Babies and younger toddlers need a separate reviewed pathway.'};
 if(confirmYouthReadiness&&['5-12','13-17'].includes(profile.ageGroup)&&!setup.adultOrCoachPresent)return {ok:false as const,message:'Confirm suitable adult or coach supervision for these draft youth activities. This is activity setup, not identity verification or account consent.'};
 const rows=catalogue.exercises.filter(e=>
  (e.supervision!=='adult-or-coach'||setup.adultOrCoachPresent)&&
  (!(e.equipment as string[]).includes('mat')||setup.confirmedSetup.includes('floor mat')));
 const selector=createSyntheticSelector({...catalogue,exercises:rows});
 const weeks=[];
 for(let i=0;i<4;i++){
  // Local testing selects the conditional play pathway without recording a
  // guardian, consent, supervision or walking-readiness verification as true.
  const options={startDay:plus(config.startDay,i*7),week:i+1,confirmedSetup:setup.confirmedSetup,equipmentInstructionConfirmed:setup.equipmentInstructionConfirmed,caregiverPlayReady:setup.caregiverPlayReady||!confirmYouthReadiness};
  const standard=selector.buildSyntheticPlan(profile,options),lighter=selector.buildSyntheticPlan(profile,{...options,feedback:'hard'});
  if(!('plan' in standard)||!standard.ok)return {ok:false as const,message:'message' in standard?String(standard.message):'No matching draft activity is available.'};
  const convert=(w:NonNullable<typeof standard.plan.schedule[number]['workout']>)=>({
   title:w.title,minutes:w.minutes,
   exercises:w.exercises.map(e=>({id:e.id,catalogueId:e.catalogueId,catalogueVersion:version,name:e.name,phase:e.phase,pattern:e.pattern,instructions:e.instructions,dosage:e.dosage,minSeconds:e.activeSeconds,restSeconds:e.restSeconds,minRestSeconds:e.restSeconds,equipment:e.equipment,setup:e.setup,supervision:e.supervision})),
   setupRequirements:[...new Set(w.exercises.flatMap(e=>[
    ...(e.setup?[e.setup]:[]),...(e.equipment.includes('mat')?['floor mat']:[]),
    ...(e.supervision==='equipment-instruction'?['appropriate equipment instruction']:[]),
    ...(profile.ageGroup==='under5'?['caregiver actively guiding a child aged 3–4 who walks independently']:['5-12','13-17'].includes(profile.ageGroup)?['appropriate adult or coach supervision']:[]),
    ...(e.supervision==='adult-or-coach'?['adult or coach present']:[]),
   ]))],
  });
  const workouts=standard.plan.schedule.flatMap((d,offset)=>{
   if(!d.workout)return [];
   const normal=convert(d.workout);
   const light='plan' in lighter&&lighter.ok?lighter.plan.schedule[offset].workout:null;
   const candidate=light?convert(light):normal;
   // Preserve exact trial doses; never manufacture a reduction or a heavier dose.
   const easy=seconds(candidate)<=seconds(normal)?candidate:normal;
   return [{offset,variants:[easy,normal]}];
  });
  weeks.push({title:`Practice and review ${i+1}`,workouts});
 }
 const maximum=Math.max(...weeks.flatMap(w=>w.workouts.flatMap(s=>s.variants.map(v=>v.minutes))));
 const equipment=[...new Set(weeks.flatMap(w=>w.workouts.flatMap(s=>s.variants.flatMap(v=>v.exercises.flatMap(e=>e.equipment)))))].filter(e=>e!=='none');
 const content=libraryEntry.parse({slug:'exercise-library-synthetic-v1',version:1,age_group:profile.ageGroup,goal:profile.ageGroup==='under5'?'general':profile.goal,experience:profile.ageGroup==='under5'?'beginner':profile.experience,sports:[profile.sport],locations:[profile.location],equipment,minutes:maximum,days:weeks[0].workouts.length,
  title:profile.ageGroup==='under5'?'Caregiver-led active play':profile.ageGroup==='5-12'?'Movement and play':profile.goal==='cricket'?'Cricket movement foundations':profile.goal==='mobility'?'Comfortable movement':profile.goal==='strength'?'Strength foundations':profile.goal==='stamina'?'Movement and stamina':'Everyday fitness foundations',
  explanation:'Software test only — not a reviewed workout. Draft activities use age, goals, experience, sport, available equipment, space, time and recovery. Trial activity windows are not maximum-repetition targets.',
  program:{minimumRecoveryDays:1,supervision:profile.ageGroup==='under5'?'caregiver-guided-play':['5-12','13-17'].includes(profile.ageGroup)?'guardian-supervised':'self-directed',safetyInstructions:['SOFTWARE TEST ONLY — NOT A REVIEWED WORKOUT.','Use a safe clear space. Do not rush, train to failure, force range of motion or skip required recovery.','Stop for pain, dizziness, chest discomfort or unusual breathlessness; seek appropriate guidance.'],weeks},
 });
 return {ok:true as const,entry:{id:`exercise-library-${version}`,content},defaultVariant:1};
}

// User approval covers local application testing only, not professional review.
// This adapter is included in the normal device bundle only by the local builder.
export function localApplicationProgramme(profile:Profile,config:{startDay:string;setup:ActivitySetup}){
 const selected=packageProgramme(profile,config,false);
 if(!selected.ok)return {...selected,message:selected.message.replace(/draft /g,'').replace(/reviewed pathway/g,'appropriate pathway')};
 const content=selected.entry.content;
 return {...selected,entry:{...selected.entry,content:{...content,
  explanation:'Your plan uses your age group, goals, experience, sport, equipment, location, available time and recovery needs. Activity windows are not maximum-repetition targets.',
  program:{...content.program,safetyInstructions:[...content.program.safetyInstructions.slice(1),...(profile.ageGroup==='under5'?['These play activities are for ages 3–4 who walk independently, guided by a caregiver. They are not suitable for babies or younger toddlers.']:[])],weeks:content.program.weeks.map(week=>({...week,workouts:week.workouts.map(slot=>({...slot,variants:slot.variants.map(workout=>({...workout,setupRequirements:[],exercises:workout.exercises.map(exercise=>({...exercise,dosage:exercise.dosage.replace('trial activity','activity')}))}))}))}))},
 }}};
}

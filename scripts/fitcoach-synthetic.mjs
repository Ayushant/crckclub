// Explicit local QA fixtures, never professional review and never database rows.
export function syntheticCatalogue(){
 const ages=['under5','5-12','13-17','18-64','65+'];
 return ages.flatMap(age=>['general','mobility',...(age==='under5'?[]:['strength','stamina','cricket'])].flatMap(goal=>['beginner',...(age==='under5'?[]:['intermediate','advanced'])].map(experience=>({
  id:`synthetic-${age}-${goal}-${experience}`,
  content:{slug:`synthetic-${age.replace('+','plus')}-${goal}-${experience}`,version:1,age_group:age,goal,experience,sports:['cricket','other','none'],locations:['home','gym','outdoors'],equipment:[],minutes:1,days:2,
   title:`Synthetic ${age} ${goal} test`,explanation:'Synthetic local development programme. Tests app behaviour only; this is not reviewed exercise guidance.',
   program:{minimumRecoveryDays:1,supervision:age==='under5'?'caregiver-guided-play':['5-12','13-17'].includes(age)?'guardian-supervised':'self-directed',safetyInstructions:['Synthetic test content only. Do not use this programme as exercise advice.',...(age==='under5'?['Any real activity for this age must be caregiver-guided active play.']:['Keep age-appropriate supervision and stop for pain, dizziness or unusual discomfort.'])],weeks:[{title:'Synthetic test phase',workouts:[0,3].map(offset=>({offset,variants:[0,1].map(level=>({title:`Synthetic ${age} ${goal} session`,minutes:1,exercises:['warmup','main','cooldown'].map((phase,i)=>({id:`synthetic-${phase}`,name:`Synthetic ${phase} activity`,phase,instructions:['Test fixture: confirms timing, sequence and completion controls. Not an exercise prescription.'],dosage:`Wait ${10+level} seconds, then confirm the test step.`,minSeconds:10+level,restSeconds:i===0?2:0,minRestSeconds:i===0?2:0}))}))}))}]}
  }
 }))));
}

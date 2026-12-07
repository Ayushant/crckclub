'use client';

import {useState,useRef} from 'react';
import {simpleEnglish} from '@/lib/simple-english';
import type {Profile} from '@/lib/fuel-engine';
import './fuel-assessment-v2.css';

type Props={value:Profile;set:(p:Profile)=>void;submit:()=>void;button:string;choices:Record<string,[string,string][]>;labels:Record<string,string>;allergens:readonly Profile['allergies'][number][]};
const ART='/images/fuel-assessment-v2/';
const steps=[
 {title:'A little about you',hint:'Choose the age group and goal for this meal plan.',keys:['ageGroup','goal']},
 {title:'How do you eat and move?',hint:'Choose what fits your everyday routine.',keys:['activity','diet']},
 {title:'Make it work for your day',hint:"Pick your usual food, budget and cooking choices.",keys:['region','budget','cookingMinutes','frequency']},
 {title:'Any food you cannot eat?',hint:'Check this list before making your meals.',keys:[]},
];
const goalArt:Record<string,string>={balanced:'balance',energy:'activity',sport:'growth',growth:'strength',budget:'balance'};
export function FuelAssessmentVisual({value,set,submit,button,choices,labels,allergens}:Props){
 const [step,setStep]=useState(0);
 const root=useRef<HTMLDivElement>(null),heading=useRef<HTMLHeadingElement>(null);
 const current=steps[step];
 function move(index:number){setStep(index);requestAnimationFrame(()=>{heading.current?.focus({preventScroll:true});root.current?.scrollIntoView({block:'start',behavior:'auto'});});}
 function select(key:string,v:string){set({...value,[key]:['frequency','cookingMinutes'].includes(key)?Number(v):v});}
 return <div className="fuel-assessment-wizard fuel-assessment-v2" ref={root} data-current-step={step+1}>
  <div className="fuel-wizard-top">
   {step>0?<button className="fuel-back" type="button" aria-label="Previous step" onClick={()=>move(step-1)}>{'\u2190'}</button>:<span className="fuel-back-placeholder"/>}
   <div className="fuel-stepper" aria-label={`Step ${step+1} of ${steps.length}`}><div className="fuel-step-dots" aria-hidden="true">{steps.map((_,i)=><span className={i<=step?'is-active':''} key={i}/>)}</div><span>Step {step+1} of {steps.length}</span></div><span className="fuel-wizard-pill">Fuel</span>
  </div>
  <header className="fuel-wizard-hero"><div><h1>Let&apos;s make your<br className="fuel-wide-break"/> meal plan</h1><p>Tell us a little about you. Get meals that fit your day.</p></div><img src={ART+'hero.webp'} alt="" aria-hidden="true"/></header>
  <form className="fuel-wizard-card fuel-v2-form" onSubmit={e=>{e.preventDefault();if(step===3)submit();}}>
   <div className="fuel-wizard-title"><h2 tabIndex={-1} ref={heading}>{current.title}</h2><p>{current.hint}</p></div>
   <div className={'fuel-v2-fields'+(step===2?' fuel-v2-pairs':'')}>
   {current.keys.map(key=>{const art=key==='goal';return <div key={key} className={'fuel-v2-field fuel-v2-'+key}>
    <h3>{labels[key]}</h3><div className={'fuel-choice'+(art?' fuel-choice-art':'')}><div className="fuel-choices" role="group" aria-label={labels[key]}>
     {choices[key].map(([v,name])=>{const selected=String(value[key as keyof Profile])===v;return <button key={v} className="fuel-option" type="button" aria-pressed={selected} onClick={()=>select(key,v)}>
      {art&&<span className="fuel-option-art" aria-hidden="true"><img src={ART+(goalArt[v]||'balance')+'.webp'} alt=""/></span>}
      <span className="fuel-option-text">{name}</span><span className="fuel-check" aria-hidden="true">{selected?'\u2713':''}</span>
     </button>;})}
    </div></div></div>;})}
   {step===3&&<><fieldset data-fuel-step="4"><legend>Food you cannot eat</legend><div data-fuel-allergy-options="true">{allergens.map(a=><label key={a}><input type="checkbox" checked={value.allergies.includes(a)} onChange={e=>set({...value,allergies:e.target.checked?[...value.allergies,a]:value.allergies.filter(x=>x!==a)})}/>{a}</label>)}</div><label className="fuel-v2-other">Any other food you cannot eat?<input value={value.otherAllergies} maxLength={160} onChange={e=>set({...value,otherAllergies:e.target.value})}/></label><p className="guidance-note">We leave out food you cannot eat. You can add food you usually eat.</p></fieldset><p className="fuel-v2-note">Choose meals and snacks for your day. Check food packs and how food is cooked for anything you cannot eat.</p></>}
   </div>
   {step<3?<button key="continue" className="fuel-next" type="button" onClick={event=>{event.preventDefault();move(step+1);}}>Continue <span aria-hidden="true">{'\u2192'}</span></button>:<button key="generate" className="fuel-next" type="submit">{simpleEnglish(button)} <span aria-hidden="true">{'\u2192'}</span></button>}
  </form>
 </div>;
}

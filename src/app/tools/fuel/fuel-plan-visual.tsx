'use client';
import {FuelPopup,FuelChoice} from './fuel-popup';
import {simpleEnglish,foodName} from '@/lib/simple-english';

import { ArrowLeft, ArrowRight, CalendarDays, ChevronDown, Clock3, Coffee, Info, Leaf, Moon, Plus, RefreshCw, Sun, Utensils } from 'lucide-react';
import { ageGuidance, isCustomEntry, options, type Entry, type Profile } from '@/lib/fuel-engine';
import { mealById } from '@/lib/fuel-catalogue';
import { mealArt } from '@/lib/fuel-meal-art';
import { FuelRecipeDialog } from './fuel-recipe-dialog';
import './fuel-plan-visual.css';

const art = '/images/fuel-plan-visual/';
const shortDate = (day:string) => new Intl.DateTimeFormat('en-IN',{day:'numeric',month:'short',timeZone:'UTC'}).format(new Date(day+'T12:00:00Z'));
const weekday = (day:string) => new Intl.DateTimeFormat('en-IN',{weekday:'short',timeZone:'UTC'}).format(new Date(day+'T12:00:00Z'));
const longDate = (day:string) => new Intl.DateTimeFormat('en-IN',{weekday:'long',day:'numeric',month:'short',timeZone:'UTC'}).format(new Date(day+'T12:00:00Z'));
function addDays(day:string,n:number){const d=new Date(day+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10);}
const slots={breakfast:{label:'Breakfast',icon:Sun,tone:'breakfast'},lunch:{label:'Lunch',icon:Utensils,tone:'lunch'},snack:{label:'Snack',icon:Coffee,tone:'snack'},snack2:{label:"Extra snack",icon:Coffee,tone:'snack'},dinner:{label:'Dinner',icon:Moon,tone:'dinner'}};

type Props={onRepeatMeal:(entry:Entry)=>void;onCancelRepeat:(entry:Entry)=>void;isRepeating:(entry:Entry)=>boolean;onUndoMeal:(entry:Entry)=>void;loggedMealName:(entry:Entry)=>string|undefined;onFinishMeal:(entry:Entry)=>void;isMealFinished:(entry:Entry)=>boolean;mealWaterCard?:import('react').ReactNode;profile:Profile|null|undefined;plan:Entry[];days:string[];day:string;setDay:(day:string)=>void;onBuild:(profile:Profile,count:1|7)=>void;onSwap:(entry:Entry,id:string)=>void;onCustom:(entry:Entry,name:string)=>void;onAssessment:()=>void;onPreferences:()=>void;onGrocery:()=>void};

export function FuelPlanHeader({count}:{count:number}){return <header className="fuel-plan-hero"><div className="fuel-plan-hero-copy"><span className="fuel-plan-kicker"><Leaf size={18} aria-hidden="true"/> Fuel</span><h1>My plan</h1><p>Sample meal ideas · Made for you</p><p className="fuel-plan-draft">{count} meal ideas · Not yet checked by a food expert · Made from your choices</p></div><img className="fuel-plan-hero-art" src="/images/fuel-meals-spacious/hero.webp" alt="" aria-hidden="true"/></header>;}

function MealCard({entry,profile,onSwap,onCustom,onGrocery,additional,onFinishMeal,isMealFinished,onUndoMeal,loggedMealName,onRepeatMeal,onCancelRepeat,isRepeating}:Pick<Props,'onSwap'|'onCustom'|'onGrocery'|'onFinishMeal'|'isMealFinished'|'onUndoMeal'|'loggedMealName'|'onRepeatMeal'|'onCancelRepeat'|'isRepeating'>&{entry:Entry;profile:Profile;additional?:Entry}){
 const info=slots[entry.slot], Icon=info.icon;
 const custom=isCustomEntry(entry),finished=isMealFinished(entry);
 const meal=custom?undefined:mealById.get(entry.mealId);
 const title=(meal?foodName(meal.name):undefined)??"Choose food you usually eat";
 const illustration=meal?mealArt(meal):undefined;
 const key=entry.day+entry.slot;
 if(!custom&&!meal)return <article className={'fuel-plan-meal '+info.tone}><div className="fuel-meal-copy"><h3>{info.label}{entry.slot==='snack'&&profile.frequency===3?' (optional)':''}</h3><p>We cannot show this meal. Make a new plan to try again.</p></div></article>;
 if(finished)return <article className={'fuel-plan-meal is-completed '+info.tone} aria-label={info.label+' completed'}><div className="fuel-meal-copy"><h3>{info.label}</h3><p className="fuel-meal-name">{foodName(loggedMealName(entry)??title)}</p><p className="fuel-completed-badge" role="status">Meal completed ✓</p><div className="fuel-completed-actions"><button className="fuel-meal-repeat" type="button" aria-label={'Need '+info.label.toLowerCase()+' again'} onClick={()=>onRepeatMeal(entry)}>Need again</button>{loggedMealName(entry)&&<button className="fuel-meal-undo" type="button" aria-label={'Undo '+info.label.toLowerCase()+' completion'} onClick={()=>onUndoMeal(entry)}>Undo</button>}</div>{additional&&<FuelPopup className="fuel-extra-snack" label={<>Extra snack</>}><MealCard entry={additional} profile={profile} onSwap={onSwap} onCustom={onCustom} onGrocery={onGrocery} onUndoMeal={onUndoMeal} loggedMealName={loggedMealName} onRepeatMeal={onRepeatMeal} onCancelRepeat={onCancelRepeat} isRepeating={isRepeating} onFinishMeal={onFinishMeal} isMealFinished={isMealFinished}/></FuelPopup>}</div></article>;
 return <article className={'fuel-plan-meal '+info.tone}>
  <div className="fuel-meal-art">{illustration?<img src={meal&&/^(?:soft oats|soft oat porridge)\s*\+\s*(?:soft )?papaya$/i.test(title)?"/images/fuel-meals-spacious/oats-papaya.webp":meal&&/^(?:veg poha|vegetable poha)\s*\+\s*dahi\s*\+\s*cooked carrot$/i.test(title)?"/images/fuel-meals-spacious/poha-dahi.webp":(art+illustration.file+'.webp')} alt={illustration.description} loading="lazy"/>:<Utensils size={48} aria-hidden="true"/>}</div>
  <div className="fuel-meal-copy"><h3><span className="fuel-meal-icon"><Icon size={20} aria-hidden="true"/></span>{info.label}{entry.slot==='snack'&&profile.frequency===3?' (optional)':''}</h3><p className="fuel-meal-name">{custom?(entry.customName||title):title}</p>
   {meal&&<p className="fuel-meal-time"><Clock3 size={16} aria-hidden="true"/> {meal.minutes} min</p>}
   {custom?<FuelPopup className="fuel-meal-action fuel-custom-action" label={<><Plus size={17} aria-hidden="true"/>{entry.customName?'Edit your meal':'Add your meal'}</>}><div className="fuel-meal-extra"><label htmlFor={'custom-'+key}>Food you usually eat</label><input id={'custom-'+key} aria-label={`Usual ${entry.slot} meal on ${entry.day}`} value={entry.customName??''} maxLength={120} onChange={e=>onCustom(entry,e.target.value)}/><p>This is your own meal. Add what you need to the shopping list.</p><button type="button" onClick={onGrocery}>Add your ingredients</button></div></FuelPopup>:meal&&<div className="fuel-meal-actions">
    <FuelRecipeDialog meal={meal}/>
    <FuelChoice className="fuel-meal-action" label={'Choose another '+info.label.toLowerCase()} trigger={<><RefreshCw size={17} aria-hidden="true"/> Change meal</>} value={entry.mealId} options={options(profile,entry.slot).map(meal=>[meal.id,foodName(meal.name)])} onChange={id=>onSwap(entry,id)}/>
   </div>}
   <div className="fuel-meal-completion"><button className="fuel-meal-finish" type="button" aria-label={`Complete ${info.label.toLowerCase()}`} onClick={()=>onFinishMeal(entry)}>Done</button></div>
   {finished&&loggedMealName(entry)&&foodName(loggedMealName(entry)!)!==title&&<small className="fuel-meal-log-name">Logged: {foodName(loggedMealName(entry)!)}</small>}
   {isRepeating(entry)&&<div className="fuel-repeat-note"><small>Eating this meal again. Tap Done after eating to use its ingredients.</small><button type="button" className="fuel-meal-undo" aria-label={'Cancel repeat '+info.label.toLowerCase()} onClick={()=>onCancelRepeat(entry)}>Cancel</button></div>}
   {custom&&<small className="fuel-meal-log-name">Your own meal has no listed amounts. Update food left yourself.</small>}
   {meal&&meal.allergens.length>0&&<p className="fuel-meal-allergens">Contains: {meal.allergens.join(', ')}</p>}
   {additional&&<FuelPopup className="fuel-extra-snack" label={<>Extra snack</>}><MealCard entry={additional} profile={profile} onSwap={onSwap} onCustom={onCustom} onGrocery={onGrocery} onUndoMeal={onUndoMeal} loggedMealName={loggedMealName} onRepeatMeal={onRepeatMeal} onCancelRepeat={onCancelRepeat} isRepeating={isRepeating} onFinishMeal={onFinishMeal} isMealFinished={isMealFinished}/></FuelPopup>}
  </div>
 </article>;
}

export function FuelPlanVisual({onRepeatMeal,onCancelRepeat,isRepeating,onUndoMeal,loggedMealName,onFinishMeal,isMealFinished,mealWaterCard,profile:p,plan,days,day,setDay,onBuild,onSwap,onCustom,onAssessment,onPreferences,onGrocery}:Props){
 const start=days.length&&day>=days[0]&&day<=addDays(days[0],6)?days[0]:day;
 const week=Array.from({length:7},(_,i)=>addDays(start,i));

 const currentEntries=plan.filter(e=>e.day===day);
 function selectDay(d:string){setDay(d);}
 return <section className="fuel-plan-screen" aria-label="My meal plan">
  {!p?<div className="fuel-plan-empty"><Leaf size={32} aria-hidden="true"/><h2>Your meals, your way.</h2><p>Complete the questions to create a meal plan.</p><button type="button" onClick={onAssessment}>Start questions <ArrowRight size={18}/></button></div>:<>
   {mealWaterCard}
   <div className="fuel-plan-toolbar">
    <div className="fuel-plan-week" aria-label="Select a day">{week.map(d=><button type="button" key={d} className={day===d?'selected':''} aria-pressed={day===d} onClick={()=>selectDay(d)}><strong>{weekday(d)}</strong><span>{shortDate(d)}</span></button>)}</div>
    <div className="fuel-plan-mobile-date"><button type="button" aria-label="Previous day" onClick={()=>selectDay(addDays(day,-1))}><ArrowLeft size={19}/></button><strong>{weekday(day)}, {shortDate(day)}</strong><button type="button" aria-label="Next day" onClick={()=>selectDay(addDays(day,1))}><ArrowRight size={19}/></button></div>

    <FuelPopup className="fuel-plan-change" label={<>Change my plan <ChevronDown size={17}/></>}>{close=><div className="fuel-change-menu"><label><CalendarDays size={16}/> Choose a day<input type="date" value={day} onChange={e=>{if(e.target.value){selectDay(e.target.value);close();}}}/></label><button type="button" onClick={()=>{onBuild(p,7);close();}}>Make a new 7-day plan</button><button type="button" onClick={()=>{onBuild(p,1);close();}}>Make meals for this day</button><p>Your new meals will replace this plan.</p><button type="button" onClick={()=>{onPreferences();close();}}>Change my choices</button></div>}</FuelPopup>
   </div>
   
{p.ageGroup==='under6m'?<div className="fuel-plan-empty"><h2>Milk feeding</h2><p>Follow your baby’s usual breastmilk or infant-formula feeding routine.</p><a href="https://www.who.int/health-topics/complementary-feeding/" target="_blank" rel="noreferrer">WHO: feeding babies alongside milk</a></div>:!currentEntries.length?<div className="fuel-plan-empty"><CalendarDays size={30} aria-hidden="true"/><h2>Choose a day for your meals</h2><p>Pick a day or make a new plan.</p><button type="button" onClick={()=>onBuild(p,7)}>Make a 7-day plan <ArrowRight size={17}/></button></div>:[day].map(date=><section key={date} className="fuel-plan-day" aria-label={longDate(date)}><h2>{longDate(date)}</h2><p className="fuel-meals-remaining" aria-live="polite">{currentEntries.filter(entry=>!isMealFinished(entry)).length} meals left · {currentEntries.filter(isMealFinished).length} completed</p><div className="fuel-plan-grid">{plan.filter(e=>e.day===date&&e.slot!=='snack2').map(entry=><MealCard key={entry.day+entry.slot} entry={entry} additional={entry.slot==='snack'?currentEntries.find(e=>e.slot==='snack2'):undefined} profile={p} onSwap={onSwap} onCustom={onCustom} onGrocery={onGrocery} onUndoMeal={onUndoMeal} loggedMealName={loggedMealName} onRepeatMeal={onRepeatMeal} onCancelRepeat={onCancelRepeat} isRepeating={isRepeating} onFinishMeal={onFinishMeal} isMealFinished={isMealFinished}/>)}</div></section>)}
   <div className="fuel-plan-safety"><Info size={20} aria-hidden="true"/><div><strong>Check for food you cannot eat.</strong><p>{simpleEnglish(ageGuidance(p))}</p><FuelPopup label={<>My choices and food tips</>}><p>{p.diet==='vegan'?'Only plant foods':p.diet==='vegetarian'?'Veg food':p.diet==='eggetarian'?'Veg food + eggs':p.diet==='nonvegetarian'?'Non-veg food':'All food types'} · {p.region==='any'?'Food from across India':p.region+' Indian food'} · {p.cookingMinutes} min to cook · {p.frequency} meal times</p><p>Pictures show what meals may look like. Read the recipe and food packs. Keep food away from anything you cannot eat.</p></FuelPopup></div></div>
  </>}
 </section>;
}

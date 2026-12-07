'use client';
import {foodName} from '@/lib/simple-english';
import {useEffect,useId,useRef,useState} from 'react';
import {BookOpen,X} from 'lucide-react';
import {ingredients,type Meal} from '@/lib/fuel-catalogue';
import {recipeSteps} from '@/lib/fuel-recipe';
import {lockFuelScroll} from './fuel-popup';

export function FuelRecipeDialog({meal}:{meal:Meal}){
 const [open,setOpen]=useState(false),dialog=useRef<HTMLDialogElement>(null),titleId=useId();
 useEffect(()=>{
  if(!open)return;
  const element=dialog.current;if(!element)return;
  element.showModal();const unlock=lockFuelScroll();
  return()=>{element.close();unlock();};
 },[open]);
 return <>
  <button className="fuel-recipe-trigger" type="button" aria-haspopup="dialog" aria-expanded={open} onClick={()=>setOpen(true)}><BookOpen size={17} aria-hidden="true"/> See recipe</button>
  <dialog ref={dialog} className="fuel-recipe-dialog" aria-labelledby={titleId} aria-modal="true" onClose={()=>setOpen(false)} onClick={event=>{if(event.target===event.currentTarget)setOpen(false);}} onKeyDown={event=>{
   if(event.key!=='Tab')return;
   const targets=Array.from(event.currentTarget.querySelectorAll<HTMLElement>('button:not(:disabled),a[href],input:not(:disabled),select:not(:disabled),textarea:not(:disabled),[tabindex="0"]')).filter(element=>element.getClientRects().length>0);
   const first=targets[0],last=targets.at(-1),active=document.activeElement;
   if(first&&(targets.length===1||event.shiftKey&&(active===first||active===event.currentTarget)||!event.shiftKey&&active===last)){event.preventDefault();(event.shiftKey?last:first)?.focus();}
  }}>
   <header className="fuel-recipe-dialog-header"><div><h2 id={titleId}>{foodName(meal.name)}</h2><p>{meal.minutes} min cooking time</p></div><button type="button" aria-label="Close recipe" onClick={()=>setOpen(false)}><X size={22} aria-hidden="true"/></button></header>
   <div className="fuel-recipe-dialog-body fuel-recipe"><h4>What you need</h4><ul className="fuel-recipe-ingredients">{meal.ingredients.map(i=><li key={i.id}><span>{foodName(ingredients[i.id].name)}</span><strong>{i.quantity} {ingredients[i.id].unit}</strong></li>)}</ul><p className="fuel-recipe-note">Amounts for one person. Take more if you need it.</p><h4>How to make it</h4><ol className="fuel-recipe-steps">{recipeSteps(meal).map((step,index)=><li key={index}><span>{step}</span></li>)}</ol><strong className="fuel-recipe-ready">Ready to eat</strong></div>
  </dialog>
 </>;
}

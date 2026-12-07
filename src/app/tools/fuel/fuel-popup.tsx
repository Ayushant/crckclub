'use client';
import {useEffect,useId,useRef,useState,type HTMLAttributes,type ReactNode} from 'react';
import './fuel-popup.css';

let scrollLocks=0,previousOverflow='';
export function lockFuelScroll(){
 if(scrollLocks++===0){previousOverflow=document.body.style.overflow;document.body.style.overflow='hidden';}
 let released=false;return()=>{if(released)return;released=true;if(--scrollLocks===0)document.body.style.overflow=previousOverflow;};
}
type Props=Omit<HTMLAttributes<HTMLDivElement>,'children'|'title'>&{label:ReactNode;title?:ReactNode;buttonLabel?:string;closeOnSubmit?:boolean;children:ReactNode|((close:()=>void)=>ReactNode)};
export function FuelPopup({label,title,buttonLabel,closeOnSubmit=false,children,className='',...rest}:Props){
 const [open,setOpen]=useState(false),dialog=useRef<HTMLDialogElement>(null),trigger=useRef<HTMLButtonElement>(null),titleId=useId();
 useEffect(()=>{
  const element=dialog.current;if(!open||!element)return;
  element.showModal();const unlock=lockFuelScroll();
  return()=>{element.close();unlock();trigger.current?.focus({preventScroll:true});};
 },[open]);
 return <div {...rest} className={'fuel-popup-wrap '+className}>
  <button ref={trigger} className="fuel-popup-trigger" type="button" aria-label={buttonLabel} aria-haspopup="dialog" aria-expanded={open} onClick={()=>setOpen(true)}>{label}</button>
  <dialog ref={dialog} className="fuel-popup-dialog" aria-labelledby={titleId} aria-modal="true" onClose={event=>{if(event.target===event.currentTarget)setOpen(false);}} onCancel={event=>{if(event.target===event.currentTarget)setOpen(false);}} onSubmit={()=>{if(closeOnSubmit)setOpen(false);}} onClick={event=>{if(event.target===event.currentTarget)setOpen(false);}}>
   <header className="fuel-popup-header"><h2 id={titleId}>{title??label}</h2><button type="button" className="fuel-popup-close" aria-label="Close popup" onClick={()=>setOpen(false)}>×</button></header>
   <div className="fuel-popup-body">{typeof children==='function'?children(()=>setOpen(false)):children}</div>
  </dialog>
 </div>;
}
export function FuelChoice({label,value,options,onChange,trigger,className=''}:{label:string;value:string;options:[string,string][];onChange:(value:string)=>void;trigger?:ReactNode;className?:string}){
 return <FuelPopup className={'fuel-choice-popup '+className} title={label} buttonLabel={label} label={trigger??<>{options.find(([key])=>key===value)?.[1]??'Choose'} <span aria-hidden="true">→</span></>}>
  {close=><div className="fuel-popup-options" role="group" aria-label={label}>{options.map(([key,text])=><button type="button" key={key} aria-pressed={key===value} onClick={()=>{onChange(key);close();}}>{text}{key===value&&<span aria-hidden="true"> ✓</span>}</button>)}</div>}
 </FuelPopup>;
}

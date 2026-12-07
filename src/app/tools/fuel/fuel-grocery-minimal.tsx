'use client';
import {foodName} from '@/lib/simple-english';
import {useRef,useState,type FormEvent} from 'react';
import {Check,ChevronLeft,ChevronRight,Copy,Plus,RefreshCw,ShoppingBasket,Trash2} from 'lucide-react';
import type {FuelState} from '@/lib/fuel-engine';
import './fuel-grocery-minimal.css';

type Item=FuelState['groceries'][number];
type Props={items:Item[];planDays:number;canRefresh:boolean;manual:string;setManual:(value:string)=>void;onAdd:(event:FormEvent<HTMLFormElement>)=>void;onEdit:(id:string,patch:Partial<Item>)=>void;onRemove:(id:string)=>void;onRefresh:()=>void;onCopy:()=>void;copyText:string};
const art='/images/fuel-grocery-minimal/';
const PAGE_SIZE=5;
function itemArtwork(name:string){const n=name.trim().toLowerCase();if(/^apples?$/.test(n))return 'apple';if(/^bananas?$/.test(n))return 'banana';if(/^oranges?$/.test(n))return 'orange';if(/^papayas?$/.test(n))return 'papaya';if(/^(?:certified )?(?:gluten[- ]free )?(?:rolled )?oats$/.test(n))return 'oats';return null;}
export function groceryPage(items:Item[],requested:number){const pages=Math.max(1,Math.ceil(items.length/PAGE_SIZE));const index=Math.max(0,Math.min(requested,pages-1));return {pages,index,visible:items.slice(index*PAGE_SIZE,(index+1)*PAGE_SIZE)};}
function Row({item,onEdit,onRemove}:{item:Item;onEdit:Props['onEdit'];onRemove:Props['onRemove']}){
 const editor=useRef<HTMLDetailsElement>(null),image=itemArtwork(item.name);
 function save(e:FormEvent<HTMLFormElement>){e.preventDefault();const data=new FormData(e.currentTarget),name=String(data.get('name')??'').trim(),quantity=Number(data.get('quantity')),unit=data.get('unit');if(!name||!Number.isFinite(quantity)||quantity<0||quantity>100000||!(unit==='g'||unit==='ml'||unit==='count'))return;onEdit(item.id,{name,quantity,unit});if(editor.current)editor.current.open=false;}
 return <li className={'fgm-row'+(item.checked?' fgm-checked':'')}>
  <label className="fgm-pick"><input type="checkbox" aria-label={`Bought ${item.name}`} checked={item.checked} onChange={e=>onEdit(item.id,{checked:e.target.checked})}/><span className="fgm-tick" aria-hidden="true"><Check size={18}/></span><span className="fgm-item-art" aria-hidden="true">{image?<img src={art+image+'.webp'} alt=""/>:<ShoppingBasket size={23}/>}</span><span className="fgm-name">{item.manual?item.name:foodName(item.name)}</span></label>
  <details className="fgm-editor" ref={editor}><summary aria-label={`Edit ${item.name}, ${item.quantity} ${item.unit}`}><span>{item.quantity} {item.unit==='count'?'pieces':item.unit}</span></summary><form key={JSON.stringify([item.name,item.quantity,item.unit])} className="fgm-edit-form" onSubmit={save}><label>Item name<input name="name" defaultValue={item.manual?item.name:foodName(item.name)} maxLength={100} required/></label><div className="fgm-edit-fields"><label>How much<input name="quantity" type="number" defaultValue={item.quantity} min="0" max="100000" step="0.01" required/></label><label>Measure<select name="unit" defaultValue={item.unit}><option value="g">g</option><option value="ml">ml</option><option value="count">pieces</option></select></label></div><div className="fgm-edit-actions"><button type="button" className="fgm-remove" aria-label={`Remove ${item.name}`} onClick={()=>{if(editor.current)editor.current.open=false;onRemove(item.id);}}><Trash2 size={16}/> Remove</button><button type="submit" className="fgm-primary">Save</button></div></form></details>
 </li>;
}
export function FuelGroceryVisual({items,canRefresh,manual,setManual,onAdd,onEdit,onRemove,onRefresh,onCopy,copyText}:Props){
 const [page,setPage]=useState(0);
 const {pages,index,visible}=groceryPage(items,page),total=items.length,picked=items.filter(i=>i.checked).length,ratio=total?picked/total:0;
 return <section className="fgm-screen" aria-label="Shopping list">
  <header className="fgm-hero"><div><h1>Shopping list</h1><p>Everything you need for your meal plan.</p></div><img className="fgm-hero-art" src={art+'hero.webp'} alt=""/></header>
  <div className="fgm-actions"><button type="button" className="fgm-primary" disabled={!canRefresh} onClick={()=>{onRefresh();setPage(0);}}><RefreshCw size={20}/> Update from my meals</button><button type="button" className="fgm-secondary" disabled={!total||picked===total} onClick={onCopy}><Copy size={20}/> Copy list</button></div>
  <div className="fgm-progress"><div className="fgm-ring"><svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="27" fill="none" stroke="#e4e9e4" strokeWidth="6"/><circle cx="32" cy="32" r="27" fill="none" stroke="#39b329" strokeWidth="6" pathLength="100" strokeDasharray={`${ratio*100} 100`} strokeLinecap="round" transform="rotate(-90 32 32)"/></svg><strong aria-live="polite">{picked}/{total}</strong></div><div className="fgm-progress-copy"><strong>{total>0&&picked===total?'All items bought!':'Items bought'}</strong><progress max={total||1} value={picked} aria-label="Items bought"/></div></div>
  <div className="fgm-list-card">{total?<ul className="fgm-list">{visible.map(item=><Row key={item.id} item={item} onEdit={onEdit} onRemove={onRemove}/>)}</ul>:<div className="fgm-empty"><ShoppingBasket size={32}/><strong>Your list is empty</strong><p>{canRefresh?'Update from your plan to get your groceries.':'Create a meal plan or add a custom item.'}</p></div>}
   {pages>1&&<nav className="fgm-pages" aria-label="Grocery list pages"><button type="button" disabled={index===0} aria-label="Previous items" onClick={()=>setPage(index-1)}><ChevronLeft size={19}/> <span>Back</span></button><span aria-live="polite">{index*PAGE_SIZE+1}–{Math.min(total,(index+1)*PAGE_SIZE)} of {total}</span><button type="button" disabled={index===pages-1} aria-label="Next items" onClick={()=>setPage(index+1)}><span>Next</span> <ChevronRight size={19}/></button></nav>}
   <details className="fgm-add"><summary><Plus size={21}/> Add Custom Item</summary><form className="fgm-add-form" onSubmit={e=>{if(!manual.trim()){e.preventDefault();return;}onAdd(e);setPage(Math.floor(total/PAGE_SIZE));}}><input aria-label="Add grocery item" placeholder="Item name" value={manual} maxLength={100} onChange={e=>setManual(e.target.value)} required/><button type="submit" className="fgm-primary">Add</button></form></details>
  </div>
  {copyText&&<details className="fgm-note"><summary>Copy list manually</summary><textarea aria-label="Unchecked groceries to copy" readOnly value={copyText} rows={4} onFocus={e=>e.target.select()}/></details>}
  <details className="fgm-note"><summary>About this list</summary><p>amounts combine list meals. Add ingredients for your own meals. Tap a amount to edit or remove an item. Copy list copies unchecked items only. Grocery edits do not change recipes. Check labels and cross-contact for allergens.</p></details><p className="fgm-draft">Draft meal ideas · Not professionally reviewed.</p>
 </section>;
}

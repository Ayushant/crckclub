'use client';
import {foodName} from '@/lib/simple-english';
import {useRef,type FormEvent} from 'react';
import {Check,CalendarDays,Copy,Info,Layers,Leaf,Milk,Package,Plus,RefreshCw,ShoppingBasket,X} from 'lucide-react';
import type {FuelState} from '@/lib/fuel-engine';
import './fuel-grocery-visual.css';

type Item=FuelState['groceries'][number];
type Props={items:Item[];planDays:number;canRefresh:boolean;manual:string;setManual:(value:string)=>void;onAdd:(event:FormEvent<HTMLFormElement>)=>void;onEdit:(id:string,patch:Partial<Item>)=>void;onRemove:(id:string)=>void;onRefresh:()=>void;onCopy:()=>void;copyText:string;};
const categories=[{key:'produce',label:"Fruit and vegetables",icon:Leaf},{key:'pantry',label:"Rice, flour and other staples",icon:Package},{key:'protein',label:"Dal, milk, eggs and other foods",icon:Milk},{key:'other',label:'Other items',icon:ShoppingBasket}] as const;
// Presentation only. Unknown ingredients stay in Other; these groups are not allergen classifications.
export function groceryGroup(name:string):typeof categories[number]['key']{
 const n=name.toLowerCase().trim().replace(/[^a-z0-9 ]/g,' ');
 if(/\b(dried|powder|flour|oil|seeds?|flakes?|juice|paste|canned|frozen|sauce|pickle)\b/.test(n))return 'pantry';
 if(/\b(apple|apples|banana|bananas|orange|oranges|papaya|mango|mangoes|guava|pear|pears|grapes|pomegranate|watermelon|melon|berries|strawberries|blueberries|pineapple|chikoo|sapota|lemon|lime|potato|potatoes|tomato|tomatoes|onion|onions|carrot|carrots|spinach|palak|methi|cabbage|cauliflower|broccoli|cucumber|cucumbers|capsicum|beetroot|pumpkin|gourd|brinjal|eggplant|bhindi|okra|radish|peas|coriander|mint|ginger|garlic|chilli|chilies|chillies|lettuce|zucchini|drumstick|amla|vegetables|fruit)\b/.test(n))return 'produce';
 if(/\b(milk|curd|yogurt|yoghurt|dahi|paneer|tofu|egg|eggs|chicken|fish|mutton|meat|cheese|buttermilk|dal|dals|lentils?|chana|rajma|moong|masoor|urad|chickpeas|beans|soybeans|soya|tempeh|pulses)\b/.test(n))return 'protein';
 if(/\b(oats|rice|atta|wheat|ragi|jowar|bajra|millet|millets|poha|semolina|suji|suj[i]|rava|bread|pasta|noodles|quinoa|salt|sugar|jaggery|ghee|butter|spice|spices|turmeric|cumin|jeera|mustard|pepper|cinnamon|cardamom|hing|almonds|cashew|cashews|nuts|peanuts|sesame|raisins|biscuits|besan|honey)\b/.test(n))return 'pantry';
 return 'other';
}
function GroceryRow({item,onEdit,onRemove}:{item:Item;onEdit:Props['onEdit'];onRemove:Props['onRemove']}){
 const editor=useRef<HTMLDetailsElement>(null);
 function save(e:FormEvent<HTMLFormElement>){e.preventDefault();const data=new FormData(e.currentTarget),name=String(data.get('name')??'').trim(),quantity=Number(data.get('quantity')),unit=data.get('unit');if(!name||!Number.isFinite(quantity)||quantity<0||quantity>100000||!(unit==='g'||unit==='ml'||unit==='count'))return;onEdit(item.id,{name,quantity,unit});if(editor.current)editor.current.open=false;}
 return <li className={'fg-row'+(item.checked?' fg-checked':'')}>
  <label className="fg-pick"><input type="checkbox" aria-label={`Bought ${item.name}`} checked={item.checked} onChange={e=>onEdit(item.id,{checked:e.target.checked})}/><span className="fg-tick" aria-hidden="true"><Check size={15}/></span><span className="fg-name">{item.manual?item.name:foodName(item.name)}</span></label>
  <details className="fg-editor" ref={editor}><summary aria-label={`Edit ${item.name} quantity or name`}><span className="fg-quantity">{item.quantity}</span><span className="fg-unit">{item.unit==='count'?'pcs':item.unit}</span></summary><form key={JSON.stringify([item.name,item.quantity,item.unit])} onSubmit={save} className="fg-edit-form"><label>Item name<input name="name" defaultValue={item.manual?item.name:foodName(item.name)} maxLength={100} required/></label><div className="fg-edit-fields"><label>How much<input name="quantity" type="number" defaultValue={item.quantity} min="0" max="100000" step="0.01" required/></label><label>Measure<select name="unit" defaultValue={item.unit}><option value="g">g</option><option value="ml">ml</option><option value="count">pcs</option></select></label></div><button type="submit" className="fg-primary">Save item</button></form></details>
  <button className="fg-remove" type="button" aria-label={`Remove ${item.name}`} onClick={()=>onRemove(item.id)}><X size={19} aria-hidden="true"/></button>
 </li>;
}
export function FuelGroceryVisual({items,planDays,canRefresh,manual,setManual,onAdd,onEdit,onRemove,onRefresh,onCopy,copyText}:Props){
 const list=useRef<HTMLDivElement>(null),groups=categories.map(group=>({...group,items:items.filter(item=>groceryGroup(item.name)===group.key)})).filter(group=>group.items.length);
 const total=items.length,picked=items.filter(item=>item.checked).length;
 function startShopping(){const first=list.current?.querySelector<HTMLInputElement>('input[type="checkbox"]:not(:checked)');if(first){first.focus({preventScroll:true});first.closest('li')?.scrollIntoView({block:'center',behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});}}
 return <section className="fg-screen" aria-label="Shopping list">
  <header className="fg-hero"><div className="fg-hero-copy"><h1>Shopping list</h1><p>Everything you need for this plan, grouped and ready to shop.</p><div className="fg-stats"><span><ShoppingBasket size={21}/><strong>{total} {total===1?'item':'items'}</strong></span><span><Layers size={21}/><strong>{groups.length} {groups.length===1?'group':'groups'}</strong></span><span><CalendarDays size={21}/><strong>{planDays?`${planDays} planned ${planDays===1?'day':'days'}`:'No plan yet'}</strong></span></div></div><img src="/images/fuel-grocery-visual/hero.webp" alt="" className="fg-hero-art" aria-hidden="true"/></header>
  <div className="fg-toolbar"><div className="fg-progress"><strong aria-live="polite">{picked} of {total} bought</strong><progress max={total||1} value={picked} aria-label="Grocery shopping progress"/></div><div className="fg-actions"><button type="button" className="fg-primary" onClick={startShopping} disabled={!total||picked===total}><ShoppingBasket size={20}/>{total>0&&picked===total?"All bought":'Start shopping'}</button><button type="button" className="fg-secondary" onClick={onCopy} disabled={!total||picked===total}><Copy size={19}/> Copy list</button><button type="button" className="fg-text-button" onClick={onRefresh} disabled={!canRefresh}><RefreshCw size={18}/> Update from my meal plan</button></div></div>
  <form className="fg-add" onSubmit={onAdd}><label htmlFor="fg-manual"><span><Plus size={22}/></span>Add an item</label><input id="fg-manual" aria-label="Add grocery item" placeholder="e.g. Spinach, oats" value={manual} maxLength={100} onChange={e=>setManual(e.target.value)} required/><button className="fg-primary" type="submit">Add</button></form>
  <div className="fg-groups" ref={list}>{groups.map(group=>{const Icon=group.icon;return <section className={'fg-group '+group.key} key={group.key}><header className="fg-group-head"><span className="fg-group-icon"><Icon size={25}/></span><div><h2>{group.label}</h2><p>{group.items.length} {group.items.length===1?'item':'items'}</p></div></header><ul className="fg-items">{group.items.map(item=><GroceryRow key={item.id} item={item} onEdit={onEdit} onRemove={onRemove}/>)}</ul></section>;})}{!total&&<div className="fg-empty"><ShoppingBasket size={32}/><h2>Your shopping list starts here</h2><p>{canRefresh?'Refresh from your plan to bring in ingredients.':"make a meal plan or add an item above."}</p></div>}</div>
  {copyText&&<label className="fg-copy-fallback">Grocery text to copy<textarea readOnly value={copyText} rows={5} onFocus={e=>e.target.select()}/></label>}
  <div className="fg-tip"><Info size={18}/><p>Shop top to bottom. Tick items as you add them to your basket.</p></div><details className="fg-notes"><summary>About your grocery list</summary><p>Combined amounts for list meals. Add ingredients for your own meals. Grocery edits do not change recipes. Copy list copies only unchecked items. Check ingredient labels and cross-contact for allergens.</p></details><p className="fg-draft-note">Draft meal ideas · Not professionally reviewed.</p>
 </section>;
}

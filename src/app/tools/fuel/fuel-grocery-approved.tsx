'use client';
import {FuelPopup} from './fuel-popup';
import {useRef,useState,type FormEvent} from 'react';
import {CalendarDays,Copy,Plus,RefreshCw,Share2,ShoppingBasket,Tag,Trash2} from 'lucide-react';
import type {FuelState} from '@/lib/fuel-engine';
import {weeklyStockProgress,type ShoppingNeed,type StockLevel} from '@/lib/fuel-stock';
import {foodName} from '@/lib/simple-english';
import './fuel-grocery-approved.css';

type Item=FuelState['groceries'][number];
type Props={needs:ShoppingNeed[];stockLevels?:StockLevel[];items:Item[];planDays:number;canRefresh:boolean;manual:string;setManual:(value:string)=>void;onAdd:(event:FormEvent<HTMLFormElement>)=>void;onEdit:(id:string,patch:Partial<Item>)=>void;onRemove:(id:string)=>void;onRefresh:()=>void;onCopy:()=>void;copyText:string};
type Category='vegetables'|'fruit'|'grain'|'dairy'|'other';
type Filter='all'|Category;
const art='/images/fuel-grocery-approved/';
const categories: {key:Filter;name:string;image:string}[]=[{key:'all',name:'All',image:'basket'},{key:'vegetables',name:'Vegetables',image:'vegetables'},{key:'fruit',name:'Fruits',image:'banana'},{key:'grain',name:'Grains & Dal',image:'dal'},{key:'dairy',name:'Dairy',image:'milk'},{key:'other',name:'Others',image:'other'}];
const normalize=(n:string)=>n.normalize('NFKC').toLowerCase().trim();
// Categories are shopping aids only. They never determine allergy safety.
export function groceryCategory(name:string):Category{
 const n=normalize(name);
 if(/\b(soy|soya|almond|oat|coconut|rice|cashew)\s+milk\b/.test(n))return 'other';
 if(/\b(milk|curd|dahi|yogurt|yoghurt|paneer|cheese|ghee|cream|buttermilk|lassi)\b/.test(n))return 'dairy';
 if(/\b(rice|poha|oats|wheat|atta|ragi|jowar|bajra|millet|suji|semolina|dal|dhal|dals|lentils?|moong|masoor|urad|toor|chana|rajma|chickpeas?|sattu|besan|bread|pasta|noodles|quinoa|dalia)\b/.test(n))return 'grain';
 if(/\b(powder|juice|dried|dry|oil|pickle|paste|sauce|jam|butter|starch|canned|flour)\b/.test(n))return 'other';
 if(/\b(apple|apples|banana|bananas|papaya|papayas|orange|oranges|mango|mangoes|guava|grapes?|pear|pineapple|watermelon|muskmelon|pomegranate|chikoo|sapota|lemon|lime|amla|berries|strawberr(?:y|ies)|kiwi|figs?|peach|plum|dates)\b/.test(n))return 'fruit';
 if(/\b(tomato(?:es)?|onion(?:s)?|potato(?:es)?|carrot(?:s)?|cucumber|spinach|palak|cabbage|cauliflower|broccoli|capsicum|bell pepper|brinjal|eggplant|okra|bhindi|gourd|lauki|pumpkin|beetroot|radish|methi|coriander|mint|ginger|garlic|chill?i(?:es)?|drumstick|green peas|green beans|sweet corn|beet|vegetables?)\b/.test(n))return 'vegetables';
 return 'other';
}
const pictures: [RegExp,string][]=[[/^apples?$/,'apple'],[/^bananas?$/,'banana'],[/^oranges?$/,'orange'],[/^papayas?$/,'papaya'],[/\boats\b/,'oats'],[/\btomato(?:es)?\b/,'tomato'],[/\bonions?\b/,'onion'],[/\bpotato(?:es)?\b/,'potato'],[/\bcarrots?\b/,'carrot'],[/\bcucumber\b/,'cucumber'],[/\b(capsicum|bell pepper)\b/,'pepper'],[/\bgarlic\b/,'garlic'],[/\b(mango|mangoes)\b/,'mango'],[/\bgrapes?\b/,'grapes'],[/\bwatermelon\b/,'watermelon'],[/\bpineapple\b/,'pineapple'],[/\b(lemon|lime)\b/,'lemon'],[/\b(coconut)\b/,'coconut'],[/\b(dal|dhal|moong|masoor|urad|toor|chana|lentils?)\b/,'dal'],[/\b(rice|poha)\b/,'grain'],[/\bbread\b/,'bread'],[/\b(egg|eggs)\b/,'egg'],[/\b(fish|prawn|prawns)\b/,'fish'],[/\b(chicken|meat|mutton)\b/,'meat'],[/\b(nuts|almonds?|cashews?|peanuts?)\b/,'nuts'],[/\b(oil|ghee)\b/,'oil'],[/\b(spices?|chilli|chili)\b/,'spice']];
export function groceryArtwork(name:string){
 const n=normalize(name),category=groceryCategory(name);
 if(category==='dairy')return 'milk';
 // Processed ingredients receive generic category art, not a misleading fresh-food picture.
 if(/\b(powder|juice|dried|dry|pickle|paste|sauce|jam|butter|starch|canned|flour)\b/.test(n))return category;
 return pictures.find(([pattern])=>pattern.test(n))?.[1]??category;
}
export function quantityLabel(item:Pick<Item,'quantity'|'unit'>){
 const {quantity,unit}=item,converted=(unit==='g'||unit==='ml')&&quantity>=1000;
 return `${new Intl.NumberFormat('en-IN',{maximumFractionDigits:converted?5:2,useGrouping:false}).format(converted?quantity/1000:quantity)} ${converted?(unit==='g'?'kg':'L'):unit==='count'?'pcs':unit}`;
}
export function shoppingText(items:Item[],days:number){return ['Atkind Play - Fuel shopping list',days>0?`For ${days} planned day${days===1?'':'s'}`:'',...categories.filter(c=>c.key!=='all').flatMap(c=>{const rows=items.filter(i=>groceryCategory(i.name)===c.key);return rows.length?[`${c.name}\n${rows.map(i=>`${i.checked?'[x]':'[ ]'} ${i.name}: ${quantityLabel(i)}`).join('\n')}`]:[];})].filter(Boolean).join('\n\n');}
function Row({item,onRemove,level}:{item:Item;onRemove:Props['onRemove'];level?:StockLevel}){
 return <li className={'fga-row fga-inventory-row'+(item.quantity===0?' is-empty':'')} data-stock-id={item.id} data-stock-quantity={item.quantity}>
  <div className="fga-pick"><img className="fga-item-art" src={art+groceryArtwork(item.name)+'.webp'} alt=""/><span className="fga-name">{item.manual?item.name:foodName(item.name)}<small className={'fga-stock-left '+(level?.status??'enough')}>{item.quantity===0?'Finished':level?.status==='low'?'Running low':'At home'}</small></span></div>
  <div className="fga-inventory-amount"><strong>{quantityLabel(item)} left</strong>{item.manual&&<button type="button" className="fga-remove" aria-label={'Remove '+item.name} onClick={()=>onRemove(item.id)}><Trash2 size={16}/></button>}</div>
 </li>;
}
export function FuelGroceryVisual({items,planDays,canRefresh,manual,setManual,onAdd,onRemove,onRefresh,onCopy,copyText,needs,stockLevels=[]}:Props){
 const [filter,setFilter]=useState<Filter>('all'),[status,setStatus]=useState(''),[manualCopy,setManualCopy]=useState(false);
 const listRef=useRef<HTMLUListElement>(null);
 const total=items.length,picked=items.filter(i=>i.quantity>0).length,percent=weeklyStockProgress(stockLevels);
 const visible=filter==='all'?items:items.filter(i=>groceryCategory(i.name)===filter);
 const text=shoppingText(needs.filter(item=>item.toBuy>0),planDays);
 function selectFilter(next:Filter){setFilter(next);if(listRef.current)listRef.current.scrollTop=0;}
 async function shareList(){setStatus('');setManualCopy(false);if(!total)return;
  if(typeof navigator.share==='function'){try{await navigator.share({title:'Fuel shopping list',text});setStatus('Shopping list shared.');return;}catch(e){if(e instanceof Error&&e.name==='AbortError')return;}}
  try{await navigator.clipboard.writeText(text);setStatus('Full list copied. Paste it into WhatsApp or a message to your shop.');}catch{setManualCopy(true);setStatus('Select and copy your full list below.');}
 }
 return <section className="fga-screen" aria-label="Grocery list">
  <header className="fga-hero"><div className="fga-intro"><div className="fga-headline"><h1>Grocery List</h1><p>Groceries left from your full meal plan{planDays>0?` (${planDays} ${planDays===1?'day':'days'})`:''}.</p></div><div className="fga-chips"><span><ShoppingBasket size={18}/> {total} {total===1?'Item':'Items'}</span><span><CalendarDays size={18}/> {planDays>0?`${planDays} ${planDays===1?'Day':'Days'} Plan`:'No plan yet'}</span><span title="Live market prices are not available"><Tag size={18}/> Market prices vary</span></div></div><img className="fga-hero-art" src={art+'hero.webp'} alt=""/></header>
  <div className="fga-actions"><button type="button" className="fga-primary" disabled={!canRefresh} onClick={()=>{onRefresh();selectFilter('all');setStatus('');setManualCopy(false);}}><RefreshCw size={20}/> Update from Plan</button><button type="button" className="fga-secondary" disabled={!needs.some(i=>i.toBuy>0)} onClick={()=>{setStatus('');setManualCopy(false);onCopy();}}><Copy size={20}/> Copy List</button><button type="button" className="fga-secondary" disabled={!total} onClick={()=>void shareList()}><Share2 size={20}/> Share / Take to Market</button></div>
  {status&&<p className="fga-status" role="status">{status}</p>}{manualCopy&&<textarea className="fga-copy" aria-label="Full shopping list to copy" readOnly rows={5} value={text} onFocus={e=>e.target.select()}/>}
  <div className="fga-progress-top">
  <svg viewBox="0 0 64 64" role="progressbar" aria-label="7-day grocery stock left" aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent}>
    <circle cx="32" cy="32" r="26" fill="none" stroke="#dfe8df" strokeWidth="6"/>
    <circle cx="32" cy="32" r="26" fill="none" stroke={percent===100?'#258647':percent<=50?'#c63535':'#e5b500'} strokeWidth="6" pathLength={100} strokeDasharray={percent + ' 100'} transform="rotate(-90 32 32)" strokeLinecap="round"/>
    <text x="32" y="33" textAnchor="middle" dominantBaseline="middle">{percent}%</text>
  </svg>
  <div><strong>Food left</strong><small aria-live="polite">{picked} of {total} products still at home</small></div>
</div>
  <div className="fga-filters" role="group" aria-label="Grocery categories">{categories.map(c=><button key={c.key} type="button" aria-pressed={filter===c.key} onClick={()=>selectFilter(c.key)}><img src={art+c.image+'.webp'} alt=""/>{c.name}{c.key==='all'?` (${total})`:''}</button>)}</div>
  <div className="fga-list-card">{visible.length?<ul ref={listRef} className="fga-list" tabIndex={visible.length>5?0:undefined} aria-label="7-day grocery stock. Scroll to see all products.">{visible.map(i=><Row key={i.id} item={i} onRemove={onRemove} level={stockLevels.find(level=>level.id===i.id)}/>)}</ul>:<div className="fga-empty"><ShoppingBasket size={32}/><strong>{total?'No items in this category':'Your grocery list is empty'}</strong><p>{total?'Choose All to see your shopping list.':canRefresh?'Update from Plan to add your groceries.':'Create a meal plan or add a custom item.'}</p></div>}{visible.length>5&&<p className="fga-more">Scroll list to see all {visible.length} items</p>}<FuelPopup className="fga-custom-add" closeOnSubmit label={<><Plus size={17}/> Add custom item</>}><form className="fga-add" onSubmit={e=>{if(!manual.trim()){e.preventDefault();return;}onAdd(e);selectFilter('all');}}><input aria-label="Add grocery item" placeholder="Item name" value={manual} maxLength={100} onChange={e=>setManual(e.target.value)} required/><button className="fga-primary" type="submit">Add</button></form></FuelPopup></div>
  
  <div className="fga-extras"><FuelPopup label={<>About this list</>}><p>This list shows actual food left, including finished products at zero. Done deducts only that meal’s ingredients. The purchase list above shows what upcoming meals still need. Confirm purchases there to add food. Copy List copies only items still to buy. You can remove your own added items. Add ingredients for your own meals. Check labels and cross-contact for allergens. Draft meal ideas are not professionally reviewed.</p></FuelPopup></div>
  {copyText&&<FuelPopup className="fga-copy-details" label={<>Copy unchecked items manually</>}><textarea aria-label="Unchecked grocery items to copy" className="fga-copy" rows={4} readOnly value={copyText} onFocus={e=>e.target.select()}/></FuelPopup>}
  <p className="fga-note">Draft meal ideas · Not professionally reviewed. Check labels for allergens.</p>
 </section>;
}

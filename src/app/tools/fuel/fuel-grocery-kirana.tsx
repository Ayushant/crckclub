'use client';
import {useRef,useState,type FormEvent} from 'react';
import {foodName} from '@/lib/simple-english';
import {Check,ChevronDown,Copy,Leaf,Package,Plus,RefreshCw,ShoppingBasket,Trash2} from 'lucide-react';
import type {FuelState} from '@/lib/fuel-engine';
import './fuel-grocery-kirana.css';

type Item=FuelState['groceries'][number];
type Props={items:Item[];planDays:number;canRefresh:boolean;manual:string;setManual:(value:string)=>void;onAdd:(event:FormEvent<HTMLFormElement>)=>void;onEdit:(id:string,patch:Partial<Item>)=>void;onRemove:(id:string)=>void;onRefresh:()=>void;onCopy:()=>void;copyText:string};
type GroupKey='produce'|'kirana'|'other';
const groups=[{key:'produce',title:'Sabzi & fruits',sub:'Vegetable and fruit shop',Icon:Leaf},{key:'kirana',title:'Kirana items',sub:'Rice, flour, dal and more',Icon:Package},{key:'other',title:'Other items',sub:'Other things to buy',Icon:ShoppingBasket}] as const;
// Classification is for shopping convenience only, not allergen or dietary advice.
export function groceryGroup(name:string):GroupKey{
 const n=name.normalize('NFKC').trim().toLowerCase();
 if(/\b(flour|atta|powder|dried|dry|frozen|canned|juice|oil|pickle|paste|sauce|jam|butter|starch|flakes)\b/.test(n))return 'kirana';
 if(/\b(apple|banana|papaya|orange|mango|guava|grapes?|pear|pineapple|watermelon|muskmelon|pomegranate|chikoo|sapota|lemon|lime|amla|berries|strawberr(?:y|ies)|tomato(?:es)?|onion(?:s)?|potato(?:es)?|carrot(?:s)?|cucumber|spinach|palak|cabbage|cauliflower|broccoli|capsicum|brinjal|eggplant|okra|bhindi|gourd|lauki|pumpkin|beetroot|radish|methi|coriander|mint|ginger|garlic|chill?i(?:es)?|drumstick|green peas|green beans|sweet corn|fresh coconut)\b/.test(n))return 'produce';
 if(/\b(rice|poha|oats|wheat|ragi|jowar|bajra|millet|suji|semolina|dal|dhal|dals|lentils?|moong|masoor|urad|toor|chana|rajma|chickpeas?|beans|sattu|besan|sugar|jaggery|salt|spices?|turmeric|cumin|jeera|mustard|pepper|cardamom|cinnamon|nuts|almonds?|cashews?|peanuts?|raisins?|sesame|seeds?|tea|coffee|milk|curd|yogurt|paneer|tofu|ghee|bread|pasta|noodles)\b/.test(n))return 'kirana';
 return 'other';
}
export function quantityLabel(item:Pick<Item,'quantity'|'unit'>){
 const {quantity,unit}=item;const converted=(unit==='g'||unit==='ml')&&quantity>=1000;
 // Preserve the catalogue quantity rather than rounding up the amount to buy.
 const num=new Intl.NumberFormat('en-IN',{maximumFractionDigits:converted?5:2,useGrouping:false}).format(converted?quantity/1000:quantity);
 return `${num} ${converted?(unit==='g'?'kg':'L'):unit==='count'?'pieces':unit}`;
}
export function groupedGroceries(items:Item[]){return groups.map(group=>({...group,items:items.filter(item=>groceryGroup(item.name)===group.key)})).filter(group=>group.items.length>0);}
export function shoppingText(items:Item[],planDays:number){return ['Atkind Play - Fuel shopping list',planDays>0?`For ${planDays} planned day${planDays===1?'':'s'}`:'',...groupedGroceries(items).map(group=>`${group.title}\n${group.items.map(item=>`- ${item.manual?item.name:foodName(item.name)}: ${quantityLabel(item)}`).join('\n')}`)].filter(Boolean).join('\n\n');}
function Row({item,onEdit,onRemove}:{item:Item;onEdit:Props['onEdit'];onRemove:Props['onRemove']}){
 const editor=useRef<HTMLDetailsElement>(null);
 function save(e:FormEvent<HTMLFormElement>){e.preventDefault();const data=new FormData(e.currentTarget),name=String(data.get('name')??'').trim(),quantity=Number(data.get('quantity')),unit=data.get('unit');if(!name||!Number.isFinite(quantity)||quantity<0||quantity>100000||!(unit==='g'||unit==='ml'||unit==='count'))return;onEdit(item.id,{name,quantity,unit});if(editor.current)editor.current.open=false;}
 return <li className={'fgk-row'+(item.checked?' fgk-bought':'')}>
  <label className="fgk-item"><input type="checkbox" aria-label={`Bought ${item.name}`} checked={item.checked} onChange={e=>onEdit(item.id,{checked:e.target.checked})}/><span className="fgk-tick" aria-hidden="true"><Check size={15}/></span><span className="fgk-name">{item.manual?item.name:foodName(item.name)}</span></label>
  <details ref={editor} className="fgk-editor"><summary aria-label={`Edit ${item.name}, ${quantityLabel(item)}`}>{quantityLabel(item)}</summary><form className="fgk-edit" key={JSON.stringify([item.name,item.quantity,item.unit])} onSubmit={save}><label>Item name<input name="name" defaultValue={item.name} maxLength={100} required/></label><div className="fgk-fields"><label>How much<input name="quantity" type="number" defaultValue={item.quantity} min="0" max="100000" step="0.01" required/></label><label>Measure<select name="unit" defaultValue={item.unit}><option value="g">g</option><option value="ml">ml</option><option value="count">pieces</option></select></label></div><div className="fgk-fields"><button className="fgk-remove" type="button" onClick={()=>{if(editor.current)editor.current.open=false;onRemove(item.id);}}><Trash2 size={16}/> Remove</button><button className="fgk-primary" type="submit">Save</button></div></form></details>
 </li>;
}
export function FuelGroceryVisual({items,planDays,canRefresh,manual,setManual,onAdd,onEdit,onRemove,onRefresh,onCopy,copyText}:Props){
 const [status,setStatus]=useState(''),[manualCopy,setManualCopy]=useState(false);const text=shoppingText(items,planDays),sections=groupedGroceries(items);
 async function shareList(){setStatus('');setManualCopy(false);if(!items.length)return;
  if(typeof navigator.share==='function'){try{await navigator.share({title:'Fuel shopping list',text});setStatus('Shopping list shared.');return;}catch(e){if(e instanceof Error&&e.name==='AbortError')return;}}
  try{await navigator.clipboard.writeText(text);setStatus('Copied. Paste into WhatsApp or a message to your shop.');}catch{setManualCopy(true);setStatus('Select and copy the list below.');}
 }
 return <section className="fgk-screen" aria-label="Grocery list">
  <header className="fgk-hero"><div><h1>What to buy</h1><p>{planDays>0?`Your shopping list for ${planDays} planned day${planDays===1?'':'s'}.`:'Your shopping list.'} Ready for the market.</p></div><img src="/images/fuel-grocery-kirana/hero.webp" alt="" className="fgk-art"/></header>
  <div className="fgk-share"><button className="fgk-primary" type="button" disabled={!items.length} onClick={()=>void shareList()}><Copy size={20}/> Copy &amp; share list</button><span>Send it to family or your local shop.</span></div>
  {status&&<p className="fgk-status" role="status">{status}</p>}{manualCopy&&<textarea className="fgk-copybox" aria-label="Shopping list to copy" readOnly value={text} rows={7} onFocus={e=>e.target.select()}/>}
  {items.length>0?<div className="fgk-groups">{sections.map((group,index)=><details key={group.key} className={'fgk-group fgk-'+group.key} open={items.length<=12||(index===0&&group.items.length<=8)}><summary><span className="fgk-category-icon"><group.Icon size={22}/></span><span className="fgk-group-title"><strong>{group.title}</strong><small>{group.items.length} item{group.items.length===1?'':'s'} · {group.sub}</small></span><ChevronDown className="fgk-chevron" size={20}/></summary><ul>{group.items.map(item=><Row key={item.id} item={item} onEdit={onEdit} onRemove={onRemove}/>)}</ul></details>)}</div>:<div className="fgk-empty"><ShoppingBasket size={32}/><strong>Your shopping list is empty</strong><p>{canRefresh?'Get the food items from your meal plan.':'Make a meal plan or add an item.'}</p>{canRefresh&&<button className="fgk-primary" type="button" onClick={onRefresh}>Get groceries from my plan</button>}</div>}
  <details className="fgk-options"><summary><Plus size={18}/> List options <ChevronDown size={17}/></summary><div className="fgk-options-content"><div className="fgk-option-actions"><button className="fgk-secondary" type="button" disabled={!canRefresh} onClick={()=>{onRefresh();setStatus('');setManualCopy(false);}}><RefreshCw size={16}/> Update from my meals</button><button className="fgk-secondary" type="button" disabled={!items.some(i=>!i.checked)} onClick={onCopy}>Copy items still to buy</button></div><form className="fgk-add" onSubmit={onAdd}><input aria-label="Add grocery item" placeholder="Add your own item" value={manual} onChange={e=>setManual(e.target.value)} maxLength={100} required/><button className="fgk-primary" type="submit">Add</button></form>{copyText&&<textarea aria-label="Remaining items to copy" rows={4} readOnly value={copyText} onFocus={e=>e.target.select()}/>}<p>Tick items you have bought. Tap an amount to change it. Add food items for your own meals. Changing this list does not change a recipe.</p></div></details>
  <p className="fgk-note">Sample meal ideas · Not yet checked by a food expert. Read food packs. Keep food away from anything you cannot eat.</p>
 </section>;
}

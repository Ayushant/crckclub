'use client';
import {FuelPopup} from './fuel-popup';
import {useState} from 'react';
import type {Grocery} from '@/lib/fuel-engine';
import type {StockAdjustment,StockLevel,ShoppingNeed} from '@/lib/fuel-stock';
import {weeklyStockProgress} from '@/lib/fuel-stock';
import {foodName} from '@/lib/simple-english';
import './fuel-stock.css';
import './fuel-stock-shopping.css';

type Props={items:Grocery[];levels:StockLevel[];needs:ShoppingNeed[];onPurchase:(id:string,quantity:number)=>void;onChange:(id:string,quantity:number,mode:StockAdjustment)=>void};
const name=(item:Grocery)=>item.manual?item.name:foodName(item.name);
const unit=(item:Grocery)=>item.unit==='count'?'pieces':item.unit;
function PurchaseRow({item,onPurchase}:{item:ShoppingNeed;onPurchase:Props['onPurchase']}){
 return <li className="afs-purchase" data-atkind-stock-item={name(item)} data-restock-id={item.id} data-restock-quantity={item.toBuy} data-available-quantity={item.available}>
   <div className="afs-item-copy"><strong>{name(item)}</strong><small>{item.available} {unit(item)} left · {item.toBuy} {unit(item)} to buy</small></div>
   <form className="afs-purchase-form" onSubmit={event=>{event.preventDefault();onPurchase(item.id,Number(new FormData(event.currentTarget).get('amount')));}}>
     <label className="afs-amount"><input aria-label={'Bought amount: '+name(item)} name="amount" type="number" min="0.01" max="100000" step="0.01" required defaultValue={item.toBuy}/><span>{unit(item)}</span></label>
     <button type="submit" aria-label={'Confirm purchased: '+name(item)}><span aria-hidden="true">&#10003;</span> Bought</button>
   </form>
 </li>;
}

function HomeStockRow({item,remaining,onChange}:{item:Grocery;remaining:number;onChange:Props['onChange']}){
 const [amount,setAmount]=useState('');
 return <li data-home-stock-id={item.id}><form className="afs-home-stock-form" onSubmit={event=>{event.preventDefault();const button=(event.nativeEvent as SubmitEvent).submitter as HTMLButtonElement|null;onChange(item.id,Number(amount),button?.value==='set'?'set':'add');setAmount('');}}>
  <label htmlFor={'home-stock-'+item.id}><strong>{name(item)}</strong><small aria-live="polite">{remaining} {unit(item)} left at home</small></label>
  <div className="afs-home-stock-actions"><label className="afs-home-amount"><input id={'home-stock-'+item.id} aria-label={'Home amount: '+name(item)} type="number" min="0" max="100000" step="0.01" value={amount} onChange={event=>setAmount(event.target.value)} placeholder="Amount" required/><span>{unit(item)}</span></label><button type="submit" name="action" value="add" aria-label={'Add home stock: '+name(item)} disabled={amount===''||Number(amount)<=0}>Add</button><button type="submit" name="action" value="set" aria-label={'Set home total: '+name(item)} disabled={amount===''}>Set total</button></div>
 </form></li>;
}

export function FuelStockBar({levels,needs,onShopping}:{levels:StockLevel[];needs:ShoppingNeed[];onShopping:()=>void}){
 if(!levels.length)return null;
 const percent=weeklyStockProgress(levels),needed=needs.filter(item=>item.toBuy>0).length;
 const tone=percent===100?'green':percent<=50?'red':'amber';
 return <section data-atkind-food-left-v3="true" className={'fuel-stock-bar '+tone} aria-label="Food stock">
  <div className="fuel-stock-top"><strong>Food left</strong><span>{percent}% of this plan’s groceries left</span></div>
  <div className="fuel-stock-line" role="progressbar" aria-label="7-day grocery stock left" aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent} aria-valuetext={`${percent}% of this plan's groceries left; ${needed} items to refill this plan’s groceries`}><span style={{width:`${percent}%`}}/></div>
  <div className="fuel-stock-bottom"><p>Confirm purchases to add food. Tap Done to use meal ingredients. Saved on this device.</p><button data-atkind-stock-check-v3="true" type="button" onClick={onShopping}>{needed?'Shopping needed':'Check food left'}</button></div>
 </section>;
}
export function FuelStockShopping({items,levels,needs,onPurchase,onChange}:Props){
 if(!items.length)return null;
 const byId=new Map(levels.map(level=>[level.id,level]));
 const buyNow=needs.filter(item=>item.toBuy>0&&item.available===0);
 const runningLow=needs.filter(item=>item.toBuy>0&&item.available>0);
 const rows=[...buyNow,...runningLow];
 return <section className="fuel-stock-shopping" data-atkind-stock-shopping-v1="true" data-atkind-stock-shopping-v2="true" aria-label="Food to buy soon">
   <h2 data-atkind-stock-title="true"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M2 3h2l3 12h12l3-9H5"/><circle cx="9" cy="20" r="1.5"/><circle cx="19" cy="20" r="1.5"/></svg><span>Shopping List</span></h2>
   <p>What to buy to refill your 7-day groceries</p>
   <div className="afs-counts">
     <div className="afs-count afs-now"><span className="afs-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M2 3h2l3 12h12l3-9H5"/><circle cx="9" cy="20" r="1.5"/><circle cx="19" cy="20" r="1.5"/></svg></span><div className="afs-count-copy"><span>Buy now</span><strong>{buyNow.length} {buyNow.length===1?'item':'items'}</strong></div></div>
     <div className="afs-count afs-soon"><span className="afs-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M5 19c-4-6 1-13 7-13 3 0 6-1 8-3 1 9-3 16-10 16-2 0-3-1-4-2M3 21l10-10"/></svg></span><div className="afs-count-copy"><span>Running low</span><strong>{runningLow.length} {runningLow.length===1?'item':'items'}</strong></div></div>
   </div>
   <div className="afs-layout">
     <section className="afs-buy" aria-label="Items to buy"><div className="afs-list-head"><h3>Items to buy</h3><span aria-live="polite">{rows.length} {rows.length===1?'item':'items'}</span></div>
       {rows.length?<><p className="afs-hint">Adjust the amount if needed, then tap Bought.</p><ul data-atkind-shortage-group="all">{rows.map(item=><PurchaseRow key={item.id+':'+item.toBuy} item={item} onPurchase={onPurchase}/>)}</ul></>:<div className="afs-empty"><strong>All 7-day grocery amounts are in stock</strong><p>The grocery list below shows the same saved amounts. Done moves only the used quantities back into this refill list.</p></div>}
     </section>
     <aside className="afs-side">
       <div className="afs-home"><span className="afs-icon" aria-hidden="true"><img src="/images/fuel-stock-shopping/basket.webp" alt="" width="44" height="44"/></span><div><strong>Food left at home</strong><p>Your current grocery stock</p></div></div>
       <FuelPopup className="fuel-stock-update" data-atkind-stock-editor="true" label={<><span aria-hidden="true">+</span> Add / update food at home</>}><p className="afs-home-help">Add increases the saved amount. Set total replaces it. Use 0 to mark an item finished.</p><ul className="afs-stock-list">{items.map(item=><HomeStockRow key={item.id} item={item} remaining={byId.get(item.id)?.remaining??0} onChange={onChange}/>)}</ul></FuelPopup>
       <p className="afs-note">Your list updates as you complete meals and confirm purchases. Add ingredients for your own meals separately.</p>
     </aside>
   </div>
 </section>;
}


import {z} from 'zod';
import {groceriesFor,type FuelState,type Grocery,type Entry} from './fuel-engine';
import {mealById} from './fuel-catalogue';

export const stockStorageKey='atkind-fuel-stock-v1';
const amounts=z.record(z.string().max(100),z.number().min(0).max(1000000000));
const mealKey=z.string().regex(/^\d{4}-\d{2}-\d{2}:(breakfast|lunch|snack|snack2|dinner)$/);
const logSchema=z.object({key:mealKey,mealId:z.string(),name:z.string(),quantities:amounts,deducted:amounts,custom:z.boolean(),undone:z.boolean().default(false),attemptId:z.string().optional()});
const stockSchema=z.object({items:amounts,completedDays:z.array(z.iso.date()),completedMeals:z.array(mealKey).default([]),history:z.array(logSchema).default([]),initialized:z.boolean().default(false),pendingRepeats:z.record(mealKey,z.string().min(1).max(100)).default({})});
export type StockState=z.infer<typeof stockSchema>;
export const emptyStock=():StockState=>({items:{},completedDays:[],completedMeals:[],history:[],initialized:false,pendingRepeats:{}});
export type StockLevel={id:string;remaining:number;target:number;percent:number;status:'enough'|'low'|'finished'};
export type StockChoice='enough'|'low'|'finished';
export type StockAdjustment='add'|'set';
export function readStock(raw:string|null):StockState{
 try{
  const value=raw?JSON.parse(raw):{},parsed=stockSchema.safeParse(value);if(parsed.success)return {...parsed.data,initialized:parsed.data.initialized||Object.keys(parsed.data.items).length>0};
  const legacy=z.record(z.string(),z.object({quantity:z.number().min(0).max(100000)})).safeParse(value);
  return legacy.success?{...emptyStock(),items:Object.fromEntries(Object.entries(legacy.data).map(([id,item])=>[id,item.quantity])),initialized:Object.keys(legacy.data).length>0}:emptyStock();
 }catch{return emptyStock();}
}
const round=(n:number)=>Math.round(Math.max(0,n)*100)/100;
/** Plan edits never refill stock. Use food only when a meal is marked finished. */
export function syncStock(state:FuelState,previous:StockState):StockState{
 const items={...previous.items};
 for(const item of state.groceries)if(!Object.hasOwn(items,item.id))items[item.id]=0;
 return {...previous,items,initialized:previous.initialized||state.groceries.length>0};
}
export function stockLevels(items:Grocery[],stock:StockState):StockLevel[]{
 return items.map(item=>{
  const amount=stock.items[item.id]??0;
  const percent=item.quantity>0?Math.min(100,amount/item.quantity*100):0;
  return {id:item.id,remaining:amount,target:item.quantity,percent,status:amount<=0?'finished':percent<=25?'low':'enough'};
 });
}
export function setStockChoice(state:FuelState,stock:StockState,id:string,choice:StockChoice):StockState{
 const next=syncStock(state,stock),item=state.groceries.find(item=>item.id===id);
 if(!item)return next;
 return {...next,items:{...next.items,[id]:choice==='finished'?0:choice==='low'?Math.max(0.01,round(item.quantity*0.2)):item.quantity}};
}
export const mealStockKey=(entry:Pick<Entry,'day'|'slot'>)=>`${entry.day}:${entry.slot}`;
export function mealIsFinished(stock:StockState,entry:Pick<Entry,'day'|'slot'>){return stock.completedDays.includes(entry.day)||stock.completedMeals.includes(mealStockKey(entry));}
export function completeMeal(state:FuelState,stock:StockState,entry:Entry,today:string,attemptId?:string):StockState{
 z.iso.date().parse(entry.day);z.iso.date().parse(today);
 const key=mealStockKey(entry),repeat=attemptId&&stock.pendingRepeats[key]===attemptId;
 if(mealIsFinished(stock,entry)&&!repeat)return stock;
 if(attemptId&&!repeat)return stock;
 const saved=state.plan.find(item=>item.day===entry.day&&item.slot===entry.slot);
 if(!state.profile||!saved||saved.mealId!==entry.mealId)throw Error('This meal changed. Open it again before marking it finished.');
 const next=syncStock(state,stock),items={...next.items};
 for(const used of groceriesFor([saved],state.profile))if(Object.hasOwn(items,used.id))items[used.id]=round(items[used.id]-used.quantity);
 const quantities=Object.fromEntries(groceriesFor([saved],state.profile).map(item=>[item.id,item.quantity]));
 const deducted=Object.fromEntries(Object.entries(quantities).map(([id,amount])=>[id,round(Math.min(next.items[id]??0,amount))]));
 const pendingRepeats={...next.pendingRepeats};delete pendingRepeats[key];
 return {...next,items,pendingRepeats,completedMeals:[...new Set([...stock.completedMeals,key])].sort(),history:[...next.history,{key,mealId:saved.mealId,name:saved.customName||mealById.get(saved.mealId)?.name||'Your own meal',quantities,deducted,custom:saved.mealId.startsWith('custom-'),undone:false,...(attemptId?{attemptId}:{})}]};
}
export function repeatMeal(stock:StockState,entry:Pick<Entry,'day'|'slot'>,attemptId:string,today:string):StockState{
 z.iso.date().parse(entry.day);z.iso.date().parse(today);z.string().min(1).max(100).parse(attemptId);
 const key=mealStockKey(entry);if(!mealIsFinished(stock,entry)||stock.pendingRepeats[key])return stock;
 return {...stock,pendingRepeats:{...stock.pendingRepeats,[key]:attemptId}};
}
export function cancelRepeat(stock:StockState,entry:Pick<Entry,'day'|'slot'>):StockState{
 const pendingRepeats={...stock.pendingRepeats};delete pendingRepeats[mealStockKey(entry)];return {...stock,pendingRepeats};
}
export function mealReceipt(stock:StockState,entry:Pick<Entry,'day'|'slot'>){return stock.history.findLast(log=>log.key===mealStockKey(entry)&&!log.undone);}
export function undoMeal(stock:StockState,entry:Pick<Entry,'day'|'slot'>):StockState{
 const log=mealReceipt(stock,entry);if(!log){if(!mealIsFinished(stock,entry))return stock;throw Error('This older log has no ingredient record. Update food left by hand.');}
 const items={...stock.items};for(const [id,quantity] of Object.entries(log.deducted))items[id]=round((items[id]??0)+quantity);
 const history=stock.history.map(item=>item===log?{...item,undone:true}:item),hasEarlier=history.some(item=>item.key===log.key&&!item.undone);
 return {...cancelRepeat(stock,entry),items,completedMeals:hasEarlier?stock.completedMeals:stock.completedMeals.filter(key=>key!==log.key),history};
}
export type ShoppingNeed=Grocery&{available:number;required:number;toBuy:number};
/** Always retain every planned product, including zero stock, for the visible inventory. */
export function inventoryFor(state:FuelState,stock:StockState):Grocery[]{
 return state.groceries.map(item=>({...item,quantity:stock.items[item.id]??0,checked:false}));
}
/** The refill list and the stock list use the same fixed 7-day product targets. */
export function restockNeeds(state:FuelState,stock:StockState):ShoppingNeed[]{
 return state.groceries.map(item=>{
  const available=stock.items[item.id]??0,toBuy=round(item.quantity-available);
  return {...item,quantity:toBuy,checked:toBuy===0,available,required:item.quantity,toBuy};
 });
}
/** Fixed plan quantities are the reference. Done reduces stock, not this reference. */
export function weeklyStockProgress(levels:StockLevel[]){
 const tracked=levels.filter(item=>item.target>0);
 // Average ingredient fractions; never add grams, millilitres and pieces together.
 const left=tracked.reduce((sum,item)=>sum+item.percent,0);
 return tracked.length?Math.floor(left/tracked.length*10+0.000001)/10:0;
}
/** All unfinished planned meals need ingredients, regardless of date. Custom meals add nothing. */
export function shoppingNeeds(state:FuelState,stock:StockState,today:string):ShoppingNeed[]{
 z.iso.date().parse(today);
 const entries=state.plan.filter(entry=>!mealIsFinished(stock,entry)||stock.pendingRepeats[mealStockKey(entry)]);
 const required=state.profile?groceriesFor(entries,state.profile):[];
 return [...required,...state.groceries.filter(item=>item.manual)].map(item=>{
  const available=stock.items[item.id]??0,toBuy=round(item.quantity-available);
  return {...item,quantity:toBuy,checked:toBuy===0,available,required:item.quantity,toBuy};
 });
}
export function confirmPurchase(stock:StockState,id:string,quantity:number):StockState{
 if(!id||!Number.isFinite(quantity)||quantity<=0||quantity>100000)throw Error('Enter the amount you bought.');
 const amount=round((stock.items[id]??0)+quantity);
 if(amount>1000000000)throw Error('Check the amount you bought.');
 return {...stock,initialized:true,items:{...stock.items,[id]:amount}};
}
export function updateHomeStock(stock:StockState,id:string,quantity:number,mode:StockAdjustment):StockState{
 if(mode==='add')return confirmPurchase(stock,id,quantity);
 if(mode!=='set'||!id||!Number.isFinite(quantity)||quantity<0||quantity>100000)throw Error('Enter the amount you have at home.');
 return {...stock,initialized:true,items:{...stock.items,[id]:round(quantity)}};
}

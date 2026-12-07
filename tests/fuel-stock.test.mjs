import test from 'node:test';
import assert from 'node:assert/strict';
import ts from 'typescript';
import {createRequire} from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
const output=path.resolve(`.local/fuel-stock-tests-${process.pid}`);fs.mkdirSync(output,{recursive:true});
for(const name of ['fuel-catalogue','fuel-engine','fuel-stock']){
 const compiled=ts.transpileModule(fs.readFileSync(`src/lib/${name}.ts`,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText.replace(/require\("(\.\/fuel-[^"]+)"\)/g,'require("$1.cjs")');
 fs.writeFileSync(path.join(output,name+'.cjs'),compiled);
}
const require=createRequire(import.meta.url),e={...require(path.join(output,'fuel-engine.cjs')),...require(path.join(output,'fuel-stock.cjs'))},start='2026-12-01';
const daily=e.generatePlan(e.defaultProfile,start,1),plan=Array.from({length:7},(_,i)=>daily.map(entry=>({...entry,day:e.addDays(start,i)}))).flat();
const state={...e.emptyState(),profile:e.defaultProfile,plan,groceries:e.groceriesFor(plan,e.defaultProfile)};
test('generating groceries never creates stock; confirming purchases is the only automatic refill',()=>{
 const stock=e.syncStock(state,e.emptyStock());assert.ok(Object.values(stock.items).every(amount=>amount===0));assert.ok(e.stockLevels(state.groceries,stock).every(item=>item.remaining===0));
 const needs=e.shoppingNeeds(state,stock,start);for(const item of needs)assert.equal(item.toBuy,item.required);
 const item=needs[0],bought=e.confirmPurchase(stock,item.id,item.toBuy);assert.equal(bought.items[item.id],item.toBuy);assert.equal(e.shoppingNeeds(state,bought,start).find(i=>i.id===item.id).toBuy,0);
 const regenerated={...state,plan:e.generatePlan(state.profile,start,7,50)};regenerated.groceries=e.groceriesFor(regenerated.plan,regenerated.profile);
 const next=e.syncStock(regenerated,bought);assert.equal(next.items[item.id],bought.items[item.id]);for(const [id,amount]of Object.entries(next.items))if(!(id in bought.items))assert.equal(amount,0);
});
function stocked(s){let stock=e.syncStock(s,e.emptyStock());for(const item of s.groceries)if(item.quantity>0)stock=e.confirmPurchase(stock,item.id,item.quantity);return stock;}

test('one meal deducts its exact ingredients once, using age-scaled quantities',()=>{
 for(const ageGroup of ['2-4','5-12','18-64']){
  const profile={...e.defaultProfile,ageGroup},s={...state,profile,groceries:e.groceriesFor(plan,profile)},stock=stocked(s),entry=plan[0],used=new Map(e.groceriesFor([entry],profile).map(i=>[i.id,i.quantity])),next=e.completeMeal(s,stock,entry,start);
  for(const item of s.groceries)assert.equal(next.items[item.id],Math.round(Math.max(0,item.quantity-(used.get(item.id)??0))*100)/100);
  assert.ok(e.mealIsFinished(next,entry));assert.ok(!e.mealIsFinished(next,plan[1]));assert.equal(e.completeMeal(s,next,entry,start),next);assert.deepEqual(e.readStock(JSON.stringify(next)),next);
 }
});
test('confirmed stock changes only on completion and all plan dates can be logged',()=>{
 let stock=stocked(state);assert.ok(e.stockLevels(state.groceries,stock).every(i=>i.percent===100));assert.deepEqual(e.syncStock(state,stock),stock);
 const future=e.completeMeal(state,stock,plan.at(-1),start);assert.ok(e.mealIsFinished(future,plan.at(-1)));assert.equal(future.history.length,1);
 for(const entry of plan.slice(0,24))stock=e.completeMeal(state,stock,entry,e.addDays(start,6));
 assert.ok(e.stockLevels(state.groceries,stock).every(i=>i.status==='low'));
 for(const entry of plan.slice(24))stock=e.completeMeal(state,stock,entry,e.addDays(start,6));
 assert.ok(e.stockLevels(state.groceries,stock).every(i=>i.status==='finished'));
});
test('buying again restarts the stock cycle without repeating completed meals',()=>{
 const stock=stocked(state),id=state.groceries[0].id;
 let next=e.setStockChoice(state,stock,id,'low');assert.equal(e.stockLevels(state.groceries,next)[0].status,'low');
 next=e.setStockChoice(state,next,id,'finished');assert.equal(next.items[id],0);
 next=e.setStockChoice(state,next,id,'enough');assert.equal(next.items[id],state.groceries[0].quantity);
 next=e.completeMeal(state,next,plan[0],start);const after=e.setStockChoice(state,next,id,'enough');assert.equal(e.completeMeal(state,after,plan[0],start),after);
 assert.deepEqual(e.readStock('{broken'),e.emptyStock());
 const legacy=e.readStock(JSON.stringify({items:stock.items,completedDays:[start]}));assert.equal(e.completeMeal(state,legacy,plan[0],start),legacy);
 const changed={...state,plan:plan.slice(4)};assert.deepEqual(e.syncStock(changed,next).items,next.items);
});
test('Undo restores the original deduction after swaps and regeneration; history and old stock survive',()=>{
 const original=stocked(state),entry=plan[0],completed=e.completeMeal(state,original,entry,start),log=e.mealReceipt(completed,entry);
 const replacement=e.options(state.profile,entry.slot).find(item=>item.id!==entry.mealId),swapped=e.substitute(state,entry,replacement.id);
 const newer={...swapped,plan:e.generatePlan(state.profile,start,7,100)};newer.groceries=e.groceriesFor(newer.plan,newer.profile);
 const synced=e.syncStock(newer,completed);for(const [id,quantity]of Object.entries(completed.items))assert.equal(synced.items[id],quantity);
 for(const id of Object.keys(synced.items))if(!(id in completed.items))assert.equal(synced.items[id],0);
 assert.deepEqual(e.mealReceipt(synced,entry),log);assert.ok(e.mealIsFinished(synced,entry));
 const undone=e.undoMeal(synced,entry);for(const [id,quantity]of Object.entries(original.items))assert.equal(undone.items[id],quantity);
 assert.ok(!e.mealIsFinished(undone,entry));assert.equal(undone.history.length,1);assert.ok(undone.history[0].undone);assert.equal(e.undoMeal(undone,entry),undone);
 assert.deepEqual(e.readStock(JSON.stringify(undone)),undone);
});
test('remaining needs subtract available stock, exclude completed meals, and purchases add exact amounts',()=>{
 const entry=plan[0],original=stocked(state),completed=e.completeMeal(state,original,entry,start);
 assert.ok(e.shoppingNeeds(state,completed,start).every(item=>item.toBuy===0));
 const id=e.groceriesFor([entry],state.profile)[0].id,empty=e.setStockChoice(state,completed,id,'finished'),need=e.shoppingNeeds(state,empty,start).find(item=>item.id===id);
 assert.ok(need.toBuy>0);assert.equal(need.required,state.groceries.find(item=>item.id===id).quantity-e.groceriesFor([entry],state.profile).find(item=>item.id===id).quantity);
 const part=Math.round(need.toBuy*50)/100,bought=e.confirmPurchase(empty,id,part);assert.equal(bought.items[id],part);
 assert.equal(e.shoppingNeeds(state,bought,start).find(item=>item.id===id).toBuy,Math.round((need.toBuy-part)*100)/100);
 const filled=e.confirmPurchase(bought,id,need.toBuy-part);assert.equal(e.shoppingNeeds(state,filled,start).find(item=>item.id===id).toBuy,0);
 assert.throws(()=>e.confirmPurchase(filled,id,-1),/amount/);
 const tomorrow=e.addDays(start,1),expected=e.groceriesFor(plan,state.profile);
 for(const item of e.shoppingNeeds(state,original,tomorrow))assert.equal(item.required,expected.find(x=>x.id===item.id).quantity);
});
test('insufficient stock never goes negative and Undo restores only what was deducted',()=>{
 const entry=plan[0],id=e.groceriesFor([entry],state.profile)[0].id,original=e.setStockChoice(state,stocked(state),id,'finished');
 const completed=e.completeMeal(state,original,entry,start);assert.equal(completed.items[id],0);assert.equal(e.mealReceipt(completed,entry).deducted[id],0);
 const bought=e.confirmPurchase(completed,id,20),undone=e.undoMeal(bought,entry);assert.equal(undone.items[id],20);
});
test('custom meals log and undo without guessing ingredients or grocery quantities',()=>{
 const profile={...e.defaultProfile,otherAllergies:'mustard'},custom={...state,profile,plan:e.generatePlan(profile,start,1),groceries:[]},stock=e.emptyStock(),entry=custom.plan[0];
 const completed=e.completeMeal(custom,stock,entry,start);assert.deepEqual(completed.items,{});assert.deepEqual(completed.history[0].quantities,{});assert.deepEqual(completed.history[0].deducted,{});assert.ok(completed.history[0].custom);assert.deepEqual(e.shoppingNeeds(custom,completed,start),[]);assert.deepEqual(e.undoMeal(completed,entry).items,{});
});
test('Eat again opens a new attempt without using stock; Done deducts once and Undo restores only that serving',()=>{
 const entry=plan[0],initial=stocked(state),first=e.completeMeal(state,initial,entry,start),pending=e.repeatMeal(first,entry,'second-serving',start);
 assert.deepEqual(pending.items,first.items);assert.equal(pending.pendingRepeats[e.mealStockKey(entry)],'second-serving');assert.equal(e.repeatMeal(pending,entry,'duplicate-open',start),pending);
 assert.equal(e.completeMeal(state,pending,entry,start),pending,'a stale original Done cannot consume a repeat');
 const second=e.completeMeal(state,pending,entry,start,'second-serving');assert.equal(second.history.filter(log=>!log.undone).length,2);assert.deepEqual(second.pendingRepeats,{});
 for(const [id,quantity]of Object.entries(first.history[0].quantities))assert.equal(second.items[id],Math.round(Math.max(0,first.items[id]-quantity)*100)/100);
 assert.equal(e.completeMeal(state,second,entry,start,'second-serving'),second);assert.equal(e.completeMeal(state,second,entry,start),second);
 const undone=e.undoMeal(second,entry);assert.deepEqual(undone.items,first.items);assert.ok(e.mealIsFinished(undone,entry));assert.equal(undone.history.filter(log=>!log.undone).length,1);
 assert.deepEqual(e.readStock(JSON.stringify(second)),second);
});
test('Cancel Eat again leaves food and history unchanged; pending repeats count toward upcoming ingredients',()=>{
 const entry=plan[0],first=e.completeMeal(state,stocked(state),entry,start),pending=e.repeatMeal(first,entry,'repeat',start),cancelled=e.cancelRepeat(pending,entry);
 assert.deepEqual(cancelled.items,first.items);assert.deepEqual(cancelled.history,first.history);assert.deepEqual(cancelled.pendingRepeats,{});
 const normal=e.shoppingNeeds(state,first,start),repeating=e.shoppingNeeds(state,pending,start),used=e.groceriesFor([entry],state.profile);
 for(const item of used){const before=normal.find(i=>i.id===item.id)?.required??0;assert.equal(repeating.find(i=>i.id===item.id).required,Math.round((before+item.quantity)*100)/100);}
 const future=e.completeMeal(state,first,plan.at(-1),start);assert.equal(e.repeatMeal(future,plan.at(-1),'future-repeat',start).pendingRepeats[e.mealStockKey(plan.at(-1))],'future-repeat');
});
test('7-day stock line falls on Done even when remaining meals need no shopping; repeat, Undo and refill stay exact',()=>{
 const progress=stock=>e.weeklyStockProgress(e.stockLevels(state.groceries,stock));
 const full=stocked(state);assert.equal(progress(full),100);assert.equal(progress(e.syncStock(state,e.emptyStock())),0);
 const done=e.completeMeal(state,full,plan[0],start),first=progress(done);assert.ok(first<100&&first>0);assert.ok(e.shoppingNeeds(state,done,start).every(item=>item.toBuy===0));
 assert.equal(progress(e.completeMeal(state,done,plan[0],start)),first);
 const pending=e.repeatMeal(done,plan[0],'again',start);assert.equal(progress(pending),first);
 const twice=e.completeMeal(state,pending,plan[0],start,'again');assert.ok(progress(twice)<first);assert.equal(progress(e.undoMeal(twice,plan[0])),first);
 let refilled=done;for(const [id,amount]of Object.entries(done.history[0].deducted))if(amount>0)refilled=e.confirmPurchase(refilled,id,amount);assert.equal(progress(refilled),100);
 let empty=full;for(const entry of plan)empty=e.completeMeal(state,empty,entry,start);assert.equal(progress(empty),0);assert.equal(e.shoppingNeeds(state,empty,start).length,0);
 assert.equal(progress(e.readStock(JSON.stringify(done))),first);
});
test('7-day stock fractions use fixed ingredient amounts and keep different units separate',()=>{
 const items=[{...state.groceries[0],id:'rice',quantity:1000,unit:'g'},{...state.groceries[0],id:'oil',quantity:10,unit:'ml'},{...state.groceries[0],id:'egg',quantity:2,unit:'count'}],stock={...e.emptyStock(),items:{rice:500,oil:10,egg:0}};
 assert.equal(e.weeklyStockProgress(e.stockLevels(items,stock)),50);
 assert.equal(e.weeklyStockProgress(e.stockLevels([{...items[0],quantity:0}],stock)),0);
});
test('the full inventory retains zero products and both screens use exact saved quantities',()=>{
 const original=stocked(state),entry=plan[0],done=e.completeMeal(state,original,entry,start),used=new Map(e.groceriesFor([entry],state.profile).map(item=>[item.id,item.quantity]));
 const rows=e.inventoryFor(state,done);assert.equal(rows.length,state.groceries.length);
 for(const row of rows){assert.equal(row.quantity,done.items[row.id]);assert.equal(row.quantity,Math.round((original.items[row.id]-(used.get(row.id)??0))*100)/100);}
 let empty=original;for(const entry of plan)empty=e.completeMeal(state,empty,entry,start);
 assert.equal(e.shoppingNeeds(state,empty,start).length,0);assert.equal(e.inventoryFor(state,empty).length,state.groceries.length);assert.ok(e.inventoryFor(state,empty).every(item=>item.quantity===0));assert.equal(e.weeklyStockProgress(e.stockLevels(state.groceries,empty)),0);
});
test('weekly grocery quantities equal the sum of meal deductions for every solid-food age and diet',()=>{
 for(const ageGroup of e.ageGroups.filter(age=>age!=='under6m'))for(const diet of ['any','vegetarian','vegan','eggetarian','nonvegetarian']){
  const profile={...e.defaultProfile,ageGroup,diet},plan=e.generatePlan(profile,start,7),groceries=e.groceriesFor(plan,profile),s={...e.emptyState(),profile,plan,groceries},sum=new Map();
  for(const entry of plan)for(const item of e.groceriesFor([entry],profile))sum.set(item.id,(sum.get(item.id)??0)+item.quantity);
  for(const item of groceries)assert.equal(item.quantity,Math.round(sum.get(item.id)*100)/100,ageGroup+' '+diet+' '+item.id);
  let stock=stocked(s);for(const entry of plan)stock=e.completeMeal(s,stock,entry,start);
  assert.ok(e.inventoryFor(s,stock).every(item=>item.quantity===0),ageGroup+' '+diet);assert.equal(e.weeklyStockProgress(e.stockLevels(groceries,stock)),0);
 }
});
test('top refill list always agrees with the full inventory, including after all meals finish',()=>{
 let stock=stocked(state);assert.ok(e.restockNeeds(state,stock).every(item=>item.toBuy===0));
 stock=e.completeMeal(state,stock,plan[0],start);const used=stock.history.at(-1).deducted;
 for(const item of e.restockNeeds(state,stock)){assert.equal(item.available,e.inventoryFor(state,stock).find(row=>row.id===item.id).quantity);assert.equal(item.toBuy,used[item.id]??0);}
 for(const entry of plan)stock=e.completeMeal(state,stock,entry,start);
 const needs=e.restockNeeds(state,stock);assert.equal(needs.length,state.groceries.length);for(const item of needs){assert.equal(item.available,0);assert.equal(item.toBuy,state.groceries.find(row=>row.id===item.id).quantity);}
 const first=needs[0],refilled=e.confirmPurchase(stock,first.id,first.toBuy);for(const item of e.restockNeeds(state,refilled))assert.equal(item.toBuy,item.id===first.id?0:state.groceries.find(row=>row.id===item.id).quantity);
 assert.equal(e.inventoryFor(state,refilled).find(row=>row.id===first.id).quantity,first.toBuy);
});
test('opening Need again does not change the top refill list; another Done adds only the new serving',()=>{
 const first=e.completeMeal(state,stocked(state),plan[0],start),needs=e.restockNeeds(state,first),pending=e.repeatMeal(first,plan[0],'another',start);assert.deepEqual(e.restockNeeds(state,pending),needs);
 const second=e.completeMeal(state,pending,plan[0],start,'another'),deducted=second.history.at(-1).deducted;
 for(const row of e.restockNeeds(state,second))assert.equal(row.toBuy,Math.round(((needs.find(item=>item.id===row.id)?.toBuy??0)+(deducted[row.id]??0))*100)/100);
 assert.deepEqual(e.restockNeeds(state,e.undoMeal(second,plan[0])),needs);
});
test('home amounts immediately update inventory and refill needs without changing meals or history',()=>{
 const original=e.syncStock(state,e.emptyStock()),item=state.groceries.find(item=>item.id==='apple-g')??state.groceries[0],half=Math.round(item.quantity*50)/100;
 const partial=e.updateHomeStock(original,item.id,half,'add');assert.equal(partial.items[item.id],half);assert.equal(e.restockNeeds(state,partial).find(row=>row.id===item.id).toBuy,Math.round((item.quantity-half)*100)/100);
 const full=e.updateHomeStock(partial,item.id,item.quantity-half,'add');assert.equal(e.restockNeeds(state,full).find(row=>row.id===item.id).toBuy,0);assert.equal(e.inventoryFor(state,full).find(row=>row.id===item.id).quantity,item.quantity);
 const empty=e.updateHomeStock(full,item.id,0,'set');assert.equal(e.inventoryFor(state,empty).find(row=>row.id===item.id).quantity,0);assert.equal(e.restockNeeds(state,empty).find(row=>row.id===item.id).toBuy,item.quantity);
 assert.deepEqual(full.history,original.history);assert.deepEqual(full.completedMeals,original.completedMeals);assert.deepEqual(e.readStock(JSON.stringify(full)),full);
 for(const id of Object.keys(original.items))if(id!==item.id)assert.equal(full.items[id],original.items[id]);
 assert.throws(()=>e.updateHomeStock(original,item.id,-1,'add'),/amount/);assert.throws(()=>e.updateHomeStock(original,item.id,-1,'set'),/amount/);
});

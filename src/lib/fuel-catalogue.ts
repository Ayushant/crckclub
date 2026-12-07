/** Local draft recipes: household estimates, not professionally reviewed nutrition prescriptions. */
export const catalogueVersion='fuel-india-draft-2';
export type Slot='breakfast'|'lunch'|'snack'|'dinner';
export type Region='any'|'north'|'south'|'east'|'west'|'central'|'northeast';
export type Diet='any'|'vegetarian'|'vegan'|'eggetarian'|'nonvegetarian';
type Ingredient={name:string;unit:'g'|'ml'|'count';allergens:string[];group:'grain'|'protein'|'vegetable'|'fruit'|'fat'|'other'};
const item=(name:string,unit:Ingredient['unit'],group:Ingredient['group'],allergens:string[]=[]):Ingredient=>({name,unit,group,allergens});
export const ingredients:Record<string,Ingredient>={
 rice:item('Rice','g','grain'),atta:item('Whole wheat flour','g','grain',['wheat']),poha:item('Poha','g','grain'),rava:item('Semolina','g','grain',['wheat']),oats:item('Certified gluten-free oats','g','grain'),ragi:item('Ragi flour','g','grain'),bajra:item('Bajra flour','g','grain'),jowar:item('Jowar flour','g','grain'),bread:item('Whole wheat bread','g','grain',['wheat']),
 moong:item('Moong dal','g','protein',['pulses']),masoor:item('Masoor dal','g','protein',['pulses']),toor:item('Toor dal','g','protein',['pulses']),urad:item('Urad dal','g','protein',['pulses']),chana:item('Chickpeas (dry)','g','protein',['pulses']),rajma:item('Kidney beans (dry)','g','protein',['pulses']),besan:item('Gram flour','g','protein',['pulses']),sprouts:item('Moong for cooked sprouts','g','protein',['pulses']),sattu:item('Roasted gram flour','g','protein',['pulses']),
 milk:item('Pasteurised milk','ml','protein',['milk']),curd:item('Plain pasteurised curd','g','protein',['milk']),paneer:item('Paneer','g','protein',['milk']),tofu:item('Tofu','g','protein',['soy']),soy:item('Soy chunks (dry)','g','protein',['soy']),egg:item('Egg','count','protein',['egg']),chicken:item('Boneless chicken','g','protein'),fish:item('Fish fillet (check for bones)','g','protein',['fish']),
 carrot:item('Carrot','g','vegetable'),peas:item('Green peas','g','vegetable',['pulses']),beans:item('Green beans','g','vegetable'),spinach:item('Spinach','g','vegetable'),tomato:item('Tomato','g','vegetable'),onion:item('Onion','g','vegetable'),potato:item('Potato','g','vegetable'),pumpkin:item('Pumpkin','g','vegetable'),gourd:item('Bottle gourd','g','vegetable'),okra:item('Okra','g','vegetable'),cabbage:item('Cabbage','g','vegetable'),cauliflower:item('Cauliflower','g','vegetable'),cucumber:item('Cucumber','g','vegetable'),brinjal:item('Brinjal','g','vegetable'),
 banana:item('Banana','g','fruit'),apple:item('Apple','g','fruit'),papaya:item('Papaya','g','fruit'),guava:item('Guava','g','fruit'),orange:item('Orange','g','fruit'),lemon:item('Lemon','g','fruit'),
 oil:item('Cooking oil (check source/allergens)','ml','fat'),peanut:item('Peanuts','g','fat',['peanut']),sesame:item('Sesame seeds','g','fat',['sesame']),coconut:item('Fresh coconut','g','fat',['coconut']),ginger:item('Ginger','g','other'),cumin:item('Cumin','g','other'),turmeric:item('Turmeric','g','other'),leaves:item('Curry leaves','g','other'),makhana:item('Makhana','g','other'),
};
export type Meal={id:string;name:string;slots:Slot[];region:Region;diet:Exclude<Diet,'any'|'eggetarian'>|'eggetarian';minutes:number;budget:'low'|'moderate';ingredients:{id:string;quantity:number}[];allergens:string[];steps:string[];infant:boolean;focus:string[];status:'draft';components?:string[]};
type Row=[string,Region,number,string,boolean?];
const breakfast:Row[]=[
 ['Quick besan carrot chilla','any',15,'besan:60 carrot:60 tomato:40 oil:5'],
 ['Vegetable poha with curd','west',20,'poha:50 carrot:50 peas:30 curd:80 oil:5 cumin:1'],
 ['Vegetable poha with cooked moong','west',20,'poha:50 carrot:50 moong:30 oil:5 cumin:1'],
 ['Vegetable upma with curd','south',25,'rava:50 carrot:40 beans:40 curd:80 oil:5 leaves:1'],
 ['Oats vegetable upma','south',15,'oats:50 carrot:60 peas:30 oil:5 curd:60'],
 ['Soft idli with vegetable sambar','south',30,'rice:45 urad:20 toor:20 pumpkin:60 tomato:30 oil:5',true],
 ['Dosa with vegetable sambar','south',30,'rice:50 urad:20 toor:20 carrot:60 oil:5'],
 ['Moong chilla with tomato chutney','north',25,'moong:60 carrot:50 tomato:50 oil:5'],
 ['Besan vegetable chilla','north',20,'besan:60 onion:30 tomato:40 carrot:40 oil:5'],
 ['Ragi porridge with banana and curd','south',15,'ragi:40 banana:70 curd:100',true],
 ['Milk oats with soft apple','any',15,'oats:40 milk:150 apple:80',true],
 ['Savoury oats with tofu','any',15,'oats:45 tofu:70 carrot:60 oil:5'],
 ['Vegetable dalia style wheat porridge','north',30,'atta:50 moong:30 carrot:60 oil:5'],
 ['Soft vegetable paratha with curd','north',30,'atta:60 spinach:50 carrot:50 curd:80 oil:5'],
 ['Sattu stuffed roti with curd','east',30,'atta:50 sattu:30 tomato:60 curd:70 oil:5'],
 ['Steamed dhokla with curd','west',30,'besan:60 curd:80 carrot:60 oil:5'],
 ['Vegetable thalipeeth with curd','west',30,'jowar:35 besan:25 onion:30 spinach:50 curd:80 oil:5'],
 ['Pesarattu with vegetable chutney','south',30,'moong:60 rice:15 tomato:60 carrot:40 oil:5'],
 ['Egg bhurji with roti','north',20,'egg:2 atta:50 tomato:60 onion:30 oil:5'],
 ['Boiled egg and vegetable toast','any',15,'egg:2 bread:60 tomato:70 oil:3'],
 ['Tofu bhurji with roti','north',20,'tofu:100 atta:50 tomato:60 onion:30 oil:5'],
 ['Soft rice-moong porridge','any',30,'rice:35 moong:25 pumpkin:60 oil:3',true],
 ['Steamed vegetable rice cakes','northeast',30,'rice:50 moong:30 cabbage:60 carrot:40 oil:5'],
];
const main:Row[]=[
 ['Quick vegetable poha with curd','any',15,'poha:55 carrot:60 curd:100 oil:5'],
 ['Quick besan vegetable pancakes','any',15,'besan:65 carrot:70 tomato:60 oil:5'],
 ['Soft ragi vegetable porridge','any',15,'ragi:40 moong:20 pumpkin:80 oil:3',true],
 ['Dal rice with seasonal vegetables','any',30,'rice:60 moong:40 carrot:60 beans:60 oil:5',true],
 ['Rajma rice with cucumber','north',40,'rice:60 rajma:50 tomato:60 cucumber:80 oil:5'],
 ['Chole roti with vegetables','north',40,'atta:60 chana:50 tomato:60 cabbage:80 oil:5'],
 ['Palak dal with roti','north',30,'atta:60 toor:40 spinach:100 tomato:40 oil:5'],
 ['Vegetable moong khichdi','any',30,'rice:50 moong:40 carrot:60 pumpkin:60 oil:5',true],
 ['Bajra roti with mixed dal','west',35,'bajra:60 masoor:40 spinach:80 tomato:40 oil:5'],
 ['Jowar roti with brinjal and dal','west',35,'jowar:60 moong:35 brinjal:100 tomato:50 oil:5'],
 ['Sambar rice with beans','south',35,'rice:60 toor:40 pumpkin:70 beans:70 oil:5'],
 ['Vegetable curd rice with dal','south',25,'rice:55 curd:100 moong:25 carrot:70 oil:5'],
 ['Lemon rice with chana sundal','south',25,'rice:55 chana:45 carrot:60 lemon:15 oil:5'],
 ['Vegetable bisi bele rice','south',40,'rice:50 toor:40 carrot:60 beans:60 pumpkin:60 oil:5'],
 ['Rasam rice with cabbage dal','south',30,'rice:60 toor:35 cabbage:100 tomato:60 oil:5'],
 ['Bengali vegetable khichuri','east',35,'rice:50 moong:40 cauliflower:80 potato:50 oil:5'],
 ['Odia dalma with rice','east',35,'rice:60 toor:40 pumpkin:80 brinjal:60 oil:5'],
 ['Masoor dal rice with pumpkin','east',30,'rice:60 masoor:40 pumpkin:100 tomato:40 oil:5'],
 ['Assamese light dal rice with greens','northeast',30,'rice:60 moong:40 spinach:100 tomato:40 oil:5'],
 ['Vegetable rice with cooked bean stew','northeast',35,'rice:55 rajma:45 cabbage:80 carrot:60 oil:5'],
 ['Gujarati dal rice and vegetables','west',35,'rice:55 toor:40 gourd:100 tomato:50 oil:5'],
 ['Maharashtrian varan rice with vegetables','west',30,'rice:60 toor:40 okra:100 oil:5'],
 ['Roti with lauki chana dal','north',35,'atta:60 chana:40 gourd:100 tomato:40 oil:5'],
 ['Roti with mixed vegetable masoor','central',30,'atta:60 masoor:40 carrot:60 cauliflower:70 oil:5'],
 ['Vegetable tehri with curd','central',30,'rice:55 peas:50 carrot:70 curd:100 oil:5'],
 ['Soy vegetable pulao','north',30,'rice:55 soy:30 carrot:60 peas:40 oil:5'],
 ['Tofu vegetable rice bowl','any',20,'rice:55 tofu:100 beans:70 carrot:50 oil:5'],
 ['Paneer roti with spinach','north',25,'atta:60 paneer:80 spinach:100 tomato:40 oil:5'],
 ['Paneer vegetable rice','north',30,'rice:55 paneer:80 carrot:60 peas:40 oil:5'],
 ['Egg curry rice with greens','east',30,'rice:60 egg:2 spinach:90 tomato:60 oil:5'],
 ['Egg vegetable roti wrap','any',20,'atta:60 egg:2 cabbage:70 tomato:50 oil:5'],
 ['Egg vegetable pulao','south',30,'rice:55 egg:2 carrot:70 peas:40 oil:5'],
 ['Chicken vegetable rice','any',35,'rice:60 chicken:100 carrot:70 beans:60 oil:5'],
 ['Light chicken curry with roti','north',40,'atta:60 chicken:100 tomato:80 spinach:70 oil:5'],
 ['Chicken dal khichdi','central',35,'rice:50 moong:30 chicken:80 pumpkin:80 oil:5'],
 ['Fish curry rice and vegetables','east',35,'rice:60 fish:100 tomato:70 pumpkin:80 oil:5'],
 ['Steamed fish rice with greens','northeast',30,'rice:60 fish:100 spinach:100 ginger:5 oil:5'],
 ['South Indian fish rice bowl','south',35,'rice:60 fish:100 tomato:70 beans:80 coconut:10 oil:5'],
 ['Peanut vegetable rice with dal','west',25,'rice:55 peanut:15 moong:30 carrot:80 oil:5'],
 ['Sesame vegetable roti with dal','central',30,'atta:55 sesame:10 masoor:35 spinach:90 oil:5'],
 ['Quick masoor vegetable rice','any',20,'rice:50 masoor:40 carrot:80 oil:5',true],
 ['Quick moong vegetable roti','any',20,'atta:55 moong:35 spinach:80 oil:5'],
 ['Soft pumpkin moong rice','any',25,'rice:40 moong:30 pumpkin:100 oil:4',true],
];
const snacks:Row[]=[
 ['Banana with plain curd','any',5,'banana:100 curd:100',true],['Soft papaya with curd','any',5,'papaya:120 curd:80',true],
 ['Stewed apple with oats','any',15,'apple:120 oats:20',true],['Seasonal fruit bowl','any',5,'papaya:80 banana:60 orange:60'],
 ['Cooked chana chaat','north',15,'chana:40 tomato:50 cucumber:50 lemon:10'],['Cooked moong chaat','north',15,'moong:40 tomato:50 carrot:50 lemon:10'],
 ['Chana sundal','south',15,'chana:40 coconut:10 carrot:50 oil:3 leaves:1'],['Soft moong vegetable soup','any',15,'moong:35 pumpkin:70 carrot:40 oil:3',true],
 ['Plain curd with soft fruit','any',5,'curd:100 banana:80',true],['Egg and soft vegetable snack','any',15,'egg:1 carrot:60 potato:50'],
 ['Tofu vegetable snack','any',15,'tofu:70 carrot:60 oil:3'],['Roasted makhana with curd','north',10,'makhana:20 curd:100 oil:3'],
 ['Peanut poha snack','west',10,'poha:25 peanut:15 carrot:50 oil:3'],['Sattu bowl with soft banana','east',5,'sattu:30 banana:80'],
 ['Ragi banana porridge','south',15,'ragi:30 banana:70',true],['Soft vegetable idli snack','south',20,'rice:25 urad:15 carrot:50 oil:3',true],
 ['Guava with cooked chickpeas','any',10,'guava:100 chana:25'],['Sesame curd fruit bowl','any',5,'sesame:10 curd:100 papaya:80'],
];
function buildMeal(row:Row,slot:Slot,index:number):Meal{
 const [name,region,minutes,recipe,infant=false]=row;
 const parts=recipe.split(' ').map(part=>{const [id,q]=part.split(':');return {id,quantity:Number(q)};});
 const ids=parts.map(p=>p.id),diet=ids.some(id=>['chicken','fish'].includes(id))?'nonvegetarian':ids.includes('egg')?'eggetarian':ids.some(id=>['milk','curd','paneer'].includes(id))?'vegetarian':'vegan';
 const groups=[...new Set(ids.map(id=>ingredients[id].group))];
 return {id:`${slot}-${index+1}`,name,slots:[slot],region,diet,minutes,budget:ids.some(id=>['paneer','chicken','fish','tofu'].includes(id))?'moderate':'low',ingredients:parts,allergens:[...new Set(ids.flatMap(id=>ingredients[id].allergens))],infant,focus:groups,status:'draft',steps:[
 'Wash produce and hands. Measure ingredients; quantities are approximate for one base serving.',
 ids.some(id=>['chana','rajma'].includes(id))?'Soak dried beans in advance and cook thoroughly until soft; active preparation time excludes soaking.':ids.some(id=>['rice','moong','toor','masoor','urad'].includes(id))?'Cook grains and pulses thoroughly with enough safe water until soft.':ids.includes('atta')?'Knead flour with water and cook the roti or chilla on a hot pan.':'Cook the grain or pulse base until soft; wash fruit before serving.',
 ids.some(id=>['egg','chicken','fish'].includes(id))?'Cook eggs, chicken or fish fully; prevent raw-food cross-contamination and remove all fish bones.':'Cook vegetables until tender; use pasteurised dairy and cook tofu as appropriate.',
 infant?'Serve soft, mashed and without added salt, sugar or honey; adapt texture to feeding skills under caregiver supervision.':'Combine the prepared ingredients. Season mildly to taste; serve fruit fresh or softened and adjust portions to appetite.',
 ]};
}
// These legacy IDs remain stable: saved device/account plans must not change meaning.
const legacyMeals:Meal[]=[...breakfast.map((r,i)=>buildMeal(r,'breakfast',i)),...main.flatMap((r,i)=>[buildMeal(r,'lunch',i),buildMeal(r,'dinner',i)]),...snacks.map((r,i)=>buildMeal(r,'snack',i))];
export type RecipeComponent={id:string;name:string;recipe:string;minutes:number;region:Region;infant:boolean;step:string};
const component=(id:string,name:string,recipe:string,minutes:number,region:Region,infant:boolean,step:string):RecipeComponent=>({id,name,recipe,minutes,region,infant,step});
// Raw ingredient quantities, cooked/mashed where stated. Time estimates assume parallel cooking.
export const recipeComponents={
 grains:[
  component('rice','soft rice','rice:55',20,'south',true,'Rinse rice and simmer in safe water until soft.'),
  component('roti','whole wheat roti','atta:60',20,'north',false,'Knead flour with water, roll and cook roti thoroughly on both sides.'),
  component('poha','vegetable poha','poha:50 carrot:40 oil:3',15,'west',false,'Rinse poha; cook grated carrot in oil, add poha and steam until tender.'),
  component('oats','savoury oats','oats:45',10,'any',true,'Simmer oats with safe water until fully cooked and soft.'),
  component('ragi','soft ragi porridge','ragi:40',12,'south',true,'Mix ragi flour with water and cook while stirring until smooth and fully cooked.'),
  component('jowar','jowar roti','jowar:60',20,'west',false,'Mix jowar flour with warm water, shape and cook roti on both sides.'),
 ],
 proteins:[
  component('moong','soft moong dal','moong:40 turmeric:0.5',25,'any',true,'Rinse split moong and simmer until completely soft; mash as needed.'),
  component('masoor','masoor dal','masoor:40',25,'east',true,'Rinse masoor and simmer until completely soft.'),
  component('curd','plain curd','curd:100',0,'any',true,'Use plain pasteurised curd as a side, not added during cooking.'),
  component('tofu','soft cooked tofu','tofu:100 oil:3',10,'any',false,'Drain tofu, crumble and heat thoroughly in a pan.'),
  component('egg','fully cooked egg','egg:2',12,'any',false,'Boil eggs until both yolks and whites are firm; peel and chop.'),
  component('chicken','cooked chicken','chicken:100 oil:3 ginger:3',30,'north',false,'Cook boneless chicken fully, keeping raw chicken separate from ready-to-eat food.'),
 ],
 vegetables:[
  component('pumpkin','mashed pumpkin','pumpkin:100 oil:3',12,'any',true,'Steam pumpkin until tender, then mash; mix in measured oil.'),
  component('carrot','soft carrot','carrot:100 oil:3',12,'any',true,'Steam carrot until easily mashed; do not serve hard pieces to young children.'),
  component('greens','cooked greens','spinach:100 oil:3',10,'any',true,'Wash greens well, chop finely and cook until tender.'),
  component('cabbage','tender cabbage','cabbage:100 oil:3',12,'any',false,'Finely slice and cook cabbage until tender.'),
 ],
 sweetGrains:[
  component('sweet-oats','soft oat porridge','oats:45',10,'any',true,'Cook oats with safe water until soft; add fruit after cooking.'),
  component('sweet-ragi','ragi porridge','ragi:40',12,'south',true,'Cook ragi flour with safe water while stirring until smooth and fully cooked.'),
 ],
 fruits:[
  component('banana','mashed banana','banana:90',2,'any',true,'Peel and mash ripe banana; serve in an age-appropriate texture.'),
  component('papaya','soft papaya','papaya:100',3,'any',true,'Wash, peel, deseed and mash ripe papaya.'),
  component('apple','stewed apple','apple:100',12,'any',true,'Peel, remove the core and cook apple until soft, then mash.'),
 ],
};
function combine(parts:RecipeComponent[],slots:Slot[],prefix:string):Meal{
 const totals=new Map<string,number>();
 for(const part of parts)for(const token of part.recipe.split(' ')){const [id,q]=token.split(':');if(!ingredients[id]||Number(q)<=0)throw Error('Invalid recipe ingredient.');totals.set(id,(totals.get(id)??0)+Number(q));}
 const recipe=[...totals].map(([id,q])=>`${id}:${q}`).join(' '),name=parts.map(p=>p.name).join(' + ');
 const base=buildMeal([name,parts.find(p=>p.region!=='any')?.region??'any',Math.max(...parts.map(p=>p.minutes))+5,recipe,parts.every(p=>p.infant)],slots[0],0);
 return {...base,id:`combo-${prefix}-${parts.map(p=>p.id).join('-')}`,slots,components:parts.map(p=>p.id),steps:[
  'Wash hands and produce. Quantities are approximate raw ingredients for one base serving. Cook components in parallel when possible.',
  ...parts.map(p=>p.step),
  parts.every(p=>p.infant)?'Serve soft and mashed to the child’s feeding skills, without added salt, sugar or honey; a caregiver must check texture and previously introduced ingredients.':'Serve together; adjust texture and portions to age and appetite. These are cooking estimates, not intake limits.',
 ]};
}
// Compatible combinations create real alternative grain/protein/produce meals,
// rather than simply deleting an excluded ingredient from an existing dish.
const combinations:Meal[]=[];
for(const grain of recipeComponents.grains)for(const protein of recipeComponents.proteins)for(const vegetable of recipeComponents.vegetables)
 combinations.push(combine([grain,protein,vegetable],['breakfast','lunch','dinner'],'s'));
for(const grain of recipeComponents.sweetGrains)for(const fruit of recipeComponents.fruits){
 combinations.push(combine([grain,fruit],['breakfast','snack'],'f'));
 combinations.push(combine([grain,recipeComponents.proteins[2],fruit],['breakfast','snack'],'f'));
}
for(const protein of recipeComponents.proteins.slice(0,5))for(const vegetable of recipeComponents.vegetables)
 combinations.push(combine([protein,vegetable],['snack'],'p'));
// Ingredient-derived restrictions are used by the engine as well as the display metadata.
export function mealDiet(meal:Meal):Meal['diet']{
 const ids=meal.ingredients.map(p=>p.id);
 return ids.some(id=>['chicken','fish'].includes(id))?'nonvegetarian':ids.includes('egg')?'eggetarian':ids.some(id=>['milk','curd','paneer'].includes(id))?'vegetarian':'vegan';
}
export const meals:Meal[]=[...legacyMeals,...combinations];
export const mealById=new Map(meals.map(meal=>[meal.id,meal]));

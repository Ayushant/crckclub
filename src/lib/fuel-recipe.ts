import {recipeEnglish} from './simple-english';
import {recipeComponents,type Meal} from './fuel-catalogue';
const componentById=new Map(Object.values(recipeComponents).flat().map(part=>[part.id,part]));
const sentences=(text:string)=>text.split(/(?<=[.;])\s+/).map(part=>part.replace(/;$/u,'.').trim()).filter(Boolean);
/** Short cooking actions for the exact listed ingredients; no extra foods added. */
export function recipeSteps(meal:Meal):string[]{
 const has=(id:string)=>meal.ingredients.some(i=>i.id===id);
 let steps:string[]=['Wash your hands and prepare the listed ingredients.'];
 if(meal.components?.length){
  for(const id of meal.components){const component=componentById.get(id);if(component)steps.push(...sentences(component.step));}
 }else if(/idli|dosa/i.test(meal.name)){
  steps.push('Soak rice and urad dal until softened.','Grind with water to make a smooth batter.','Let the batter ferment until risen and airy.');
  steps.push(/idli/i.test(meal.name)?'Pour into greased idli moulds. Steam until set and cooked through.':'Spread thinly on a hot, lightly oiled pan. Cook until golden and cooked through.');
  if(has('toor'))steps.push('Cook the listed dal and vegetables until soft. Serve alongside.');
 }else if(/chilla|pancake|pesarattu/i.test(meal.name)){
  steps.push(has('besan')?'Mix gram flour with water into a pourable batter.':has('rice')?'Soak moong and rice until softened, then blend with water.':'Soak the moong until softened, then blend with water into batter.','Mix in finely chopped listed vegetables.','Heat a little of the measured oil in a pan.','Spread a ladle of batter into a thin pancake.','Cook both sides until firm and lightly golden.');
 }else if(/khichdi|khichuri|porridge/i.test(meal.name)&&has('rice')&&(has('moong')||has('masoor'))){
  steps.push('Rinse the rice and dal.','Add rice, dal, chopped vegetables and water to a pot.','Simmer until the rice, dal and vegetables are soft.','Stir well. Add a little water if too thick.');
 }else if(/porridge|milk oats/i.test(meal.name)&&(meal.focus.includes('fruit')||has('milk'))){
  steps.push(`Mix the ${has('ragi')?'ragi flour':'oats'} with ${has('milk')?'the listed milk':'water'} in a pan.`,'Cook gently, stirring, until smooth and soft.');
  if(has('apple'))steps.push('Peel, core and cook the apple until soft.');
  if(has('banana')||has('papaya'))steps.push('Peel and chop or mash the listed fruit.');
  steps.push('Cool slightly, then add the prepared fruit.');
  if(has('curd'))steps.push('Serve the plain curd alongside.');
 }else if(/poha/i.test(meal.name)){
  steps.push('Rinse the poha briefly, drain and let it soften.','Heat the measured oil and add the listed seasonings.','Add chopped vegetables. Cook until tender.','Fold in the poha. Cover and steam until hot and soft.');
  if(has('moong'))steps.push('Cook the moong until soft and serve alongside.');
  if(has('curd'))steps.push('Serve the plain curd alongside.');
 }else if(/upma/i.test(meal.name)){
  steps.push('Lightly dry-roast the oats or semolina, then set aside.','Heat the measured oil. Cook the chopped vegetables until tender.','Add water and bring to a simmer.','Stir in the roasted grain slowly. Cook until soft.');
  if(has('curd'))steps.push('Serve the plain curd alongside.');
 }else if(/roti|paratha|thalipeeth|wrap/i.test(meal.name)){
  if(has('chana')||has('rajma'))steps.push('Soak the beans in advance, then cook thoroughly until soft.');
  if(['moong','masoor','toor','urad'].some(has))steps.push('Rinse the listed dal. Cook with water until soft.');
  steps.push('Mix the listed flour with water into a soft dough.');
  if(/paratha|thalipeeth/i.test(meal.name))steps.push('Mix finely grated listed vegetables into the dough.');
  if(has('sattu'))steps.push('Moisten sattu with water. Enclose it inside the dough.');
  steps.push('Roll into flatbreads. Cook both sides on a hot pan.','Cook the remaining vegetables in the measured oil until tender.');
  if(has('paneer')||has('tofu'))steps.push('Add the paneer or tofu. Heat through.');
 }else if(meal.focus.includes('fruit')&&!meal.focus.includes('grain')&&!has('chana')&&!has('moong')){
  if(has('apple'))steps.push('Peel, core and soften the apple by cooking.');
  steps.push('Peel, deseed and chop or mash the listed fruit.');
  if(has('curd'))steps.push('Add plain pasteurised curd.');
  if(has('sattu'))steps.push('Mix the roasted gram flour with the soft fruit.');
 }else{
  // Existing recipe guidance stays intact, split into one short action per line.
  steps=meal.steps.flatMap(sentences).filter(step=>! /quantities are approximate|active preparation time excludes|cooking estimates|not intake limits/i.test(step));
 }
 if(['egg','chicken','fish'].some(has)&&!steps.some(step=>/egg|chicken|fish|yolk/i.test(step)&&/fully|firm|thoroughly|cooked through/i.test(step)))steps.push('Cook eggs, chicken or fish fully. Remove any fish bones.');
 if(meal.infant)steps.push('Mash to a suitable texture. Do not add salt, sugar or honey.');
 if(!/^serve\b/i.test(steps.at(-1)??''))steps.push('Serve with the listed sides, ready to eat.');
 return [...new Set(steps)].map(recipeEnglish);
}

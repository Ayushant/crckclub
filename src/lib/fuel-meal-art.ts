import type {Meal} from './fuel-catalogue';
/** Illustrative meal families, never ingredient or allergen evidence. */
export function mealArt(meal:Meal){
 const has=(id:string)=>meal.ingredients.some(i=>i.id===id);
 if(/poha|upma|idli|dosa|chilla|pancake|dhokla|pesarattu|thalipeeth/i.test(meal.name))return {file:'meal-savory',description:'Similar Indian savoury breakfast'};
 if((has('ragi')||has('oats'))&&meal.focus.includes('vegetable'))return {file:'meal-rice',description:'Similar savoury grain, dal and vegetable meal'};
 if(has('ragi')&&!has('rice'))return {file:'snack',description:'Similar ragi porridge'};
 if(has('oats')&&!has('rice'))return {file:'breakfast',description:'Similar oat porridge'};
 if(['atta','jowar','bajra','bread'].some(has))return {file:'meal-roti',description:'Similar roti and vegetable meal'};
 if(has('rice'))return {file:'meal-rice',description:'Similar rice, dal and vegetable meal'};
 if(['banana','apple','papaya','guava','orange'].some(has))return {file:'meal-fruit',description:'Similar fruit snack'};
 return {file:'meal-rice',description:'Similar cooked dal and vegetable meal'};
}

/** Display copy only. Never use these labels as saved values, IDs or API input. */
const phrases:Record<string,string>={
 'Assessment':'About you','Profile':'Me','Grocery':'Shopping list','Grocery list':'Shopping list','My Plan':'My plan','Nutrition':'Food','Entertainment':'Fun','Explore':'Find','Progress':'My progress',
 'Your food assessment':'Your food choices','Food profile':'My food choices','Your food preferences':'Your food choices','Food preference':'Food choice','Regional cuisine':'Food from your region','Daily meal frequency':'Meals each day','Cooking time per meal':'Time to cook one meal','Activity level':'How much you move','Main goal':'What do you want to work on?',
 'Balanced everyday meals':'Eat well each day','Everyday energy':'Feel active each day','Fuel sport and play':'Eat well for sport and play','Support growth':'Help me grow well','Eat well on a budget':'Eat well and spend less',
 'Vegetarian':'Veg food','Vegan':'Only plant foods','Eggetarian':'Veg food + eggs','Nonvegetarian':'Non-veg food','Lower cost staples':'Simple, low-cost food','Moderate / more variety':'A little more to spend','Moderate':'Medium',
 'Generate my weekly plan':'Make my 7-day plan','Regenerate week':'Make a new 7-day plan','Generate this day':'Make meals for this day','Generate a week':'Make a 7-day plan','Change preferences':'Change my choices','Save preferences and update plan':'Save my choices and make my plan',
 'View recipe':'See recipe','Close recipe':'Close recipe','You need':'What you need','Make it, step by step':'How to make it','Ready to serve':'Ready to eat','Approximate amounts for one base serving.':'Amounts for one person. Take more if you need it.','Your usual tolerated meal':'Food you usually eat','Use your usual tolerated meal':'Choose food you usually eat','Your own meal; ingredients and quantities are not assumed.':'This is your own meal. Add what you need to the shopping list.',
 'Allergies and ingredients to avoid':'Food you cannot eat','Other allergies':'Any other food you cannot eat?','Listed allergens stay excluded. Custom slots let you use a meal you already tolerate.':'We leave out food you cannot eat. You can add food you usually eat.',
 'Check ingredients for allergens.':'Check for food you cannot eat.','Check ingredient labels for allergens.':'Check the pack for food you cannot eat.','Not professionally reviewed':'Not yet checked by a food or fitness expert','Draft meal ideas':'Sample meal ideas','Local draft content':'Sample ideas for local testing','Rules-based':'Made using your choices','no paid AI':'No AI cost',
 'Personalized for you':'Made for you','Personalized draft plan saved on this device.':'Your meal plan is saved on this phone or computer.','Personal meal plans, groceries and water, saved on your device.':'Your meals, shopping list and water count stay on this phone or computer.','Personal meals, groceries and water, saved on your device.':'Your meals, shopping list and water count stay on this phone or computer.',
 'Save to account':'Save to my account','Load account data':'Use my saved account plan','Remove account copy':'Delete the plan saved in my account','Clear device data':'Clear Fuel on this phone or computer','Your plan is saved on this device.':'Your plan is saved on this phone or computer.','Saving to your account is optional.':'You can choose to save in your account.',
 'No meals for this view':'Choose a day for your meals','Choose a planned date or generate a new plan.':'Pick a day or make a new plan.','Selected / starting day':'Choose a day','Change plan':'Change my plan','Swap':'Change meal','Second snack':'Extra snack','Age group':'Age','65 years and above':'65 years or older',
 'Fresh produce':'Fruit and vegetables','Pantry':'Rice, flour and other staples','Protein & dairy':'Dal, milk, eggs and other foods','Quantity':'How much','Unit':'Measure','Quick add item':'Add an item','Refresh from plan':'Update from my meal plan','Copy unchecked items':'Copy items still to buy','All picked':'All bought','picked':'bought','Start shopping':'Start shopping',
 'Food safety references':'Food help links','Base serving estimate. Groceries adapt for age. Adjust to appetite, not a food limit. Soak beans in advance.':'Amounts are a guide. Take more if hungry. Soak dry beans before cooking.',
 'Sign in':'Log in','Sign out':'Log out','Continue with Email':'Use email','Continue with Google':'Use Google','Send sign-in link':'Send login link','Email address':'Email','Contact support':'Ask for help','Help & privacy':'Help and my data','Membership':'Join us','Sample activity':'Try an activity','Notifications':'Updates','Age declaration':'Age details','Recorded':'Saved','Not provided':'Not added',
 'Show technique':'Show the steps','Hide technique':'Hide the steps','Technique':'How to do it','Workout focus':'What you are working on','Elapsed time':'Time spent','Minimum activity time':'Time for this activity','Mark exercise done':'I finished this exercise','Resume workout':'Continue my workout','Resume':'Continue','Stop workout':'Stop my workout','FitCoach Home':'FitCoach Home','Report a safety concern and pause training':'Something feels wrong. Pause my workout.',
 'Privacy settings':'My data settings','Account data settings':'My saved data','Give consent':'Give permission','Withdraw consent and stop training':'Stop saving and stop training','Review consent request':'Check the permission request',
 'General fitness':'Keep fit','Build strength':'Get stronger','Improve stamina':'Play longer without getting tired','Cricket performance':'Play cricket better','Mobility & flexibility':'Move and stretch easily','Beginner':'Just starting','Intermediate':'I practise often','Advanced':'I have practised a lot','Resistance bands':'Stretch bands','What equipment is available?':'What do you have for exercise?','Activity setup':'Get ready','Before you begin':'Before you start','Workout complete!':'Workout done!','Training week':'This week’s exercise','Recovery day':'Rest day','Next recovery day':'Next rest day','Scheduled workouts':'Planned workouts',
 'Do you have pain, injury, a medical restriction, pregnancy-related limitations or another reason exercise might not be safe? You do not need to share a diagnosis.':'Do you have pain or an injury? Are you pregnant, or has a doctor told you to avoid exercise? You do not need to name an illness.',
 'I have experience with structured training':'I have followed a training plan before','We will include recovery and adjust frequency to your needs.':'We will add rest days and choose how often you exercise.','Meal frequency describes planning slots, not limits on eating.':'These are meal times, not limits on how much you eat.',
 'FitCoach works on your device for every age group without an account or assessment uploads. Account saving is optional and managed here.':'People of all ages can use FitCoach on this phone or computer. You do not need an account. Choose here if you want to save your answers in your account.',
 'Your fitness assessment, workout plans, completion history and difficulty feedback can be saved to this Atkind account. No diagnosis is requested. You can withdraw permission at any time.':'You can save your fitness answers, workout plans, finished workouts and how they felt in this account. We do not ask you to name an illness. You can stop saving at any time.',
 'I request account-based storage of fitness preferences, plans and workout history under Atkind’s privacy policy. For a child, verified guardian permission is needed before any fitness assessment is uploaded.':'I choose to save my fitness choices, plans and finished workouts in my account under Atkind’s privacy rules. A child’s answers stay on this phone or computer until a checked parent or legal guardian gives permission.',
 'Account saving is waiting for verified guardian permission. This does not prevent device-only fitness planning. No fitness assessment has been uploaded.':'We need permission from a checked parent or legal guardian before saving in the account. You can still make plans on this phone or computer. No fitness answers have been sent.',
 'A verified adult guardian must approve before a young person’s fitness assessment is saved to the account. Device-only activity planning remains available without account saving.':'A checked parent or legal guardian must give permission before a child’s fitness answers are saved in an account. The child can still use plans on this phone or computer.',
 'Your account, your pass, your activity.':'Your details, pass and activities.','Account details are temporarily unavailable.':'We cannot show your account details right now.','Try again shortly.':'Please try again soon.','Paid passes last 30 days. No automatic renewal.':'Paid passes last 30 days. We will not renew or charge you again on our own.',
 'Approximate amounts for one person.':'Amounts for one person.','Cooking estimates, not intake limits.':'These amounts are a guide. Eat more if you need it.',
 'Soft, mashed complementary meals alongside usual milk feeds, adapted by a caregiver to feeding skills and appetite.':'Give soft, mashed food with the child’s usual milk feeds. An adult should choose food the child can eat easily. Follow how hungry the child is.',
 'Balanced meals for growth and everyday play, with portions and textures adapted to age and appetite.':'Meals to help children grow and play. Choose amounts and soft or firm food to suit their age and how hungry they are.',
 'Regular balanced meals with comfortable textures and portions suited to appetite.':'Eat different kinds of food each day. Choose food that is easy to chew. Eat enough to feel full.',
 'Balanced everyday meals with portions suited to appetite and activity.':'Eat different kinds of food each day. How much you eat depends on how hungry and active you are.',
 'Milk feeds suited to your baby’s usual breastmilk or infant-formula feeding routine.':'Follow your baby’s usual breastmilk or baby formula feeds.',
};
const words:[RegExp,string][]=[
 [/\bfood preferences\b/gi,'food choices'],[/\bpreferences\b/gi,'choices'],[/\bpreference\b/gi,'choice'],[/\bassessment\b/gi,'questions'],[/\bregenerate\b/gi,'make a new plan'],[/\bgenerate\b/gi,'make'],[/\bhydration\b/gi,'water'],[/\bcatalogue\b/gi,'list'],[/\bdietary\b/gi,'food'],[/\bcohorts\b/gi,'groups'],[/\bcohort\b/gi,'group'],[/\bconsent\b/gi,'permission'],[/\bverification\b/gi,'check'],[/\bverified\b/gi,'checked'],[/\bverify\b/gi,'check'],[/\bdeclaration\b/gi,'details'],[/\bduration\b/gi,'time'],[/\btemporarily unavailable\b/gi,'not working right now'],[/\bunavailable\b/gi,'not available right now'],[/\bauthenticated\b/gi,'logged-in'],[/\bauthentication\b/gi,'login'],[/\bconfiguration\b/gi,'setup'],[/\bconfigure\b/gi,'set up'],[/\beligible\b/gi,'allowed'],[/\bwithdraw\b/gi,'take back'],[/\bsubmissions\b/gi,'things you send'],[/\bcompletion history\b/gi,'finished activities'],[/\bexpires\b/gi,'ends'],[/\bexpiry\b/gi,'end date'],[/\bserving\b/gi,'portion'],[/\balongside\b/gi,'on the side'],[/\brinse\b/gi,'wash'],[/\bsimmer\b/gi,'cook on low heat'],[/\btender\b/gi,'soft'],[/\bfold in\b/gi,'mix in'],[/\bseasonings\b/gi,'spices'],[/\bquantity\b/gi,'amount'],[/\bquantities\b/gi,'amounts'],[/\bapproximately\b/gi,'about'],[/\bapproximate\b/gi,'rough'],[/\bcredentials\b/gi,'login details'],[/\bdiagnosis\b/gi,'name of an illness'],[/\bdiagnoses\b/gi,'names of illnesses'],[/\bunsupervised\b/gi,'without an adult'],[/\bsupervision\b/gi,'adult help'],[/\bcaregiver\b/gi,'adult carer'],
];
export function simpleEnglish(text:string):string{
 const trimmed=text.trim();const exact=phrases[trimmed];if(exact)return text.replace(trimmed,exact);
 let result=text;for(const [pattern,replacement] of words)result=result.replace(pattern,replacement);
 if(/^[A-Z]/.test(trimmed))result=result.replace(/^(\s*)([a-z])/,(_,space,letter)=>space+letter.toUpperCase());
 return result;
}
const foods:Record<string,string>={
 'Whole wheat flour':'Atta (wheat flour)','Semolina':'Suji (rava)','Gram flour':'Besan','Bottle gourd':'Lauki (bottle gourd)','Okra':'Bhindi','Brinjal':'Baingan (brinjal)','Spinach':'Palak (spinach)','Cumin':'Jeera (cumin)','Turmeric':'Haldi (turmeric)','Chickpeas (dry)':'Dry chana','Kidney beans (dry)':'Dry rajma','Plain pasteurised curd':'Plain dahi (curd)','Pasteurised milk':'Packet milk (pasteurised)','Cooking oil (check source/allergens)':'Cooking oil (check the pack)','Certified gluten-free oats':'Gluten-free oats (check the pack)','Fish fillet (check for bones)':'Fish pieces (remove bones)','Moong for cooked sprouts':'Moong for cooked sprouts','Soy chunks (dry)':'Dry soya chunks',
};
export function foodName(text:string):string{
 if(foods[text])return foods[text];
 const parts:Record<string,string>={'soft rice':'Rice','whole wheat roti':'Roti','vegetable poha':'Veg poha','savoury oats':'Oats with vegetables','soft ragi porridge':'Soft ragi','soft moong dal':'Moong dal','plain curd':'Dahi','soft cooked tofu':'Cooked tofu','fully cooked egg':'Cooked egg','mashed pumpkin':'Soft pumpkin','soft carrot':'Cooked carrot','cooked greens':'Cooked leafy vegetables','tender cabbage':'Cooked cabbage','soft oat porridge':'Soft oats','ragi porridge':'Soft ragi','mashed banana':'Banana','soft papaya':'Papaya','stewed apple':'Soft cooked apple','Milk oats with soft apple':'Oats with milk + soft apple','Quick besan carrot chilla':'Carrot besan chilla'};
 return text.split(' + ').map(part=>parts[part]??part.replace(/\bplain curd\b/gi,'plain dahi').replace(/\bsemolina\b/gi,'suji').replace(/\bgram flour\b/gi,'besan').replace(/\bchickpeas\b/gi,'chana').replace(/\bkidney beans\b/gi,'rajma').replace(/\bwhole wheat flour\b/gi,'atta').replace(/\bsavoury\b/gi,'with vegetables').replace(/\btender\b/gi,'soft')).join(' + ');
}
export function recipeEnglish(text:string):string{
 const actions:Record<string,string>={
  'Wash your hands and prepare the listed ingredients.':'Wash your hands. Keep the food items ready.',
  'Wash hands and produce.':'Wash your hands, fruit and vegetables.',
  'Measure ingredients.':'Measure the food items.',
  'Soak rice and urad dal until softened.':'Keep rice and urad dal in water until soft.',
  'Grind with water to make a smooth batter.':'Grind with a little water to make a smooth mix.',
  'Let the batter ferment until risen and airy.':'Keep the mix covered until it rises and has small bubbles.',
  'Pour into greased idli moulds. Steam until set and cooked through.':'Rub oil on the idli tray. Add the mix. Steam until the idlis are cooked inside.',
  'Spread thinly on a hot, lightly oiled pan. Cook until golden and cooked through.':'Rub a little oil on a hot tawa. Spread the mix thinly. Cook well until light brown.',
  'Mix gram flour with water into a pourable batter.':'Mix besan with a little water. Make a thin mix.',
  'Soak moong and rice until softened, then blend with water.':'Keep moong and rice in water until soft. Grind with a little water.',
  'Soak the moong until softened, then blend with water into batter.':'Keep moong in water until soft. Grind with a little water.',
  'Mix in finely chopped listed vegetables.':'Add the chopped vegetables. Mix well.',
  'Heat a little of the measured oil in a pan.':'Heat a little oil in a pan.',
  'Spread a ladle of batter into a thin pancake.':'Pour a little mix on the pan. Spread it into a thin chilla.',
  'Cook both sides until firm and lightly golden.':'Cook both sides well until light brown.',
  'Add rice, dal, chopped vegetables and water to a pot.':'Put rice, dal, cut vegetables and water in a pot.',
  'Stir well. Add a little water if too thick.':'Mix well. Add a little water if the food is too thick.',
  'Peel, core and cook the apple until soft.':'Peel the apple. Remove the seeds. Cook until soft.',
  'Peel, core and soften the apple by cooking.':'Peel the apple. Remove the seeds. Cook until soft.',
  'Peel and chop or mash the listed fruit.':'Peel the fruit. Cut it small or mash it.',
  'Cool slightly, then add the prepared fruit.':'Let it cool a little. Add the fruit.',
  'Serve the plain curd alongside.':'Eat with plain dahi on the side.',
  'Rinse the poha briefly, drain and let it soften.':'Wash the poha quickly. Remove the water. Let it become soft.',
  'Heat the measured oil and add the listed seasonings.':'Heat the oil. Add the spices shown above.',
  'Fold in the poha. Cover and steam until hot and soft.':'Add the poha and mix. Cover and cook until hot and soft.',
  'Lightly dry-roast the oats or semolina, then set aside.':'Roast the oats or suji without oil. Keep it in a bowl.',
  'Add water and bring to a simmer.':'Add water. Let it start bubbling on low heat.',
  'Stir in the roasted grain slowly. Cook until soft.':'Add the roasted oats or suji slowly. Keep mixing. Cook until soft.',
  'Mix the listed flour with water into a soft dough.':'Mix the flour with a little water. Make a soft ball.',
  'Mix finely grated listed vegetables into the dough.':'Add finely grated vegetables to the flour mix.',
  'Moisten sattu with water. Enclose it inside the dough.':'Mix sattu with a little water. Put it inside the flour ball and close it.',
  'Roll into flatbreads. Cook both sides on a hot pan.':'Roll small rotis. Cook both sides on a hot tawa.',
  'Cook the remaining vegetables in the measured oil until tender.':'Cook the other vegetables in the oil until soft.',
  'Add the paneer or tofu. Heat through.':'Add paneer or tofu. Cook until hot inside.',
  'Peel, deseed and chop or mash the listed fruit.':'Peel the fruit and remove the seeds. Cut it small or mash it.',
  'Add plain pasteurised curd.':'Add plain dahi made from pasteurised milk.',
  'Mix the roasted gram flour with the soft fruit.':'Mix sattu with the soft fruit.',
  'Cook eggs, chicken or fish fully. Remove any fish bones.':'Cook eggs, chicken or fish well, all the way through. Remove all fish bones.',
  'Mash to a suitable texture. Do not add salt, sugar or honey.':'Mash well for the baby. Do not add salt, sugar or honey.',
  'Serve with the listed sides, ready to eat.':'Put the food on a plate with the sides shown above. Ready to eat!',
 };
 if(actions[text])return actions[text];
 return foodName(simpleEnglish(text)).replace(/\bthe listed\b/gi,'the').replace(/\bfinely\b/gi,'very small').replace(/\bthoroughly\b/gi,'well').replace(/\buntil softened\b/gi,'until soft');
}

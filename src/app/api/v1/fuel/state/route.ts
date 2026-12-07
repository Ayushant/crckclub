import {NextRequest,NextResponse} from 'next/server';
import {z} from 'zod';
import {sameOrigin,jsonError} from '@/lib/http';
import {isFailure,privateHeaders} from '../../_guidance';
import {fuelAccountContext} from '../_account';
import {validateState,isAdult,emptyState,defaultProfile,profileSchema} from '@/lib/fuel-engine';
const bodySchema=z.object({state:z.unknown(),revision:z.number().int().positive().nullable(),consent:z.literal(true)}).strict();
export async function GET(){
 const ctx=await fuelAccountContext();if(isFailure(ctx))return ctx;
 const {data,error}=await ctx.admin.from('v2_fuel_state').select('state,revision').eq('user_id',ctx.userId).maybeSingle();
 if(error)return jsonError("Account saving is not available right now. Your device plan is unchanged.",503);
 if(data){try{return NextResponse.json({state:validateState(data.state),revision:data.revision},{headers:privateHeaders});}catch{return jsonError('Saved account plan needs updating. Your device plan is unchanged.',409);}}
 // Read existing Fuel preferences and water logs without altering old records.
 const [preferences,hydration,shopping]=await Promise.all([
  ctx.admin.from('v1_fuel_preferences').select('diet,exclusions,budget_band,prep_max').eq('user_id',ctx.userId).maybeSingle(),
  ctx.admin.from('v1_fuel_hydration').select('day,glasses').eq('user_id',ctx.userId).order('day',{ascending:false}).limit(366),
  ctx.admin.from('v1_fuel_shopping').select('id,title,checked').eq('user_id',ctx.userId).order('created_at').limit(200),
 ]);
 if(preferences.error||hydration.error||shopping.error)return jsonError('Could not read existing Fuel data.',503);
 const state=emptyState(),old=preferences.data;
 if(old){const known=['milk','egg','wheat','soy','peanut','sesame','fish','pulses','coconut'];state.profile={...defaultProfile,diet:old.diet,budget:old.budget_band,cookingMinutes:old.prep_max<=15?15:old.prep_max<=30?30:old.prep_max<=45?45:60,allergies:old.exclusions.filter((x:string)=>known.includes(x)),otherAllergies:old.exclusions.filter((x:string)=>!known.includes(x)).join(', ')};}
 state.water=Object.fromEntries((hydration.data??[]).map(row=>[row.day,row.glasses]));
 state.groceries=(shopping.data??[]).map(row=>({id:row.id,name:row.title,quantity:1,unit:'count' as const,checked:row.checked,manual:true}));
 return NextResponse.json({state,revision:null,legacy:true},{headers:privateHeaders});
}
export async function PUT(request:NextRequest){
 if(!sameOrigin(request))return jsonError('Invalid origin.',403);
 if(Number(request.headers.get('content-length')??0)>200000)return jsonError('Fuel data is too large.',413);
 const raw=await request.text();if(raw.length>200000)return jsonError('Fuel data is too large.',413);
 let input:z.infer<typeof bodySchema>;
 try{input=bodySchema.parse(JSON.parse(raw));}catch{return jsonError("Check the Fuel data and account-saving permission.",400);}
 const person=z.object({profile:profileSchema}).safeParse(input.state);
 if(person.success&&!isAdult(person.data.profile))return jsonError("This age group uses device-only Fuel. No child choices are uploaded.",403);
 let state;try{state=validateState(input.state);}catch{return jsonError("food choices and meal plan do not match. make a fresh plan.",400);}
 if(!state.profile||!isAdult(state.profile))return jsonError("This age group uses device-only Fuel. No child choices are uploaded.",403);
 const ctx=await fuelAccountContext();if(isFailure(ctx))return ctx;
 const revision=(input.revision??0)+1;
 const record={user_id:ctx.userId,state,revision,updated_at:new Date().toISOString()};
 const result=input.revision===null?await ctx.admin.from('v2_fuel_state').insert(record).select('revision').single():await ctx.admin.from('v2_fuel_state').update(record).eq('user_id',ctx.userId).eq('revision',input.revision).select('revision').maybeSingle();
 if(result.error?.code==='23505'||!result.error&&!result.data)return jsonError('The account plan changed in another tab. Load it before saving again.',409);
 if(result.error)return jsonError('Could not save to account. Your device data is safe.',503);
 return NextResponse.json({revision},{headers:privateHeaders});
}
export async function DELETE(request:NextRequest){
 if(!sameOrigin(request))return jsonError('Invalid origin.',403);
 const ctx=await fuelAccountContext();if(isFailure(ctx))return ctx;
 const {error}=await ctx.admin.from('v2_fuel_state').delete().eq('user_id',ctx.userId);
 return error?jsonError('Could not remove account Fuel data.',503):NextResponse.json({deleted:true},{headers:privateHeaders});
}

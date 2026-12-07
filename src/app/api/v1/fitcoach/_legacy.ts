import {adultContext,isFailure} from '../_guidance';
import {fitnessPermission} from '@/lib/platform-fitness-permission';
import {jsonError} from '@/lib/http';
export async function fitcoachLegacyContext(){
 const context=await adultContext();if(isFailure(context))return context;
 try{const permission=await fitnessPermission(context.userId);if(!permission.allowed)return jsonError('Use device-only FitCoach, or enable account saving in Atkind account data settings.',403);return context;}
 catch{return jsonError('Account data settings are temporarily unavailable. Device-only FitCoach remains available.',503);}
}

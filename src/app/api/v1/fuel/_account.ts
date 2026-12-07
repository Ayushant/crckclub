import {verifiedUser} from '@/lib/supabase/server';
import {adminDb} from '@/lib/supabase/admin';
import {jsonError} from '@/lib/http';
// Fuel's assessment already supplies the age band. Optional account saving
// needs authenticated ownership, not an additional adult-declaration screen.
// Child profiles still stay on device, enforced by the state route and table.
export async function fuelAccountContext(){
 const {user}=await verifiedUser();
 if(!user||user.is_anonymous)return jsonError('Sign in to save an account copy. Device planning is ready.',401);
 try{return {admin:adminDb(),userId:user.id};}catch{return jsonError('Account saving is unavailable. Device planning is ready.',503);}
}

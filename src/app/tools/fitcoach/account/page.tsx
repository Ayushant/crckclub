import {redirect} from 'next/navigation';
import {verifiedUser} from '@/lib/supabase/server';
import {fitnessPermission} from '@/lib/platform-fitness-permission';
import FitCoachV2Client from '../fitcoach-v2-client';
export default async function SavedFitCoach(){
 const {user}=await verifiedUser();
 if(!user||user.is_anonymous)redirect('/tools/fitcoach');
 const permission=await fitnessPermission(user.id);
 if(!permission.allowed)redirect('/tools/fitcoach');
 return <FitCoachV2Client/>;
}

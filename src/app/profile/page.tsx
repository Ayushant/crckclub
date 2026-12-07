
import { redirect } from 'next/navigation';

import { verifiedUser } from '@/lib/supabase/server';
import { adminDb } from '@/lib/supabase/admin';
import { getV1Entitlement } from '@/lib/v1-entitlements';
import { signOut } from '@/app/auth/actions';
import ProfileView from './profile-view';


export default async function ProfilePage(){
  const {user}=await verifiedUser();
  if(!user)redirect('/?auth=1&next=/profile');
  let displayName='';let adult=false;let tier='Free';let expiry='';let credits=0;let unavailable=false;
  try{
    const [profile,entitlement]=await Promise.all([adminDb().from('profiles').select('display_name,adult_declared_at').eq('user_id',user.id).maybeSingle(),getV1Entitlement(user.id)]);
    if(profile.error)throw profile.error;
    displayName=profile.data?.display_name?.trim()||'';
    adult=Boolean(profile.data?.adult_declared_at);
    tier=entitlement.tier==='free'?'Free':entitlement.tier==='plus'?'Plus':'Pro';
    credits=entitlement.credits;
    expiry=entitlement.endsAt?new Intl.DateTimeFormat('en-IN',{timeZone:'Asia/Kolkata',dateStyle:'medium',timeStyle:'short'}).format(new Date(entitlement.endsAt)):'';
  }catch{unavailable=true;}
  return <ProfileView displayName={displayName} email={user.email||''} adult={adult} tier={tier} credits={credits} expiry={expiry} unavailable={unavailable} signOut={signOut}/>;
}

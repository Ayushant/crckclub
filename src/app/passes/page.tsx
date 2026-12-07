


import { verifiedUser } from '@/lib/supabase/server';
import { getV1Entitlement } from '@/lib/v1-entitlements';
import PlayPassView from './pass-view';




export default async function PassesPage() {
  const { user } = await verifiedUser();
  let currentTier: 'free' | 'plus' | 'pro' = 'free';
  let credits = 0;
  let statusAvailable = Boolean(user);
  if (user) {
    try { const entitlement = await getV1Entitlement(user.id); currentTier = entitlement.tier; credits = entitlement.credits; }
    catch { statusAvailable = false; }
  }
  return <PlayPassView currentTier={currentTier} credits={credits} statusAvailable={statusAvailable} signedIn={Boolean(user)}/>;
}

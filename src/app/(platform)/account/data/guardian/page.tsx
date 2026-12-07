import {verifiedUser} from '@/lib/supabase/server';
import GuardianConsent from './guardian-consent';
export const metadata={title:'Platform guardian permission | Atkind Play'};
export default async function GuardianDataPermission(){const {user}=await verifiedUser();return <GuardianConsent signedIn={!!user&&!user.is_anonymous}/>;}

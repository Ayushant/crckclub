import { verifiedUser } from '@/lib/supabase/server';
import { V1Shell } from '@/components/v1-shell';
import FuelClient from './fuel-client';
export default async function FuelPage(){const {user}=await verifiedUser();const day=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Kolkata',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());return <V1Shell active="tools" publicPage={!user}><FuelClient initialDay={day} signedIn={!!user}/></V1Shell>}

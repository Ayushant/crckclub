import AccountData from './account-data';
import Link from 'next/link';
import {verifiedUser} from '@/lib/supabase/server';
import '@/app/tools/fitcoach/fitcoach-v2.css';
import {fitcoachDeviceOrigin} from '@/lib/fitcoach-device-origin';
export const metadata={title:'Account data settings | Atkind Play'};
export default async function DataSettings(){
 const {user}=await verifiedUser();
 return <main className="fc2"><div className="fc2-shell"><header className="fc2-header"><Link className="fc2-back" href="/play">Atkind Play Home</Link><strong>My saved data</strong></header>{user&&!user.is_anonymous?<AccountData deviceOrigin={fitcoachDeviceOrigin()}/>:<section className="fc2-assessment"><h1>Saving is optional.</h1><p>FitCoach works on this device without signing in. To save fitness data in an account, sign in once at Atkind Play, then return to these central settings.</p><Link className="fc2-primary" href="/?auth=1&next=/account/data">Sign in at Atkind Play</Link><Link className="fc2-text-button" href="/tools/fitcoach">Continue on this device</Link></section>}</div></main>;
}

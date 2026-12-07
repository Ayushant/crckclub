import { redirect } from 'next/navigation';
import { verifiedUser } from '@/lib/supabase/server';
import Link from 'next/link';
import { V1Shell } from '@/components/v1-shell';
import { cricbuddySsoConfig, SsoConfigurationError } from '@/lib/cricbuddy-sso-config';
import CricBuddyLaunch from './cricbuddy-launch';

export default async function CricBuddyPage() {
  const { user } = await verifiedUser();
  if (!user) redirect('/?auth=1&next=/tools/cricbuddy');
  let origin: string | null = null;
  try { origin = cricbuddySsoConfig().origin; }
  catch (error) {
    // Log only a controlled configuration code, never values, tokens or keys.
    console.error('[cricbuddy-sso]', error instanceof SsoConfigurationError ? error.code : 'SSO_CONFIGURATION_INVALID');
  }
  if (origin) return <CricBuddyLaunch destination={`${origin}/api/atkind/start`} />;
  return <V1Shell active="tools"><section className="panel">
    <h1>CricBuddy</h1><p>CricBuddy is not working right now. Please try again later.</p>
    <Link className="button" href="/play">Return to Atkind Play Home</Link>
  </section></V1Shell>;
}

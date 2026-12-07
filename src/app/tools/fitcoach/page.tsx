import Link from 'next/link';
import { redirect } from 'next/navigation';
import { fitcoachDeviceOrigin } from '@/lib/fitcoach-device-origin';

export default function FitCoachPage() {
  const origin = fitcoachDeviceOrigin();
  if (origin) redirect(origin);

  return (
    <main className="container section">
      <h1>FitCoach</h1>
      <p>FitCoach device planning is currently unavailable on this site.</p>
      <Link className="button" href="/tools">Explore other tools</Link>
    </main>
  );
}

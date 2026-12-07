import Image from 'next/image';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { verifiedUser } from '@/lib/supabase/server';
import WelcomeTools from './welcome-tools';
import styles from './welcome-v2.module.css';
import WelcomeAuth from './welcome-auth';
import { safeAuthNext } from '@/lib/auth-navigation';
import {fitcoachDeviceOrigin} from '@/lib/fitcoach-device-origin';

export default async function Home({ searchParams }: { searchParams: Promise<{ next?: string; error?: string; auth?: string; code?: string }> }) {
  const query = await searchParams;
  // Some existing auth links return to the Site URL. Exchange their code before
  // rendering welcome, just as links sent directly to the callback do.
  if (query.code) redirect(`/auth/callback?${new URLSearchParams({ code: query.code })}`);
  const next = safeAuthNext(query.next);
  const { user } = await verifiedUser();
  // Legacy `next=/club` links must not reintroduce the old route-selection screen.
  if (user) redirect('/play');

  return (
    <main className={styles.stage} aria-labelledby="welcome-title">
      <div className={styles.frame}>
        <svg className={styles.corner} viewBox="0 0 340 340" aria-hidden="true" focusable="false">
          <defs>
            <linearGradient id="welcome-mint" x1="0" y1="0" x2="1" y2="1">
              <stop stopColor="#D5E9D5" />
              <stop offset="1" stopColor="#DDEEDC" />
            </linearGradient>
          </defs>
          <path d="M0 0H340V340C264 270 207 256 123 190C56 137 18 65 0 0Z" fill="url(#welcome-mint)" />
        </svg>
        <header className={styles.header}>
          <div className={styles.brand}>
            <Image src="/images/welcome-v2/mark.webp" alt="" width={87} height={75} unoptimized />
            <span>Atkind Play</span>
          </div>
          <Link href="/play" className={styles.skip} aria-label="Skip and continue as a guest">Skip</Link>
        </header>
        <section className={styles.intro}>
          <h1 id="welcome-title">Play better.<br /><span>Feel better.</span></h1>
          <p>Cricket, fitness, nutrition, focus, learning, entertainment, and fun in one platform.</p>
        </section>
        <div className={styles.illustration} aria-hidden="true">
          <Image src="/images/welcome-v2/lifestyle.webp" alt="" width={941} height={518} unoptimized priority />
        </div>
        <WelcomeTools fitcoachHref={fitcoachDeviceOrigin() ?? '/tools/fitcoach'} />
        <WelcomeAuth next={next} error={query.error} focusAuth={query.auth === '1' || Boolean(query.error)} />
      </div>
    </main>
  );
}

import {simpleEnglish} from '@/lib/simple-english';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { verifiedUser } from '@/lib/supabase/server';
import {fitcoachDeviceOrigin} from '@/lib/fitcoach-device-origin';
import '@/app/tools/tools.css';

type IconName = 'home' | 'tools' | 'explore' | 'progress' | 'profile' | 'bell' | 'arrow' | 'bolt';

function ToolIcon({ name }: { name: IconName }) {
  const shapes: Record<IconName, ReactNode> = {
    home: <><path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1Z"/></>,
    tools: <><rect x="3" y="3" width="7" height="7" rx="1.4"/><rect x="14" y="3" width="7" height="7" rx="1.4"/><rect x="3" y="14" width="7" height="7" rx="1.4"/><rect x="14" y="14" width="7" height="7" rx="1.4"/></>,
    explore: <><circle cx="12" cy="12" r="9"/><path d="m16 8-2.4 5.6L8 16l2.4-5.6L16 8Z"/></>,
    progress: <><path d="M4 20v-5m5 5v-9m5 9V7m5 13V3"/></>,
    profile: <><circle cx="12" cy="7" r="4"/><path d="M3 21v-2a9 9 0 0 1 18 0v2Z"/></>,
    bell: <><path d="M18 8a6 6 0 0 0-12 0c0 7-3 8-3 9h18c0-1-3-2-3-9M10 21h4M12 2v-1"/></>,
    arrow: <><path d="M4 12h15m-6-6 6 6-6 6"/></>,
    bolt: <path d="m13 2-9 12h7l-1 8 10-13h-7l1-7Z" fill="currentColor" stroke="none"/>,
  };
  return <svg className="atk-tools-icon" aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">{shapes[name]}</svg>;
}

const navigation: { name: string; href: string; icon: IconName }[] = [
  { name: 'Home', href: '/play', icon: 'home' },
  { name: 'Explore', href: '/explore', icon: 'explore' },
  { name: 'Progress', href: '/progress', icon: 'progress' },
  { name: 'Profile', href: '/profile', icon: 'profile' },
];

const tools = [
  { name: 'CricBuddy', path: '/tools/cricbuddy', purpose: 'Plan, practice and improve your cricket.', mobilePurpose: 'Plan, practice\nand improve.', art: 'cricket', status: "Draft list" },
  { name: 'FitCoach', path: '/tools/fitcoach', purpose: 'Personal fitness routines for you.', mobilePurpose: 'Personal\nfitness routines.', art: 'fitness', status: 'In development' },
  { name: 'Fuel', path: '/tools/fuel', purpose: 'Simple, practical nutrition and meal plans.', mobilePurpose: 'Practical\nnutrition plans.', art: 'nutrition', status: 'In development' },
  { name: 'Focus', path: '/tools/focus', purpose: 'Build focus, manage time and stay productive.', mobilePurpose: 'Build focus\nand stay productive.', art: 'focus', status: 'Functional preview' },
  { name: 'Cricket IQ', path: '/tools/cricket-iq', purpose: 'Learn concepts, tactics and game awareness.', mobilePurpose: 'Learn tactics\nand concepts.', art: 'learn', status: 'Content review' },
  { name: 'Entertainment', path: '/tools/matchroom', purpose: 'Cricket, games, quizzes and fun challenges.', mobilePurpose: 'Games, quizzes\nand challenges.', art: 'entertainment', status: 'Matchroom; content review' },
];

export default async function HomeScreen() {
  const { user } = await verifiedUser();
  const accountHref = user ? '/profile' : '/?auth=1&next=/play';
  const notificationHref = user ? '/account/notifications' : '/?auth=1&next=/account/notifications';
  return (
    <div className="atk-tools-page">
      <aside className="atk-tools-rail" aria-label="Atkind Play">
        <Link href="/play" className="atk-tools-brand" aria-label="Atkind Play home">
          <span className="atk-tools-mark" aria-hidden="true" />
          <span><strong>Atkind</strong> Play</span>
        </Link>
        <nav className="atk-tools-nav" aria-label="Main navigation">
          {navigation.map(item => <Link key={item.name} href={item.href} aria-current={item.name === 'Home' ? 'page' : undefined}>
            <ToolIcon name={item.icon} /><span>{simpleEnglish(item.name)}</span>
          </Link>)}
        </nav>
      </aside>
      <main className="atk-tools-main" aria-labelledby="atk-tools-heading">
        <header className="atk-tools-topbar">
          <Link href="/play" className="atk-tools-brand atk-tools-mobile-brand" aria-label="Atkind Play home">
            <span className="atk-tools-mark" aria-hidden="true" />
            <span><strong>Atkind</strong> Play</span>
          </Link>
          <div className="atk-tools-account">
            <Link href={notificationHref} className="atk-tools-bell" aria-label="Updates"><ToolIcon name="bell" /></Link>
            <Link href={accountHref} className="atk-tools-account-link" aria-label={user ? 'Your profile' : 'Sign in to Atkind Play'}>
              {user ? <span className="atk-tools-avatar">{(user.email?.trim().charAt(0) || 'P').toUpperCase()}</span> : <span className="atk-tools-signin">Log in</span>}
            </Link>
          </div>
        </header>
        <section className="atk-tools-intro">
          <div className="atk-tools-intro-copy">
            <span className="atk-tools-kicker"><ToolIcon name="bolt" /> The Practice Ground</span>
            <h1 id="atk-tools-heading">Your Tools for<br/><span>Play, Train and Grow.</span></h1>
            <p><span className="atk-tools-intro-line">Pick what you want to do today.</span>{' '}<span className="atk-tools-intro-line">{user ? 'Your saved activities stay with your account.' : 'Sign in to save your progress.'}</span></p>
          </div>
          <div className="atk-tools-hero-art" aria-hidden="true" />
        </section>
        <section className="atk-tools-grid" aria-label="Your six tools">
          {tools.map(tool => (
            <Link href={tool.art==='fitness'?(fitcoachDeviceOrigin() ?? tool.path):tool.path} rel={tool.art==='fitness'?'noreferrer':undefined} prefetch={tool.art==='fitness'?false:undefined} key={tool.path} className={`atk-tools-card atk-tools-card--${tool.art}`} aria-label={`${tool.name}: ${tool.purpose} ${tool.status}. Open tool.`}>
              <div className="atk-tools-card-copy">
                <h2>{simpleEnglish(tool.name)}</h2>
                <p><span className="atk-tools-desktop-copy">{tool.purpose}</span><span className="atk-tools-mobile-copy">{tool.mobilePurpose}</span></p>
              </div>
              <span className="atk-tools-open" aria-hidden="true"><ToolIcon name="arrow" /></span>
              <span className={`atk-tools-art atk-tools-art--${tool.art}`} aria-hidden="true" />
            </Link>
          ))}
        </section>
        <p className="atk-tools-preview-note">Atkind Play V1 is in development. Draft content and paid features are not approved for launch.</p>
      </main>
    </div>
  );
}

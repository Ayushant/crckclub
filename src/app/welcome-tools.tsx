'use client';
import {simpleEnglish} from '@/lib/simple-english';

import Image from 'next/image';
import Link from 'next/link';
import { useEffect, useRef, useState, type MouseEvent } from 'react';
import styles from './welcome-v2.module.css';

const tools = [
  { name: 'Cricket', image: 'cricket', href: '/tools/cricbuddy', width: 124, color: '#e3efdc' },
  { name: 'Fitness', image: 'fitness', href: '/tools/fitcoach', width: 112, color: '#dbeaf9' },
  { name: 'Nutrition', image: 'nutrition', href: '/tools/fuel', width: 115, color: '#fce5d6' },
  { name: 'Focus', image: 'focus', href: '/tools/focus', width: 115, color: '#eee1fa' },
  { name: 'Learn', image: 'learn', href: '/tools/cricket-iq', width: 113, color: '#e0edf2' },
  { name: 'Entertainment', image: 'entertainment', href: '/explore', width: 128, color: '#fff0c8' },
  { name: 'Play', image: 'play', href: '/tools/matchroom', width: 112, color: '#fbd9d9' },
] as const;

export default function WelcomeTools({fitcoachHref='/tools/fitcoach'}:{fitcoachHref?:string}) {
  const rail = useRef<HTMLDivElement>(null);
  const [page, setPage] = useState(0);
  const [scrollable, setScrollable] = useState(false);

  useEffect(() => {
    const element = rail.current;
    if (!element) return;
    function measure() {
      if (!element) return;
      const max = element.scrollWidth - element.clientWidth;
      setScrollable(max > 2);
      setPage(max > 2 ? Math.max(0, Math.min(2, Math.round(2 * element.scrollLeft / max))) : 0);
    }
    element.addEventListener('scroll', measure, { passive: true });
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => {
      observer.disconnect();
      element.removeEventListener('scroll', measure);
    };
  }, []);

  function goTo(event: MouseEvent<HTMLButtonElement>) {
    const index = Number(event.currentTarget.dataset.page);
    const element = rail.current;
    if (!element) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    element.scrollTo({ left: (element.scrollWidth - element.clientWidth) * index / 2, behavior: reduced ? 'auto' : 'smooth' });
  }

  return (
    <section className={styles.tools} aria-labelledby="welcome-tools-title">
      <h2 id="welcome-tools-title">Explore our tools</h2>
      <div className={styles.rail} id="welcome-tool-rail" ref={rail}>
        {tools.map((tool) => (
          <Link key={tool.image} className={styles.tool} href={tool.image==='fitness'?fitcoachHref:tool.href} rel={tool.image==='fitness'?'noreferrer':undefined} prefetch={tool.image==='fitness'?false:undefined} style={{ backgroundColor: tool.color }}>
            <Image className={styles.toolPicture} src={`/images/welcome-v2/${tool.image}.webp`} alt="" width={tool.width} height={120} unoptimized />
            <span>{simpleEnglish(tool.name)}</span>
          </Link>
        ))}
      </div>
      <div className={styles.pagination} aria-label={scrollable ? 'Tools carousel positions' : undefined}>
        {scrollable ? [0, 1, 2].map((index) => (
          <button key={index} type="button" data-page={index} aria-controls="welcome-tool-rail" aria-label={`Show ${['first', 'middle', 'last'][index]} tools`} aria-current={page === index ? 'true' : undefined} onClick={goTo} className={styles.dotButton}>
            <span className={page === index ? styles.dotActive : styles.dot} />
          </button>
        )) : <span className={styles.staticDot} aria-hidden="true" />}
      </div>
    </section>
  );
}

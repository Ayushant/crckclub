'use client';

import { useEffect, useRef } from 'react';

export default function CricBuddyLaunch({ destination }: { destination: string }) {
  const started = useRef(false);
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    // A full browser navigation runs only after the page mounts. Next's RSC
    // prefetch must never start a cross-origin authentication handshake.
    window.location.replace(destination);
  }, [destination]);
  return null;
}

'use client';

import { useEffect, useRef, useState } from 'react';

/** How far outside the screen the poster starts to load. */
const NEAR_MARGIN = '400px';

/** Muted looping video that only loads and plays while on screen, so six cards never play at once off-screen. */
export function InViewVideo({ src, poster, label }: { src: string; poster: string; label: string }) {
  const ref = useRef<HTMLVideoElement>(null);
  const [near, setNear] = useState(false);
  useEffect(() => {
    const v = ref.current;
    if (!v) return;
    const io = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) v.play().catch(() => undefined);
      else v.pause();
    }, { threshold: 0.4 });
    const margin = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      setNear(true);
      margin.disconnect();
    }, { rootMargin: NEAR_MARGIN });
    io.observe(v);
    margin.observe(v);
    return () => {
      io.disconnect();
      margin.disconnect();
    };
  }, []);
  return <video ref={ref} src={src} poster={near ? poster : undefined} aria-label={label} controls playsInline muted loop preload="none" />;
}

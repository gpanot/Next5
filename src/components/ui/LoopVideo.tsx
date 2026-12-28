'use client';

import { useEffect, useRef, useState } from 'react';

type Props = {
  src: string;
  poster: string;
  /** False keeps the clip paused even while on screen. */
  playing?: boolean;
  /** Below the fold: the poster also waits until the clip is close to the screen. */
  lazyPoster?: boolean;
  /** What the clip shows. Leave out for decoration. */
  label?: string;
  className?: string;
};

/** How far outside the screen the poster starts to load. */
const NEAR_MARGIN = '300px';

/**
 * Muted looping clip that downloads nothing until it is on screen, and pauses when it leaves. A clip inside a hidden
 * element (another breakpoint's layout) is never on screen, so it never loads.
 */
export function LoopVideo({ src, poster, playing = true, lazyPoster = false, label, className = '' }: Props) {
  const ref = useRef<HTMLVideoElement>(null);
  const [near, setNear] = useState(false);
  const [onScreen, setOnScreen] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const screen = new IntersectionObserver(([entry]) => setOnScreen(entry.isIntersecting));
    const margin = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      setNear(true);
      margin.disconnect();
    }, { rootMargin: NEAR_MARGIN });
    screen.observe(el);
    margin.observe(el);
    return () => {
      screen.disconnect();
      margin.disconnect();
    };
  }, []);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (playing && onScreen) el.play().catch(() => undefined);
    else el.pause();
  }, [playing, onScreen]);

  return (
    <video
      ref={ref}
      src={src}
      poster={!lazyPoster || near ? poster : undefined}
      muted
      loop
      playsInline
      preload="none"
      aria-label={label}
      aria-hidden={label ? undefined : true}
      className={className}
    />
  );
}

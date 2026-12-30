import type Lenis from 'lenis';

/** Just after PageMotion's own late refresh (1200ms), when section heights have settled. */
const SETTLED_MS = 1300;
const USER_INPUT = ['wheel', 'touchstart', 'pointerdown', 'keydown'] as const;

/**
 * Opens the page on its #hash section. The browser's own jump is lost when ScrollTrigger measures the page
 * and pinned sections add height, so it is repeated until the layout settles. Stops as soon as the visitor scrolls.
 */
export function landOnHash(lenis: Lenis): () => void {
  const target = document.getElementById(decodeURIComponent(window.location.hash.slice(1)));
  if (!target) return () => undefined;
  const jump = () => {
    lenis.resize();
    lenis.scrollTo(target, { immediate: true, force: true });
  };
  const timer = window.setTimeout(() => {
    jump();
    stop();
  }, SETTLED_MS);
  const stop = () => {
    window.clearTimeout(timer);
    window.removeEventListener('load', jump);
    USER_INPUT.forEach((type) => window.removeEventListener(type, stop));
  };
  window.addEventListener('load', jump);
  USER_INPUT.forEach((type) => window.addEventListener(type, stop, { passive: true }));
  jump();
  return stop;
}

'use client';

import { usePathname } from 'next/navigation';
import { Activity, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { LAZY_PAGES, slotOf, type Slot } from './lazyPages';
import { pageOf } from './workspaceNav';

/** Pauses audio and video when its page is hidden: hidden pages stay in the DOM, and media would keep playing. */
function PauseMediaWhenHidden({ children }: { children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = box.current;
    return () => el?.querySelectorAll<HTMLMediaElement>('audio, video').forEach((media) => media.pause());
  }, []);
  return <div ref={box}>{children}</div>;
}

/**
 * Ideas and Calendar (one page, two views), Library, Brand, Analytics and Credits of one workspace. A page opened once stays mounted, hidden (React Activity) while
 * another shows, so going back is instant: same data, scroll, tabs and deck, no reload. Hidden pages stop their
 * effects (polling, timers) and resume them, refreshing in the background, when shown again.
 */
export function WorkspacePages({ token, workspaceId }: { token: string; workspaceId: string }) {
  const current = slotOf(pageOf(usePathname()));
  const [opened, setOpened] = useState<Slot[]>([current]);
  // Adjusting state while rendering (not in an effect) so the new page mounts in this same render.
  if (!opened.includes(current)) setOpened([...opened, current]);

  return (
    <>
      {opened.map((page) => {
        const Page = LAZY_PAGES[page];
        return (
          <Activity key={page} mode={page === current ? 'visible' : 'hidden'}>
            <PauseMediaWhenHidden><Page token={token} workspaceId={workspaceId} /></PauseMediaWhenHidden>
          </Activity>
        );
      })}
    </>
  );
}

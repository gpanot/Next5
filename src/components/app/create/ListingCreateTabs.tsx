'use client';

import { Clapperboard, Film, Images, UserRound } from 'lucide-react';
import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { prefetchApi } from '../../../hooks/useApi';
import type { ListingDto } from '../../../types/business/listings';
import { useWorkspace } from '../shell/WorkspaceProvider';
import { CreateSection } from './CreateSection';
import type { FaceChoice } from './InfluencerPicker';
import { ListingPhotosSection, PHOTOS_PATHS } from './ListingPhotosSection';
import { ListingSlideshowsPanel } from './ListingSlideshowsPanel';
import { ListingVideosPanel } from './ListingVideosPanel';
import { ProVideosPanel } from './proVideos/ProVideosPanel';

type TabId = 'video' | 'pro' | 'slideshows' | 'photos';

type Tab = { id: TabId; label: string; icon: typeof Film };

/**
 * Hidden for now (Dec 2026) to test with fewer choices; nothing is deleted. Remove an id here to bring its tab back.
 * Videos still shows for the accounts in src/server/videosTab.ts.
 */
const HIDDEN_TABS: readonly TabId[] = ['video', 'slideshows'];

const ALL_TABS: Tab[] = [
  { id: 'video', label: 'Videos', icon: Film },
  { id: 'pro', label: 'Pro Videos', icon: Clapperboard },
  { id: 'slideshows', label: 'Slideshows', icon: Images },
  { id: 'photos', label: 'Photos', icon: UserRound },
];
/** Uploaded homes have no slideshows or photos of her. */
const UPLOAD_TAB_IDS: readonly TabId[] = ['video', 'pro'];

const tabsFor = (zillow: boolean, videosTab: boolean): Tab[] =>
  ALL_TABS.filter(({ id }) => (!HIDDEN_TABS.includes(id) || (id === 'video' && videosTab)) && (zillow || UPLOAD_TAB_IDS.includes(id)));

const KEY_STEP: Partial<Record<string, number>> = { ArrowLeft: -1, ArrowRight: 1 };

const GRID_COLS: Partial<Record<number, string>> = { 3: 'grid-cols-3', 4: 'grid-cols-4' };

type BarProps = { tabs: Tab[]; baseId: string; value: TabId; onChange: (tab: TabId) => void };

const TabBar = ({ tabs, baseId, value, onChange }: BarProps) => {
  const bar = useRef<HTMLDivElement>(null);

  const onKeyDown = (event: KeyboardEvent) => {
    const step = KEY_STEP[event.key];
    if (!step) return;
    event.preventDefault();
    const index = (tabs.findIndex((t) => t.id === value) + step + tabs.length) % tabs.length;
    onChange(tabs[index].id);
    bar.current?.querySelectorAll<HTMLButtonElement>('[role="tab"]')[index]?.focus();
  };

  return (
    <div ref={bar} role="tablist" aria-label="What to create" onKeyDown={onKeyDown} className={`grid gap-1 rounded-2xl bg-app-sunken p-1 ${GRID_COLS[tabs.length] ?? 'grid-cols-2'}`}>
      {tabs.map(({ id, label, icon: Icon }) => {
        const active = id === value;
        return (
          <button
            key={id}
            type="button"
            role="tab"
            id={`${baseId}-tab-${id}`}
            aria-selected={active}
            aria-controls={`${baseId}-panel-${id}`}
            tabIndex={active ? 0 : -1}
            onClick={() => onChange(id)}
            className={`flex min-h-14 flex-col items-center justify-center gap-1 rounded-xl px-1 text-[12px] font-medium sm:min-h-11 sm:flex-row sm:px-2 sm:text-[14px] transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-app-accent sm:gap-2 ${active ? 'bg-app-panel text-app-ink shadow-sm' : 'text-app-muted hover:text-app-ink'}`}
          >
            <Icon aria-hidden className={`h-4 w-4 shrink-0 ${active ? 'text-app-accent' : ''}`} />
            {label}
          </button>
        );
      })}
    </div>
  );
};

const VideoSection = ({ listingId }: { listingId: string }) => (
  <CreateSection step={2} title="Create videos of this home" sub="Pick a style. Voice, music and captions included.">
    <ListingVideosPanel listingId={listingId} />
  </CreateSection>
);

/** An uploaded home without photos: say what unlocks the next step instead of showing nothing. */
const NeedsPhotos = () => (
  <p className="rounded-2xl border border-dashed border-app-line p-5 text-center text-[14px] text-app-muted">Add photos of this home above to make videos.</p>
);

/** Once the open tab has had its turn, load what the other tabs need, so they open without a wait. */
const PREFETCH_AFTER_MS = 600;

const tabPaths = (listingId: string): Record<TabId, readonly string[]> => {
  const home = `/api/app/listings/${listingId}`;
  return {
    video: [`${home}/videos`],
    pro: [`${home}/pro-videos`, '/api/app/pro-prompts'],
    slideshows: [`${home}/slideshows`],
    photos: PHOTOS_PATHS,
  };
};

const usePrefetchTabs = (listingId: string, tabs: Tab[]) => {
  useEffect(() => {
    const byTab = tabPaths(listingId);
    const paths = tabs.flatMap((t) => byTab[t.id]);
    const timer = setTimeout(() => paths.forEach(prefetchApi), PREFETCH_AFTER_MS);
    return () => clearTimeout(timer);
  }, [listingId, tabs]);
};

type Props = { listing: ListingDto; initialFace: FaceChoice | null };

/**
 * What to make from a property whose photos are ready: Videos, Pro Videos, Slideshows or Photos, minus HIDDEN_TABS.
 * Only Zillow listings have slideshows and photos; the others show the video tabs.
 */
export const ListingCreateTabs = ({ listing, initialFace }: Props) => {
  const baseId = useId();
  const zillow = listing.source === 'zillow';
  const videosTab = useWorkspace().me?.user.videosTab ?? false;
  const tabs = useMemo(() => tabsFor(zillow, videosTab), [zillow, videosTab]);
  usePrefetchTabs(listing.id, tabs);
  // A link that carries a face comes to make photos with it.
  const [tab, setTab] = useState<TabId>(initialFace && zillow ? 'photos' : 'pro');
  // A tab loads on its first visit, then stays mounted so its picks and progress survive a switch.
  const [visited, setVisited] = useState<TabId[]>([tab]);

  const open = (next: TabId) => {
    setTab(next);
    setVisited((prev) => (prev.includes(next) ? prev : [...prev, next]));
  };

  if (!zillow && listing.rooms.length === 0) return <NeedsPhotos />;

  const content = {
    video: <VideoSection listingId={listing.id} />,
    pro: <ProVideosPanel listing={listing} />,
    slideshows: (
      <CreateSection step={2} title="Create slideshows of this home" sub="Pick a theme, then make any slideshow. Real photos, words and caption included.">
        <ListingSlideshowsPanel listingId={listing.id} />
      </CreateSection>
    ),
    photos: <ListingPhotosSection listing={listing} step={2} initialFace={initialFace} />,
  };

  return (
    <div className="flex flex-col gap-5">
      {tabs.length > 1 && <TabBar tabs={tabs} baseId={baseId} value={tab} onChange={open} />}
      {tabs.map(({ id }) => (
        <div key={id} role={tabs.length > 1 ? 'tabpanel' : undefined} id={`${baseId}-panel-${id}`} aria-labelledby={tabs.length > 1 ? `${baseId}-tab-${id}` : undefined} hidden={id !== tab}>
          {visited.includes(id) && content[id]}
        </div>
      ))}
    </div>
  );
};

'use client';

import { Home } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useApi } from '../../../hooks/useApi';
import { listingName } from '../../../lib/listingPhotos';
import type { ListingDto } from '../../../types/business/listings';
import { Checkbox } from '../../ui/Checkbox';
import { importLink, removeLink } from '../videoBox/boxActions';
import { patchDraft, readBox } from '../videoBox/boxStore';
import { useVideoBox } from '../videoBox/useVideoBox';

const photosLine = (count: number): string => `${count} ${count === 1 ? 'photo' : 'photos'} ready`;

const HomeRow = ({ cover, title, line, busy }: { cover?: string | null; title: string; line: string; busy: boolean }) => (
  <div className="flex items-center gap-3" role="status">
    <span className={`flex h-14 w-20 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-app-panel text-app-muted ${busy ? 'animate-pulse' : ''}`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {cover ? <img src={cover} alt="" className="h-full w-full object-cover" /> : <Home aria-hidden className="h-5 w-5" />}
    </span>
    <span className="min-w-0 flex-1">
      <span className="block truncate text-[15px] font-semibold text-app-ink">{title}</span>
      <span className="block text-[13px] text-app-muted">{line}</span>
    </span>
  </div>
);

const LandingHomeCard = ({ ws, listings }: { ws: string; listings: readonly ListingDto[] }) => {
  const box = useVideoBox(ws, listings, () => undefined);
  /** The link she took out by unchecking, to bring back when she checks again. */
  const [parked, setParked] = useState<string | null>(null);
  // A refresh while Zillow was answering keeps the link but loses the home. Asking again returns the same home.
  useEffect(() => {
    const { draft, link, linkError } = readBox(ws);
    if (draft.url && !draft.linkId && !link && !linkError) void importLink(ws, draft.url);
  }, [ws]);
  if (!parked && !box.linkBusy && !box.link && !box.linkError) return null;

  const confirm = (yes: boolean) => {
    if (!yes) {
      setParked(box.draft.url);
      return removeLink(ws);
    }
    if (!parked) return;
    setParked(null);
    patchDraft(ws, { url: parked });
    void importLink(ws, parked);
  };

  const cover = box.link?.rooms.find((r) => r.fromZillow)?.url;
  const row = parked
    ? { title: 'Your Zillow home', line: 'Check the box below to use this home.' }
    : box.linkBusy
      ? { title: 'Getting your home from Zillow…', line: 'It will be ready when you finish here.' }
      : box.link
        ? { title: listingName(box.link.label), line: photosLine(box.ready) }
        : { title: 'We could not get this home', line: `${box.linkError ?? ''} You can fix the link on the next screen.` };

  return (
    <div className="flex flex-col gap-3 rounded-2xl bg-app-sunken p-3 sm:p-4">
      <HomeRow {...row} cover={cover} busy={!parked && box.linkBusy} />
      {(parked !== null || !box.linkError) && (
        <Checkbox checked={parked === null} onChange={confirm} label={<span className="text-[14px] text-app-ink">I represent this property.</span>} />
      )}
    </div>
  );
};

/** The home from the link she typed on the homepage, fetched while she signs up. Nothing when she came without one. */
export const LandingHome = ({ ws }: { ws: string }) => {
  const { data } = useApi<{ listings: ListingDto[] }>('/api/app/listings', { cached: true });
  return data ? <LandingHomeCard ws={ws} listings={data.listings} /> : null;
};

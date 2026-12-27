'use client';

import { Home, Loader2, Plus, Search } from 'lucide-react';
import { useState } from 'react';
import { prefetchApi } from '../../../hooks/useApi';
import { listingName } from '../../../lib/listingPhotos';
import type { ListingDto } from '../../../types/business/listings';

type Props = {
  listings: ListingDto[];
  /** The property open on the right; null while she adds a new one. */
  value: string | null;
  onPick: (listingId: string) => void;
  onNew: () => void;
};

const Cover = ({ listing }: { listing: ListingDto }) => {
  const src = listing.rooms[0]?.url ?? listing.candidates[0]?.thumbUrl ?? null;
  return (
    <span className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-app-sunken text-app-muted">
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt="" loading="lazy" className="h-full w-full object-cover" />
      ) : listing.importStatus === 'fetching' ? (
        <Loader2 aria-hidden className="h-4 w-4 animate-spin" />
      ) : (
        <Home aria-hidden className="h-4 w-4" />
      )}
    </span>
  );
};

const detailOf = (l: ListingDto): string =>
  l.importStatus === 'fetching' ? 'Getting photos…' : l.importStatus === 'failed' ? 'Import failed' : (l.facts ?? `${l.rooms.length} photo${l.rooms.length === 1 ? '' : 's'}`);

/** A short list is faster to scan than to search. */
const SEARCH_FROM = 7;

/** Left panel of Listings › Properties: every property she manages, newest first. */
export const PropertyList = ({ listings, value, onPick, onNew }: Props) => {
  const [query, setQuery] = useState('');
  const text = query.trim().toLowerCase();
  const shown = text ? listings.filter((l) => `${listingName(l.label)} ${l.address ?? ''} ${l.city ?? ''}`.toLowerCase().includes(text)) : listings;
  return (
    <nav aria-label="Properties" className="flex flex-col gap-2 rounded-2xl border border-app-line bg-app-panel p-2 shadow-sm lg:max-h-[calc(100dvh-6.5rem)]">
      <button
        type="button"
        onClick={onNew}
        aria-pressed={value === null}
        className={`flex h-11 shrink-0 items-center gap-2 rounded-xl px-3 text-[14px] font-medium transition-colors duration-200 ${value === null ? 'bg-app-accent-soft text-app-accent' : 'text-app-ink hover:bg-app-sunken'}`}
      >
        <Plus aria-hidden className="h-4 w-4" /> New property
      </button>
      {listings.length >= SEARCH_FROM && (
        <label className="relative block shrink-0">
          <Search aria-hidden className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-app-muted" />
          <input
            type="search"
            aria-label="Find a property"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Find a property"
            className="h-11 w-full rounded-xl border border-app-line bg-app-panel pl-9 pr-3 text-[16px] text-app-ink placeholder:text-app-muted transition-colors duration-200 focus:border-app-accent focus:outline-none lg:text-[14px]"
          />
        </label>
      )}
      {shown.length === 0 && <p className="px-3 py-4 text-[13px] text-app-muted">No property matches “{query.trim()}”.</p>}
      <ul className="flex min-h-0 flex-col gap-0.5 lg:overflow-y-auto">
        {shown.map((l) => {
          const on = l.id === value;
          return (
            <li key={l.id}>
              <button
                type="button"
                onClick={() => onPick(l.id)}
                // The videos show first: ask for them while the finger is still on its way.
                onPointerEnter={() => l.importStatus === 'ready' && prefetchApi(`/api/app/listings/${l.id}/videos`)}
                aria-current={on ? 'page' : undefined}
                className={`flex w-full items-center gap-3 rounded-xl px-2 py-2 text-left transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-app-accent ${on ? 'bg-app-accent-soft' : 'hover:bg-app-sunken'}`}
              >
                <Cover listing={l} />
                <span className="min-w-0 flex-1">
                  <span className={`block truncate text-[14px] font-medium ${on ? 'text-app-accent' : 'text-app-ink'}`}>{listingName(l.label)}</span>
                  <span className="block truncate text-[12px] text-app-muted">{[l.statusLabel, detailOf(l)].filter(Boolean).join(' · ')}</span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </nav>
  );
};

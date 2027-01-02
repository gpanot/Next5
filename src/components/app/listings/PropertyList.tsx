'use client';

import { PanelLeftClose, PanelLeftOpen, Plus } from 'lucide-react';
import { useState } from 'react';
import { prefetchApi } from '../../../hooks/useApi';
import { listingName } from '../../../lib/listingPhotos';
import type { ListingDto } from '../../../types/business/listings';
import { PropertyCover } from './PropertyCover';
import { PropertySearch } from './PropertySearch';
import { PropertyViewSwitch } from './PropertyViewSwitch';
import { SEARCH_FROM, detailLine, searchProperties } from './propertyText';

type Props = {
  listings: ListingDto[];
  /** The property open on the right. */
  value: string;
  /** Folded to a strip of thumbnails. */
  collapsed: boolean;
  onToggle: () => void;
  onPick: (listingId: string) => void;
  onNew: () => void;
  onShowThumbnails: () => void;
};

const ICON_BUTTON = 'flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-app-muted transition-colors duration-200 hover:bg-app-sunken hover:text-app-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-app-accent';

const Row = ({ listing, on, collapsed, onPick }: { listing: ListingDto; on: boolean; collapsed: boolean; onPick: () => void }) => {
  const name = listingName(listing.label);
  return (
    <button
      type="button"
      onClick={onPick}
      // The videos show first: ask for them while the pointer is still on its way.
      onPointerEnter={() => listing.importStatus === 'ready' && prefetchApi(`/api/app/listings/${listing.id}/videos`)}
      aria-current={on ? 'page' : undefined}
      aria-label={collapsed ? name : undefined}
      title={collapsed ? name : undefined}
      className={`flex w-full items-center gap-3 rounded-xl text-left transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-app-accent ${collapsed ? 'justify-center p-1' : 'p-2'} ${on ? 'bg-app-accent-soft' : 'hover:bg-app-sunken'}`}
    >
      <PropertyCover listing={listing} className={`rounded-lg ${collapsed ? `h-9 w-9 ${on ? 'ring-2 ring-app-accent' : ''}` : 'h-12 w-12'}`} />
      {!collapsed && (
        <span className="min-w-0 flex-1">
          <span className={`block truncate text-[14px] font-medium ${on ? 'text-app-accent' : 'text-app-ink'}`}>{name}</span>
          <span className="block truncate text-[12px] text-app-muted">{detailLine(listing)}</span>
        </span>
      )}
    </button>
  );
};

/** Desktop only, beside an open property: every property she manages, newest first. Folds to thumbnails. */
export const PropertyList = ({ listings, value, collapsed, onToggle, onPick, onNew, onShowThumbnails }: Props) => {
  const [query, setQuery] = useState('');
  const shown = collapsed ? listings : searchProperties(listings, query);
  const ToggleIcon = collapsed ? PanelLeftOpen : PanelLeftClose;
  const toggleLabel = collapsed ? 'Show the property list' : 'Hide the property list';
  return (
    <nav aria-label="Properties" className="flex max-h-[calc(100dvh-6.5rem)] flex-col gap-2 rounded-2xl border border-app-line bg-app-panel p-2 shadow-sm">
      <div className={`flex shrink-0 gap-1 ${collapsed ? 'flex-col-reverse' : ''}`}>
        <button
          type="button"
          onClick={onNew}
          aria-label="New property"
          title={collapsed ? 'New property' : undefined}
          className={collapsed ? ICON_BUTTON : 'flex h-11 min-w-0 flex-1 items-center gap-2 whitespace-nowrap rounded-xl px-2 text-[14px] font-medium text-app-ink transition-colors duration-200 hover:bg-app-sunken focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-app-accent'}
        >
          <Plus aria-hidden className="h-4 w-4 shrink-0" /> {!collapsed && 'New property'}
        </button>
        {!collapsed && <PropertyViewSwitch value="list" onChange={onShowThumbnails} />}
        <button type="button" onClick={onToggle} aria-expanded={!collapsed} aria-label={toggleLabel} title={toggleLabel} className={ICON_BUTTON}>
          <ToggleIcon aria-hidden className="h-4.5 w-4.5" />
        </button>
      </div>
      {!collapsed && listings.length >= SEARCH_FROM && <PropertySearch value={query} onChange={setQuery} />}
      {shown.length === 0 && <p className="px-3 py-4 text-[13px] text-app-muted">No property matches “{query.trim()}”.</p>}
      <ul className={`flex min-h-0 flex-col gap-0.5 overflow-y-auto ${collapsed ? '[scrollbar-width:none]' : ''}`}>
        {shown.map((l) => <li key={l.id}><Row listing={l} on={l.id === value} collapsed={collapsed} onPick={() => onPick(l.id)} /></li>)}
      </ul>
    </nav>
  );
};

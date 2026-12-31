'use client';

import { prefetchApi } from '../../../hooks/useApi';
import { listingName } from '../../../lib/listingPhotos';
import type { ListingDto } from '../../../types/business/listings';
import { PropertyCardMenu } from './PropertyCardMenu';
import { PropertyCover } from './PropertyCover';
import { priceLine } from './propertyText';

type Props = { listings: ListingDto[]; onPick: (listingId: string) => void; onRefresh: () => void };

const PropertyCard = ({ listing, onPick, onRefresh }: { listing: ListingDto; onPick: () => void; onRefresh: () => void }) => (
  <li className="relative flex min-w-0 flex-col rounded-2xl border border-app-line bg-app-panel shadow-sm transition-shadow duration-200 hover:shadow-md">
    <PropertyCover listing={listing} className="aspect-[4/3] w-full rounded-t-2xl sm:aspect-[5/2] lg:aspect-[2/1]" />
    <div className="flex items-center gap-1 py-2 pl-3 pr-1 sm:pl-4">
      <button
        type="button"
        onClick={onPick}
        onPointerEnter={() => listing.importStatus === 'ready' && prefetchApi(`/api/app/listings/${listing.id}/videos`)}
        // The whole card opens the property; the menu sits above this layer.
        className="min-w-0 flex-1 text-left before:absolute before:inset-0 before:rounded-2xl before:content-[''] focus-visible:outline-none focus-visible:before:ring-2 focus-visible:before:ring-app-accent"
      >
        <span className="block truncate text-[14px] font-semibold text-app-ink">{listingName(listing.label)}</span>
        <span className="block truncate text-[13px] text-app-muted">{priceLine(listing)}</span>
      </button>
      <PropertyCardMenu listing={listing} onRemoved={onRefresh} />
    </div>
  </li>
);

/** Properties as photo cards: two in a row on phones, four on desktop. */
export const PropertyCards = ({ listings, onPick, onRefresh }: Props) => (
  <ul className="grid grid-cols-2 gap-3 sm:gap-5 xl:grid-cols-4">
    {listings.map((l) => <PropertyCard key={l.id} listing={l} onPick={() => onPick(l.id)} onRefresh={onRefresh} />)}
  </ul>
);

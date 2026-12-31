import { listingName } from '../../../lib/listingPhotos';
import type { ListingDto } from '../../../types/business/listings';

/** A short list is faster to scan than to search. */
export const SEARCH_FROM = 7;

const photoCount = (l: ListingDto): string => `${l.rooms.length} photo${l.rooms.length === 1 ? '' : 's'}`;

const importLine = (l: ListingDto): string | null =>
  l.importStatus === 'fetching' ? 'Getting photos…' : l.importStatus === 'failed' ? 'Import failed' : null;

/** "For sale · $7,500,000 · 5 bd · 5 ba" */
export const detailLine = (l: ListingDto): string => [l.statusLabel, importLine(l) ?? l.facts ?? photoCount(l)].filter(Boolean).join(' · ');

/** The short version for a card: "For sale · $7,500,000" */
export const priceLine = (l: ListingDto): string =>
  [l.statusLabel, importLine(l) ?? (l.priceUsd === null ? photoCount(l) : `$${l.priceUsd.toLocaleString('en-US')}`)].filter(Boolean).join(' · ');

export const searchProperties = (listings: ListingDto[], query: string): ListingDto[] => {
  const text = query.trim().toLowerCase();
  return text ? listings.filter((l) => `${listingName(l.label)} ${l.address ?? ''} ${l.city ?? ''}`.toLowerCase().includes(text)) : listings;
};

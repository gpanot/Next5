import type { Occasion } from '../../lib/listingOccasions';

/** A photo on a property that we can place her into. */
export type RoomDto = {
  id: string;
  label: string | null;
  /** A 360 px preview: every screen shows these photos as small tiles. */
  url: string | null;
  used: boolean;
  fromZillow: boolean;
  lowRes: boolean;
  /** A drone shot, bathroom or close-up: a hint that she may want to remove it. */
  weak: boolean;
};

/** One photo of an imported Zillow gallery, shown when she adds photos back from Zillow. */
export type CandidateDto = {
  id: string;
  thumbUrl: string;
  tag: string | null;
  tagLabel: string | null;
  /** Drone shots, bathrooms, close-ups: rarely work with a person in them. */
  weak: boolean;
  /** Already a photo of the property. */
  imported: boolean;
};

export type ListingImportStatus = 'fetching' | 'failed' | 'ready';

export type ListingDto = {
  id: string;
  label: string;
  visibleAiTag: boolean;
  createdAt: string;
  source: 'upload' | 'zillow';
  sourceUrl: string | null;
  importStatus: ListingImportStatus;
  importError: string | null;
  /** A "Refresh from Zillow" run is in flight. */
  syncing: boolean;
  address: string | null;
  /** Typed by her for uploaded homes; from the import for Zillow ones. */
  city: string | null;
  state: string | null;
  beds: number | null;
  baths: number | null;
  sqft: number | null;
  /** "$399,000 · 3 bd · 2 ba · 1,350 sqft" */
  facts: string | null;
  status: string | null;
  statusLabel: string | null;
  /** Asking price in whole dollars (Price drop prefills its "old price"). */
  priceUsd: number | null;
  /** Zillow open house times, wall-clock "YYYY-MM-DDTHH:mm" (Open house prefills its time). */
  openHouses: { start: string; end: string | null }[];
  /**
   * The occasion Create starts from, only when Zillow says it (just listed, open house…).
   * Null for uploaded homes and off-market ones: she picks.
   */
  occasion: Occasion | null;
  candidates: CandidateDto[];
  rooms: RoomDto[];
};

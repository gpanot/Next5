'use client';

import { useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { listingName } from '../../../lib/listingPhotos';
import type { ListingDto } from '../../../types/business/listings';
import { CreateSection } from './CreateSection';
import type { FaceChoice } from './InfluencerPicker';
import { ListingCreateTabs } from './ListingCreateTabs';
import { ListingPicker } from './ListingPicker';

type Props = {
  listings: ListingDto[];
  onRefresh: () => void;
  /** The property shown; null shows the "add a property" form. */
  listingId: string | null;
  onSelect: (listingId: string | null) => void;
};

/**
 * Realtors only: one property's page. The listing first, then tabs for what to make from it:
 * videos, slideshows, or photos of her inside the home.
 * Old deep links (?theme=, ?set=) just land here; ?influencerId= preselects the face for those photos.
 */
export const BrandCreateFlow = ({ listings, onRefresh, listingId, onSelect }: Props) => {
  const params = useSearchParams();
  const [imported, setImported] = useState<ListingDto | null>(null);
  const initialFace: FaceChoice | null = params.get('influencerId')
    ? { influencerId: params.get('influencerId'), photoId: params.get('photo') }
    : null;

  // The import's own copy covers the moment before the list refreshes.
  const listing = listings.find((l) => l.id === listingId) ?? (imported?.id === listingId ? imported : null);
  // Videos and slideshows need the photos: wait until a Zillow import has finished.
  const ready = listing?.importStatus === 'ready';

  const onAdded = (next: ListingDto) => {
    setImported(next);
    onRefresh();
    onSelect(next.id);
  };

  return (
    <div className="flex flex-col gap-5">
      <CreateSection step={1} title={listing ? listingName(listing.label) : 'Add a property'}>
        <ListingPicker listings={listing ? listings : []} value={listing?.id ?? null} onChange={onSelect} onRefresh={onRefresh} onAdded={onAdded} />
      </CreateSection>

      {listing && ready && <ListingCreateTabs key={listing.id} listing={listing} initialFace={initialFace} />}
    </div>
  );
};

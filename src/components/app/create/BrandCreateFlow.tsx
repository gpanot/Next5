'use client';

import { useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { listingName } from '../../../lib/listingPhotos';
import type { ListingDto } from '../../../types/business/listings';
import { SkeletonCard } from '../../ui/Skeleton';
import { useWorkspace } from '../shell/WorkspaceProvider';
import { VideoBox } from '../videoBox/VideoBox';
import { CreateSection } from './CreateSection';
import type { FaceChoice } from './InfluencerPicker';
import { ListingCreateTabs } from './ListingCreateTabs';
import { SelectedListing } from './SelectedListing';

type Props = {
  listings: ListingDto[];
  onRefresh: () => void;
  /** The property shown; null shows the video box. */
  listingId: string | null;
  onSelect: (listingId: string | null) => void;
};

/**
 * Realtors only: the video box, or one property's page. The listing first, then tabs for what to make from it:
 * videos, slideshows, or photos of her inside the home.
 * Old deep links (?theme=, ?set=) just land here; ?influencerId= preselects the face for those photos.
 */
export const BrandCreateFlow = ({ listings, onRefresh, listingId, onSelect }: Props) => {
  const params = useSearchParams();
  const workspaceId = useWorkspace().me?.workspace?.id;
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

  const onStarted = (id: string) => {
    onRefresh();
    onSelect(id);
  };

  if (!listing) {
    return workspaceId ? <VideoBox key={workspaceId} workspaceId={workspaceId} listings={listings} onRefresh={onRefresh} onStarted={onStarted} /> : <SkeletonCard />;
  }

  return (
    <div className="flex flex-col gap-5">
      <CreateSection step={1} title={listingName(listing.label)}>
        <SelectedListing key={listing.id} listing={listing} onRefresh={onRefresh} onAdded={onAdded} onRemoved={() => onSelect(null)} />
      </CreateSection>

      {ready && <ListingCreateTabs key={listing.id} listing={listing} initialFace={initialFace} />}
    </div>
  );
};

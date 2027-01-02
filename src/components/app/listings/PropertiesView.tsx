'use client';

import { ChevronLeft } from 'lucide-react';
import { useSearchParams } from 'next/navigation';
import { useCallback, useState } from 'react';
import { useApi } from '../../../hooks/useApi';
import { useListingImport } from '../../../hooks/useListingImport';
import { useShallowPush } from '../../../hooks/useShallowPush';
import { propertyListStore } from '../../../lib/localStore';
import type { ListingDto } from '../../../types/business/listings';
import { ErrorState } from '../../ui/ErrorState';
import { SkeletonCard } from '../../ui/Skeleton';
import { BrandCreateFlow } from '../create/BrandCreateFlow';
import { AllProperties } from './AllProperties';
import { PropertyList } from './PropertyList';
import { YourProperties } from './YourProperties';

const NEW = 'new';
/** Every property as a card (the thumbnails view). */
const LIST = 'list';

/** Same breakpoint as the list beside an open property (lg). */
const hasSideList = () => window.matchMedia('(min-width: 1024px)').matches;

/** ?listing= drives the page, so the back button and shared links land on the same property. */
const useListingParam = () => {
  const params = useSearchParams();
  const push = useShallowPush();
  const set = useCallback(
    (value: string | null) => push((next) => (value ? next.set('listing', value) : next.delete('listing'))),
    [push],
  );
  return { value: params.get('listing'), set };
};

const LoadingProperties = () => (
  <div className="flex flex-col gap-8" role="status" aria-label="Loading your properties">
    <div className="mx-auto w-full max-w-4xl"><SkeletonCard /></div>
    <div className="grid grid-cols-2 gap-3 sm:gap-5 xl:grid-cols-4"><SkeletonCard /><SkeletonCard /><SkeletonCard /><SkeletonCard /></div>
  </div>
);

/**
 * Listings › Properties. ?listing= picks the screen: the video box with her latest properties under it, every
 * property, or one open property with a foldable list beside it (desktop) or a way back to the list (phones).
 */
export const PropertiesView = () => {
  const { data, error, loading, refresh } = useApi<{ listings: ListingDto[] }>('/api/app/listings', { cached: true });
  const { value: param, set } = useListingParam();
  const collapsed = propertyListStore.useValue() === 'closed';
  const listings = data?.listings ?? [];
  // The property open before the thumbnails, so the list view comes back to it.
  const [lastOpen, setLastOpen] = useState<string | null>(null);
  // An open property follows its own import. The cards follow theirs here, whoever started it (another tab, the chat).
  useListingImport(listings.find((l) => l.importStatus === 'fetching' && l.id !== param) ?? null, refresh);

  const showList = () => {
    const open = listings.find((l) => l.id === lastOpen) ?? listings[0];
    propertyListStore.set(null);
    if (open) set(open.id);
  };
  const showThumbnails = () => {
    setLastOpen(param);
    set(LIST);
  };
  // Phones have no list beside the property: they get the cards.
  const viewAll = () => (hasSideList() ? showList() : set(LIST));

  if (loading && !data) return <LoadingProperties />;
  if (error && !data) return <ErrorState message={error} onRetry={refresh} />;
  if (param === LIST && listings.length > 0) return <AllProperties listings={listings} onPick={set} onNew={() => set(NEW)} onRefresh={refresh} onShowList={showList} />;

  const picked = param === null || param === NEW || param === LIST ? null : param;
  const columns = !picked ? '' : collapsed ? 'lg:grid-cols-[62px_minmax(0,1fr)]' : 'lg:grid-cols-[280px_minmax(0,1fr)] 2xl:grid-cols-[320px_minmax(0,1fr)]';

  // Same tree with or without properties, so the first upload does not reset the box.
  return (
    <div className={`grid grid-cols-1 items-start gap-5 ${columns}`}>
      {picked && (
        <div className="hidden lg:sticky lg:top-20 lg:block">
          <PropertyList listings={listings} value={picked} collapsed={collapsed} onToggle={() => propertyListStore.set(collapsed ? null : 'closed')} onPick={set} onNew={() => set(NEW)} onShowThumbnails={showThumbnails} />
        </div>
      )}
      <div className="flex min-w-0 flex-col gap-3">
        {picked && (
          <button
            type="button"
            onClick={() => set(LIST)}
            className="flex h-11 w-fit items-center gap-1 rounded-lg pr-2 text-[14px] font-medium text-app-muted transition-colors duration-200 hover:text-app-ink lg:hidden"
          >
            <ChevronLeft aria-hidden className="h-4 w-4" /> All properties
          </button>
        )}
        <BrandCreateFlow listings={listings} onRefresh={refresh} listingId={picked} onSelect={(id) => set(id ?? NEW)} />
        {!picked && listings.length > 0 && <YourProperties listings={listings} onPick={set} onViewAll={viewAll} onRefresh={refresh} />}
      </div>
    </div>
  );
};

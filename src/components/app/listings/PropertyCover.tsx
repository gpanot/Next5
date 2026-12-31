'use client';

import { Home, Loader2 } from 'lucide-react';
import type { ListingDto } from '../../../types/business/listings';

type Props = {
  listing: ListingDto;
  /** Size and corners. */
  className: string;
};

/** A property's first photo, or an icon while there is none. */
export const PropertyCover = ({ listing, className }: Props) => {
  const src = listing.rooms[0]?.url ?? listing.candidates[0]?.thumbUrl ?? null;
  return (
    <span className={`flex shrink-0 items-center justify-center overflow-hidden bg-app-sunken text-app-muted ${className}`}>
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

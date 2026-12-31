'use client';

import { ArrowRight } from 'lucide-react';
import type { ListingDto } from '../../../types/business/listings';
import { PropertyCards } from './PropertyCards';

type Props = { listings: ListingDto[]; onPick: (listingId: string) => void; onViewAll: () => void; onRefresh: () => void };

const SHOWN = 4;

/** Under the video box: her latest properties. */
export const YourProperties = ({ listings, onPick, onViewAll, onRefresh }: Props) => (
  <section aria-labelledby="your-properties" className="flex flex-col gap-4 border-t border-app-line pt-6 sm:pt-8">
    <header className="flex min-h-11 items-center justify-between gap-3">
      <h2 id="your-properties" className="text-[18px] font-semibold text-app-ink sm:text-[20px]">Your Properties</h2>
      {listings.length > SHOWN && (
        <button type="button" onClick={onViewAll} className="flex h-11 items-center gap-1.5 rounded-lg px-2 text-[14px] font-medium text-app-accent transition-colors duration-200 hover:text-app-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-app-accent">
          View all <ArrowRight aria-hidden className="h-4 w-4" />
        </button>
      )}
    </header>
    <PropertyCards listings={listings.slice(0, SHOWN)} onPick={onPick} onRefresh={onRefresh} />
  </section>
);

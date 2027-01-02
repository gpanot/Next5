'use client';

import { Plus } from 'lucide-react';
import { useState } from 'react';
import type { ListingDto } from '../../../types/business/listings';
import { AppButton } from '../../ui/AppButton';
import { PropertyCards } from './PropertyCards';
import { PropertySearch } from './PropertySearch';
import { PropertyViewSwitch } from './PropertyViewSwitch';
import { SEARCH_FROM, searchProperties } from './propertyText';

type Props = { listings: ListingDto[]; onPick: (listingId: string) => void; onNew: () => void; onRefresh: () => void; onShowList: () => void };

/** The thumbnails view: every property as a card, newest first. Desktop can switch to the list beside an open property. */
export const AllProperties = ({ listings, onPick, onNew, onRefresh, onShowList }: Props) => {
  const [query, setQuery] = useState('');
  const shown = searchProperties(listings, query);
  return (
    <section aria-labelledby="all-properties" className="flex flex-col gap-4">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="all-properties" className="text-[18px] font-semibold text-app-ink sm:text-[20px]">Your Properties</h2>
        <AppButton className="h-11 sm:order-last" iconLeft={<Plus className="h-4 w-4" />} onClick={onNew}>New property</AppButton>
        {listings.length >= SEARCH_FROM && <PropertySearch value={query} onChange={setQuery} className="w-full sm:ml-auto sm:w-72" />}
        <PropertyViewSwitch value="thumbnails" onChange={onShowList} className={`hidden lg:flex ${listings.length >= SEARCH_FROM ? '' : 'ml-auto'}`} />
      </header>
      {shown.length === 0
        ? <p className="py-10 text-center text-[14px] text-app-muted">No property matches “{query.trim()}”.</p>
        : <PropertyCards listings={shown} onPick={onPick} onRefresh={onRefresh} />}
    </section>
  );
};

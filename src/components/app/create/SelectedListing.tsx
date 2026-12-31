'use client';

import { useState } from 'react';
import type { ListingDto } from '../../../types/business/listings';
import { PropertyPanel } from '../listings/PropertyPanel';
import { ZillowImportSheet } from '../listings/ZillowImportSheet';

type Props = {
  listing: ListingDto;
  onRefresh: () => void;
  /** More photos came in from Zillow. */
  onAdded: (listing: ListingDto) => void;
  onRemoved: () => void;
};

/** Realtors only: the open property and its photos (docs/business-studios/12-listing-mode-plan.md). */
export const SelectedListing = ({ listing, onRefresh, onAdded, onRemoved }: Props) => {
  const [resuming, setResuming] = useState(false);
  return (
    <>
      <PropertyPanel listing={listing} onRefresh={onRefresh} onAddFromZillow={() => setResuming(true)} onRemoved={onRemoved} />
      {resuming && (
        <ZillowImportSheet
          resume={listing}
          onClose={() => setResuming(false)}
          onDone={(done) => {
            setResuming(false);
            onAdded(done);
          }}
        />
      )}
    </>
  );
};

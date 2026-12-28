'use client';

import { useState } from 'react';
import type { ListingPhotoDto } from '../../../../types/business/batches';
import { RedoDialog } from '../../batches/RedoDialog';
import { ResultTile } from '../../batches/ResultTile';
import { useBatchActions } from '../../batches/useBatchActions';
import type { ListingPhotos } from './useListingPhotos';

type Props = {
  photo: ListingPhotoDto;
  index: number;
  made: ListingPhotos;
  notify: (message: string, tone?: 'success' | 'error') => void;
  onOpen: () => void;
  onArchived: (archived: boolean) => void;
};

/** One photo of the property, with the same actions as on its batch page. */
export const ListingPhotoTile = ({ photo, index, made, notify, onOpen, onArchived }: Props) => {
  const actions = useBatchActions({ id: photo.batchId, name: photo.batchName }, made.patchPhoto, made.refresh, notify);
  const [redoOpen, setRedoOpen] = useState(false);

  return (
    <>
      <ResultTile
        item={photo}
        alt={`${photo.batchName} — photo ${index + 1}`}
        selecting={false}
        selected={false}
        onToggleSelect={() => undefined}
        onOpen={onOpen}
        onFavorite={() => void actions.favorite(photo)}
        onDownload={() => void actions.download(photo, index)}
        // A failed photo retries straight away on the fallback model; a ready one asks what to fix.
        onRedo={() => (photo.status === 'failed' ? void actions.redo(photo, 'other', '') : setRedoOpen(true))}
        onArchive={() => void actions.archive(photo, onArchived)}
        onCalendar={() => void actions.toggleCalendar(photo)}
        calendarBusy={actions.calendarBusy === photo.id}
      />
      {redoOpen && (
        <RedoDialog
          item={photo}
          product="brand"
          highRes={photo.highRes}
          onClose={() => setRedoOpen(false)}
          onConfirm={async (reason, note) => {
            await actions.redo(photo, reason, note);
            setRedoOpen(false);
          }}
        />
      )}
    </>
  );
};

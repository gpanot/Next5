'use client';

import { Images } from 'lucide-react';
import { useState } from 'react';
import { useToast } from '../../../../hooks/useToast';
import { downloadPhoto } from '../../../../lib/apiClient';
import type { ListingPhotoDto } from '../../../../types/business/batches';
import { ErrorState } from '../../../ui/ErrorState';
import { ToastContainer } from '../../../ui/Toast';
import { PhotoFeedViewer } from '../../photos/PhotoFeedViewer';
import { PostKitPanel } from '../../postKit/PostKitPanel';
import { useWorkspace } from '../../shell/WorkspaceProvider';
import { CARD_GRID } from '../cardGrid';
import { ListingPhotoTile } from './ListingPhotoTile';
import type { ListingPhotos } from './useListingPhotos';

const Skeleton = () => (
  <div className={CARD_GRID}>{[0, 1, 2].map((i) => <div key={i} className="aspect-[9/16] animate-pulse rounded-2xl bg-app-sunken" />)}</div>
);

const Empty = () => (
  <div className="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-app-line p-8 text-center text-[14px] text-app-muted">
    <Images aria-hidden className="h-6 w-6" /> Photos you make of this home show up here.
  </div>
);

/** Photos tab of a property: everything made for this home, newest first. */
export const YourListingPhotos = ({ made }: { made: ListingPhotos }) => {
  const { me } = useWorkspace();
  const { toasts, toast, dismiss } = useToast();
  // The photos on show are fixed when the viewer opens, so one that finishes meanwhile does not move the feed.
  const [viewer, setViewer] = useState<{ ids: string[]; start: number } | null>(null);
  const [saving, setSaving] = useState(false);
  // Archived photos disappear at once; the next load no longer returns them.
  const [archived, setArchived] = useState<ReadonlySet<string>>(new Set());

  const photos = made.photos?.filter((p) => !archived.has(p.id)) ?? null;
  const viewed = (viewer?.ids ?? []).map((id) => photos?.find((p) => p.id === id)).filter((p): p is ListingPhotoDto => Boolean(p));

  const open = (id: string) => {
    const ids = (photos ?? []).filter((p) => p.status === 'ready' && p.url).map((p) => p.id);
    setViewer({ ids, start: Math.max(0, ids.indexOf(id)) });
  };

  const setGone = (id: string, gone: boolean) => setArchived((prev) => {
    const next = new Set(prev);
    if (gone) next.add(id); else next.delete(id);
    return next;
  });

  const download = async (photo: ListingPhotoDto, index: number) => {
    setSaving(true);
    await downloadPhoto(photo.batchId, photo.id, `${photo.batchName.replace(/[^a-z0-9]+/gi, '-')}-${index + 1}.jpg`).catch(() => toast('Download failed.', 'error'));
    setSaving(false);
  };

  return (
    <section aria-labelledby="your-listing-photos" className="flex flex-col gap-4 rounded-2xl border border-app-line bg-app-panel p-5 sm:p-6">
      <header>
        <h2 id="your-listing-photos" className="text-[17px] font-semibold text-app-ink">Your Photos</h2>
        <p className="text-[13px] text-app-muted" aria-live="polite">
          {made.making > 0 ? `Making ${made.making} photo${made.making === 1 ? '' : 's'}. You can leave this page; it keeps going.` : 'Every photo made for this home.'}
        </p>
      </header>
      {!photos && (made.error ? <ErrorState message={made.error} onRetry={() => void made.refresh()} /> : <Skeleton />)}
      {photos && made.error && (
        <p role="alert" className="text-[13px] text-app-danger">
          {made.error} <button type="button" onClick={() => void made.refresh()} className="font-medium underline underline-offset-2">Try again</button>
        </p>
      )}
      {photos?.length === 0 && <Empty />}
      {photos && photos.length > 0 && (
        <div className={`${CARD_GRID} items-start`}>
          {photos.map((photo, index) => (
            <ListingPhotoTile
              key={photo.id}
              photo={photo}
              index={index}
              made={made}
              notify={toast}
              onOpen={() => open(photo.id)}
              onArchived={(gone) => setGone(photo.id, gone)}
            />
          ))}
        </div>
      )}
      {viewer && viewed.length > 0 && (
        <PhotoFeedViewer
          photos={viewed}
          startIndex={viewer.start}
          alt={(photo) => `${photo.batchName} — photo`}
          onClose={() => setViewer(null)}
          onDownload={(photo, index) => void download(photo, index)}
          downloading={saving}
          details={(photo) => (
            <PostKitPanel key={photo.id} item={photo} product="brand" variant="plain" allowed={Boolean(me?.plan?.postKit)} onGenerated={(kit) => made.patchPhoto(photo.id, { postKit: kit })} onCopied={(what) => toast(`${what} copied`)} />
          )}
        />
      )}
      <ToastContainer toasts={toasts} onDismiss={dismiss} />
    </section>
  );
};

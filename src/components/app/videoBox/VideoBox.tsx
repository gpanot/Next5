'use client';

import { Play, Zap } from 'lucide-react';
import { useState } from 'react';
import { parseZillowUrl } from '../../../lib/listingPhotos';
import type { ListingDto } from '../../../types/business/listings';
import { AppButton } from '../../ui/AppButton';
import { Checkbox } from '../../ui/Checkbox';
import { addPhotos, importLink, joinHomes, movePhoto, removeLink, removePhoto, retryPhoto } from './boxActions';
import { clearBox, patchDraft, writeBox } from './boxStore';
import { LinkRow } from './LinkRow';
import { PhotosRow } from './PhotosRow';
import { usePageDrop } from './usePageDrop';
import { useVideoBox } from './useVideoBox';
import { VideoOptionsDialog } from './VideoOptionsDialog';

type Props = {
  workspaceId: string;
  listings: readonly ListingDto[];
  onRefresh: () => void;
  /** The video started: show the home it is made for. */
  onStarted: (listingId: string) => void;
};

/** A realtor's home: one box that takes a Zillow link, her own photos, or both, and makes a video. */
export const VideoBox = ({ workspaceId: ws, listings, onRefresh, onStarted }: Props) => {
  const box = useVideoBox(ws, listings, onRefresh);
  const [attest, setAttest] = useState(true);
  const [choosing, setChoosing] = useState(false);
  const add = (files: File[]) => { if (attest && files.length > 0) addPhotos(ws, files); };
  const over = usePageDrop(add);

  const setUrl = (url: string) => {
    writeBox(ws, { linkError: null, draft: { ...box.draft, url } });
    if (attest && parseZillowUrl(url)) void importLink(ws, url);
  };
  const confirm = (yes: boolean) => {
    setAttest(yes);
    if (yes && !box.link && !box.linkError && parseZillowUrl(box.draft.url)) void importLink(ws, box.draft.url);
  };

  return (
    <section aria-labelledby="video-box-title" className="mx-auto flex w-full max-w-3xl flex-col gap-5 py-2 sm:py-10">
      <header className="flex flex-col gap-2">
        <h2 id="video-box-title" className="text-balance text-[30px] font-semibold leading-[1.1] tracking-tight text-app-ink sm:text-[44px]">Create your next real estate video</h2>
        <p className="text-[16px] text-app-muted sm:text-[18px]">Paste a Zillow link or add your photos.</p>
      </header>

      <div className={`rounded-2xl border bg-app-panel shadow-sm transition-colors duration-200 ${over ? 'border-app-accent bg-app-accent-soft ring-2 ring-app-accent' : 'border-app-line'}`}>
        <LinkRow
          url={box.draft.url}
          link={box.link}
          busy={box.linkBusy}
          error={box.linkError}
          disabled={!attest}
          onUrl={setUrl}
          onRetry={() => void importLink(ws, box.draft.url)}
          onRemove={() => removeLink(ws)}
        />
        <div className="flex items-center gap-3 px-5 text-[12px] text-app-muted" aria-hidden>
          <span className="h-px flex-1 bg-app-line" />{box.link || box.linkBusy ? 'and' : 'or'}<span className="h-px flex-1 bg-app-line" />
        </div>
        <PhotosRow
          box={box}
          disabled={!attest}
          onAdd={add}
          onRemove={(id) => void removePhoto(ws, id)}
          onRetry={(id) => retryPhoto(ws, id)}
          onMove={(id, overId) => movePhoto(ws, id, overId)}
          onAddress={(address) => patchDraft(ws, { address })}
          onJoin={() => void joinHomes(ws)}
        />
      </div>

      <Checkbox checked={attest} onChange={confirm} className="min-h-6" label={attest ? 'I represent this property.' : 'I represent this property. Check this to add a link or photos.'} />

      <div className="flex flex-col items-stretch gap-3 sm:flex-row sm:items-center">
        <AppButton size="lg" className="w-full sm:w-auto sm:px-8" disabled={!attest || !box.canMake} iconLeft={<Play className="h-4 w-4" />} onClick={() => setChoosing(true)}>Make my video</AppButton>
        <p className="flex items-center justify-center gap-1.5 text-[13px] text-app-muted"><Zap aria-hidden className="h-4 w-4 text-app-accent" /> Usually takes a few minutes</p>
      </div>

      {choosing && (
        <VideoOptionsDialog
          ws={ws}
          photos={box.ready}
          sorted={box.draft.sorted}
          onClose={() => setChoosing(false)}
          onStarted={(listingId) => {
            setChoosing(false);
            clearBox(ws);
            onStarted(listingId);
          }}
        />
      )}
    </section>
  );
};

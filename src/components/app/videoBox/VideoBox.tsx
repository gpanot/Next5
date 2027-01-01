'use client';

import { Play } from 'lucide-react';
import { useState } from 'react';
import { parseZillowUrl } from '../../../lib/listingPhotos';
import type { ListingDto } from '../../../types/business/listings';
import { AppButton } from '../../ui/AppButton';
import { Checkbox } from '../../ui/Checkbox';
import { WaitQuestions } from '../create/proVideos/WaitQuestions';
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
  const attest = box.draft.represents;
  /** The video options are open: by the button, or by themselves after the questions. */
  const [choosing, setChoosing] = useState<'button' | 'questions' | null>(null);
  // The questions are done: the video options open by themselves, as soon as the photos are in.
  const [upNext, setUpNext] = useState(false);
  if (upNext && attest && box.canMake) {
    setUpNext(false);
    setChoosing('questions');
  }
  const add = (files: File[]) => { if (attest && files.length > 0) addPhotos(ws, files); };
  const over = usePageDrop(add);

  const setUrl = (url: string) => {
    writeBox(ws, { linkError: null, draft: { ...box.draft, url } });
    if (attest && parseZillowUrl(url)) void importLink(ws, url);
  };
  const confirm = (yes: boolean) => {
    patchDraft(ws, { represents: yes });
    if (yes && !box.link && !box.linkError && parseZillowUrl(box.draft.url)) void importLink(ws, box.draft.url);
  };

  return (
    <section aria-labelledby="video-box-title" className="mx-auto flex w-full max-w-4xl flex-col gap-6 py-4 sm:py-12">
      <header className="flex flex-col gap-3">
        <h2 id="video-box-title" className="text-[32px] font-semibold leading-[1.1] tracking-tight text-app-ink sm:text-[48px]">Create your next<br />real estate video</h2>
        <p className="text-[16px] text-app-muted sm:text-[20px]">Paste a Zillow link and let Next5 do the rest.</p>
      </header>

      {/* On phones the button comes last, after the photos. */}
      <div className="grid grid-cols-1 items-start gap-3 sm:grid-cols-[minmax(0,1fr)_auto]">
        <div className={`min-w-0 rounded-2xl border bg-app-panel shadow-sm transition duration-200 has-[input:focus-visible]:border-app-accent has-[input:focus-visible]:ring-3 has-[input:focus-visible]:ring-app-accent/25 ${over ? 'border-app-accent bg-app-accent-soft ring-2 ring-app-accent' : 'border-app-line'}`}>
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
        </div>
        <AppButton size="lg" className="order-last min-h-14 sm:order-none sm:min-h-[70px] sm:px-8 sm:text-[16px]" disabled={!attest || !box.canMake} iconLeft={<Play className="h-4 w-4" />} onClick={() => setChoosing('button')}>Make my video</AppButton>
        <div className="min-w-0 sm:col-span-2">
          <PhotosRow
            box={box}
            disabled={!attest}
            onAdd={add}
            onRemove={(id) => void removePhoto(ws, id)}
            onRetry={(id) => retryPhoto(ws, id)}
            onMove={(id, overId) => movePhoto(ws, id, overId)}
            onAddress={(address) => patchDraft(ws, { address })}
            onJoin={() => void joinHomes(ws)}
            confirm={<Checkbox checked={attest} onChange={confirm} center className="min-h-11 max-sm:gap-2" label={<span className="text-[13px] sm:text-[14px]">{attest ? 'I represent this property.' : 'I represent this property. Check this to add a link or photos.'}</span>} />}
          />
        </div>
      </div>

      {/* A home in the box counts too, so a reload does not skip what is left. So does one another tab is getting. */}
      <WaitQuestions waiting={box.linkBusy || box.link !== null || listings.some((l) => l.importStatus === 'fetching')} onDone={() => setUpNext(true)} />

      {choosing && (
        <VideoOptionsDialog
          ws={ws}
          photos={box.ready}
          sorted={box.draft.sorted}
          lastStep={choosing === 'questions'}
          onClose={() => setChoosing(null)}
          onStarted={(listingId) => {
            setChoosing(null);
            clearBox(ws);
            onStarted(listingId);
          }}
        />
      )}
    </section>
  );
};

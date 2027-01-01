'use client';

import { Clapperboard, Clock } from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';
import { PRO_CREDITS, PRO_MIN_PHOTOS, creditsLabel, maxProPhotos } from '../../../../lib/proVideo';
import type { ListingDto } from '../../../../types/business/listings';
import { AppButton } from '../../../ui/AppButton';
import { ErrorState } from '../../../ui/ErrorState';
import { isVideoBusy } from '../../listingVideos/presets';
import { PresetPreviewDialog } from '../../listingVideos/PresetPreviewDialog';
import { CreateSection } from '../CreateSection';
import { StartError } from '../StartError';
import { AddPhotosDialog } from './AddPhotosDialog';
import { BatchCard } from './BatchCard';
import { PromptTabs } from './PromptTabs';
import { ProSettings } from './ProSettings';
import { ProVideoList } from './ProVideoList';
import { SuggestButton } from './SuggestButton';
import { prepareSets, useProDraft } from './useProDraft';
import { useProPrompts } from './useProPrompts';
import { useProVideos } from './useProVideos';
import { WaitQuestions } from './WaitQuestions';

/** "about 3 min 20 s" */
const timeLabel = (ms: number): string => {
  const total = Math.max(1, Math.round(ms / 1000));
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  return [minutes > 0 ? `${minutes} min` : null, seconds > 0 ? `${seconds} s` : null].filter(Boolean).join(' ');
};

const BatchSkeleton = () => (
  <div className="flex flex-col gap-3" aria-hidden>
    {[0, 1, 2].map((i) => <div key={i} className="h-44 animate-pulse rounded-2xl bg-app-sunken" />)}
  </div>
);

/** Pro Videos tab: format and length, then pick one of the suggested photo sets, then make the video with Muse. */
export const ProVideosPanel = ({ listing }: { listing: ListingDto }) => {
  const group = useId();
  const list = useRef<HTMLDivElement>(null);
  const [previewing, setPreviewing] = useState(false);
  const [addingTo, setAddingTo] = useState<number | null>(null);
  const pro = useProVideos(listing.id);
  const sets = useProDraft(listing.id);
  const { aspect, duration } = sets;
  const suggested = sets.batches.length > 0;
  const prompts = useProPrompts();
  useEffect(() => void prepareSets(listing), [listing]);

  const max = maxProPhotos(duration);
  // A photo she removed from the home since the suggestion no longer counts.
  const liveIds = (ids: string[]) => ids.filter((id) => listing.rooms.some((r) => r.id === id));
  const photoIds = liveIds(sets.batches[sets.picked]?.photoIds ?? []);
  const canMake = photoIds.length >= PRO_MIN_PHOTOS && photoIds.length <= max && prompts.text.trim().length > 0;
  const average = pro.averageMs?.[duration] ?? null;
  const adding = addingTo === null ? null : liveIds(sets.batches[addingTo]?.photoIds ?? []);

  const making = pro.videos.some(isVideoBusy);
  const shown = useRef(false);
  // Home sends her here right after "Make my video": open on the progress, not on the form above it.
  // Saved photo sets show up above the video, so wait for them.
  useEffect(() => {
    if (!making || !sets.synced || shown.current) return;
    shown.current = true;
    list.current?.scrollIntoView({ block: 'start' });
  }, [making, sets.synced]);

  const make = async () => {
    if (await pro.start({ photoIds, duration, aspect, prompt: prompts.text })) list.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div className="flex flex-col gap-5">
      <CreateSection step={2} title="Create a Pro Video" sub="AI turns your photos into a moving, cinematic tour with sound.">
        <ProSettings
          aspect={aspect}
          duration={duration}
          suggested={suggested}
          suggesting={sets.suggesting}
          onAspect={(next) => sets.set({ aspect: next })}
          onDuration={(next) => sets.set({ duration: next })}
          onPreview={() => setPreviewing(true)}
          onSuggest={sets.suggest}
        />
        {sets.error && !suggested && <StartError message={sets.error} noCredits={false} />}
      </CreateSection>

      {(sets.suggesting || suggested) && (
        <CreateSection step={3} title="Pick your photos" sub="Choose a set. Remove or add photos before you make the video.">
          {suggested && (
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
              <SuggestButton again suggesting={sets.suggesting} onSuggest={sets.suggest} />
              <span className="text-[13px] text-app-muted">Want other photos? Get new sets.</span>
            </div>
          )}
          {sets.error && suggested && <StartError message={sets.error} noCredits={false} />}
          {sets.suggesting ? <BatchSkeleton /> : (
            <>
              {!sets.checked && <p className="text-[13px] text-app-muted">The AI could not check the photos this time. Start from these, or press “Suggest photos”.</p>}
              <div role="radiogroup" aria-label="Photo sets" className="flex flex-col gap-3">
                {sets.batches.map((batch, i) => (
                  <BatchCard
                    key={i}
                    batch={batch}
                    rooms={listing.rooms}
                    max={max}
                    group={group}
                    picked={i === sets.picked}
                    onPick={() => sets.setPicked(i)}
                    onRemove={(id) => sets.setPhotos(i, batch.photoIds.filter((p) => p !== id))}
                    onAdd={() => { sets.setPicked(i); setAddingTo(i); }}
                  />
                ))}
              </div>
            </>
          )}
          {/* She can write while the AI is still looking at the photos. */}
          <PromptTabs prompts={prompts} />
          {!sets.suggesting && (
            <>
              {pro.problem && <StartError {...pro.problem} />}
              <div className="flex flex-wrap items-center gap-3">
                <AppButton size="lg" loading={pro.starting} disabled={!canMake} onClick={() => void make()} iconLeft={<Clapperboard aria-hidden className="h-4 w-4" />}>
                  Make this video · {creditsLabel(PRO_CREDITS[duration])}
                </AppButton>
                <span className="inline-flex items-center gap-1.5 text-[13px] text-app-muted">
                  <Clock aria-hidden className="h-4 w-4" />
                  {average ? `Takes ${timeLabel(average)} on average` : 'Usually takes a few minutes'}
                </span>
              </div>
              {photoIds.length < PRO_MIN_PHOTOS && <p className="text-[13px] text-app-muted">Pick at least {PRO_MIN_PHOTOS} photos.</p>}
              {!prompts.text.trim() && <p className="text-[13px] text-app-muted">Write a prompt, or pick another prompt tab.</p>}
            </>
          )}
        </CreateSection>
      )}

      {pro.loadError && pro.videos.length === 0 && <ErrorState message={pro.loadError} onRetry={pro.refresh} />}
      <div ref={list} className="flex scroll-mt-20 flex-col gap-5 empty:hidden">
        {pro.videos.length > 0 && <ProVideoList videos={pro.videos} averageMs={pro.averageMs} failed={pro.failed} onRefresh={pro.refresh} />}
        <WaitQuestions waiting={making} />
      </div>

      {adding && addingTo !== null && (
        <AddPhotosDialog
          rooms={listing.rooms.filter((r) => !adding.includes(r.id))}
          space={max - adding.length}
          onAdd={(ids) => { sets.setPhotos(addingTo, [...adding, ...ids]); setAddingTo(null); }}
          onClose={() => setAddingTo(null)}
        />
      )}
      <PresetPreviewDialog preset={previewing ? 'pro' : null} name="Pro Video" line="20 seconds, 16:9, made from listing photos." onClose={() => setPreviewing(false)} />
    </div>
  );
};

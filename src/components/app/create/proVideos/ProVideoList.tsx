'use client';

import { useState } from 'react';
import { PRO_CREDITS, creditsLabel, isProDuration } from '../../../../lib/proVideo';
import type { ListingVideoDto } from '../../../../types/business/listingVideos';
import type { ProAverages, ProVideoDto } from '../../../../types/business/proVideos';
import { DownloadLink, VideoFrame } from '../../listingVideos/VideoFrame';
import { isVideoBusy } from '../../listingVideos/presets';
import { VideoCaptionButton } from '../../postKit/VideoCaptionButton';
import { CalendarCta } from '../calendar/CalendarCta';
import { ListingCalendarSheet, type CalendarTarget } from '../calendar/ListingCalendarSheet';
import { StartError } from '../StartError';
import { RemoveFailedButton, RetryButton } from './FailedVideoActions';
import { PromptDialog } from './PromptDialog';
import type { FailedActions } from './useProVideos';

type Props = { videos: ProVideoDto[]; averageMs: ProAverages | null; failed: FailedActions; onRefresh: () => void };

const expectedOf = (video: ListingVideoDto, averageMs: ProAverages | null): number | undefined =>
  (video.durationS === 10 || video.durationS === 20 ? averageMs?.[video.durationS] : null) ?? undefined;

const priceOf = ({ durationS }: ListingVideoDto): string => creditsLabel(PRO_CREDITS[isProDuration(durationS) ? durationS : 10]);

/** The Pro Videos of this home, newest first, including the ones being made. */
export const ProVideoList = ({ videos, averageMs, failed, onRefresh }: Props) => {
  const [scheduling, setScheduling] = useState<CalendarTarget | null>(null);
  const [prompt, setPrompt] = useState<string | null>(null);
  return (
    <section className="flex flex-col gap-4 rounded-2xl border border-app-line bg-app-panel p-5 sm:p-6">
      <h2 className="text-[17px] font-semibold text-app-ink">Your Pro Videos</h2>
      {failed.problem && <StartError {...failed.problem} />}
      <ul className="grid grid-cols-2 items-start gap-3 sm:grid-cols-4">
        {videos.map((video) => (
          <li key={video.id} className={`flex flex-col gap-2 ${video.aspect === '16:9' ? 'col-span-2' : ''}`}>
            <div className="relative">
              <VideoFrame video={video} natural expectedMs={expectedOf(video, averageMs)} />
              {video.status === 'failed' && <RemoveFailedButton disabled={failed.acting !== null} onClick={() => failed.remove(video.id)} />}
            </div>
            <div className="flex items-center justify-between gap-2">
              <div className={`flex min-w-0 flex-wrap items-center gap-x-1 text-[12px] ${video.status === 'failed' ? 'text-app-danger' : 'text-app-muted'}`}>
                <span>{video.status === 'failed' ? 'You were not charged. Try again or change the photos.' : `${video.durationS} s · ${video.aspect}`}</span>
                {video.prompt && (
                  <button
                    type="button"
                    aria-haspopup="dialog"
                    onClick={() => setPrompt(video.prompt)}
                    className="min-h-11 rounded-lg px-1 font-medium text-app-accent underline-offset-2 transition-colors duration-200 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-app-accent sm:min-h-8"
                  >
                    Prompt
                  </button>
                )}
              </div>
              {video.downloadUrl && <DownloadLink url={video.downloadUrl} name="Pro Video" />}
            </div>
            {video.status === 'failed' && (
              <RetryButton
                price={priceOf(video)}
                loading={failed.acting?.id === video.id && failed.acting.kind === 'retry'}
                disabled={failed.acting !== null}
                onClick={() => failed.retry(video.id)}
              />
            )}
            {video.status === 'ready' && <VideoCaptionButton video={video} />}
            {video.status === 'ready' && <CalendarCta calendar={video.calendar} onClick={() => setScheduling({ kind: 'video', id: video.id, calendar: video.calendar })} />}
          </li>
        ))}
      </ul>
      {videos.some(isVideoBusy) && <p className="text-[13px] text-app-muted">You can leave this page. The video keeps going and shows in your Library.</p>}
      {prompt && <PromptDialog prompt={prompt} onClose={() => setPrompt(null)} />}
      {scheduling && <ListingCalendarSheet target={scheduling} onDone={onRefresh} onClose={() => setScheduling(null)} />}
    </section>
  );
};

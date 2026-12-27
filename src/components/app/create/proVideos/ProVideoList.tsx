'use client';

import { useState } from 'react';
import type { ListingVideoDto } from '../../../../types/business/listingVideos';
import type { ProAverages, ProVideoDto } from '../../../../types/business/proVideos';
import { DownloadLink, VideoFrame } from '../../listingVideos/VideoFrame';
import { isVideoBusy } from '../../listingVideos/presets';
import { CalendarCta } from '../calendar/CalendarCta';
import { ListingCalendarSheet, type CalendarTarget } from '../calendar/ListingCalendarSheet';
import { PromptDialog } from './PromptDialog';

type Props = { videos: ProVideoDto[]; averageMs: ProAverages | null; onRefresh: () => void };

const expectedOf = (video: ListingVideoDto, averageMs: ProAverages | null): number | undefined =>
  (video.durationS === 10 || video.durationS === 20 ? averageMs?.[video.durationS] : null) ?? undefined;

/** The Pro Videos of this home, newest first, including the ones being made. */
export const ProVideoList = ({ videos, averageMs, onRefresh }: Props) => {
  const [scheduling, setScheduling] = useState<CalendarTarget | null>(null);
  const [prompt, setPrompt] = useState<string | null>(null);
  return (
    <section className="flex flex-col gap-4 rounded-2xl border border-app-line bg-app-panel p-5 sm:p-6">
      <h2 className="text-[17px] font-semibold text-app-ink">Your Pro Videos</h2>
      <ul className="grid grid-cols-2 items-start gap-3 sm:grid-cols-4">
        {videos.map((video) => (
          <li key={video.id} className={`flex flex-col gap-2 ${video.aspect === '16:9' ? 'col-span-2' : ''}`}>
            <VideoFrame video={video} natural expectedMs={expectedOf(video, averageMs)} />
            <div className="flex items-center justify-between gap-2">
              <div className={`flex min-w-0 flex-wrap items-center gap-x-1 text-[12px] ${video.status === 'failed' ? 'text-app-danger' : 'text-app-muted'}`}>
                <span>{video.status === 'failed' ? 'Your credit is back. Try again or change the photos.' : `${video.durationS} s · ${video.aspect}`}</span>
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

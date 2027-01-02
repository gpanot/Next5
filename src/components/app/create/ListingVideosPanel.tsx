'use client';

import { Eye, Film, RotateCcw } from 'lucide-react';
import { CalendarCta } from './calendar/CalendarCta';
import { ListingCalendarSheet, type CalendarTarget } from './calendar/ListingCalendarSheet';
import { useEffect, useState } from 'react';
import { useApi } from '../../../hooks/useApi';
import { ApiError, apiFetch } from '../../../lib/apiClient';
import { useWorkspace } from '../shell/WorkspaceProvider';
import { CARD_GRID } from './cardGrid';
import { StartError } from './StartError';
import { track } from '../../../lib/analytics';
import type { ListingVideoDto, ListingVideosResponse } from '../../../types/business/listingVideos';
import { AppButton } from '../../ui/AppButton';
import { WorksWellTag } from '../../ui/WorksWellTag';
import { VIDEO_PRESETS, WORKS_WELL_PRESETS, announceVideosStarted, isVideoBusy, lengthLabel } from '../listingVideos/presets';
import { PresetPreviewDialog } from '../listingVideos/PresetPreviewDialog';
import { VideoCaptionButton } from '../postKit/VideoCaptionButton';
import { DownloadLink, VideoFrame } from '../listingVideos/VideoFrame';

const POLL_MS = 5_000;
type Preset = (typeof VIDEO_PRESETS)[number]['id'];

type CardProps = {
  name: string; line: string; idle: string; worksWell: boolean; video: ListingVideoDto | undefined; starting: boolean;
  onMake: () => void; onPreview: () => void; onCalendar: () => void;
};

/** One video style: its player or progress, and its own button, so she can make just this one. */
const VideoCard = ({ name, line, idle, worksWell, video, starting, onMake, onPreview, onCalendar }: CardProps) => {
  const busy = Boolean(video && isVideoBusy(video));
  const failed = video?.status === 'failed';
  return (
    <div className="flex flex-col gap-2">
      <VideoFrame video={video} idle={idle} />
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-[13px] font-semibold text-app-ink">
            {name}
            {video?.status === 'ready' && <span className="ml-1.5 font-normal text-app-muted">· {lengthLabel(video.length, video.durationS)}</span>}
          </p>
          {worksWell && <WorksWellTag className="my-0.5" />}
          <p className="text-[12px] leading-snug text-app-muted">{line}</p>
          <button
            type="button"
            onClick={onPreview}
            className="mt-1 inline-flex min-h-[32px] items-center gap-1 rounded-lg text-[12px] font-medium text-app-accent transition-colors hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-app-accent"
          >
            <Eye aria-hidden className="h-3.5 w-3.5" />
            See preview
          </button>
        </div>
        {video?.downloadUrl && <DownloadLink url={video.downloadUrl} name={name} />}
      </div>
      {video?.status === 'ready' && <VideoCaptionButton video={video} />}
      {video?.status === 'ready' && <CalendarCta calendar={video.calendar} onClick={onCalendar} />}
      {(!video || failed) && !busy && (
        <AppButton variant="primary" loading={starting} onClick={onMake} iconLeft={video ? <RotateCcw className="h-4 w-4" /> : <Film className="h-4 w-4" />}>
          {video ? 'Try again' : 'Make this video'}
        </AppButton>
      )}
    </div>
  );
};

const IDLE = 'Auto length · 9:16';

/** Brand create, property mode: voiced videos made from the listing's Zillow photos, in any template. Length is auto: the style sets it. */
export const ListingVideosPanel = ({ listingId }: { listingId: string }) => {
  const api = useApi<ListingVideosResponse>(`/api/app/listings/${listingId}/videos`, { cached: true });
  const [starting, setStarting] = useState<Preset[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [noCredits, setNoCredits] = useState(false);
  const { refresh: refreshMe } = useWorkspace();
  const [previewing, setPreviewing] = useState<Preset | null>(null);
  const [scheduling, setScheduling] = useState<CalendarTarget | null>(null);
  const previewMeta = VIDEO_PRESETS.find((p) => p.id === previewing);
  const videos = api.data?.videos ?? [];
  const busy = videos.some(isVideoBusy);
  const { refresh } = api;
  // Same rule as the card button: no video yet, or the last one failed.
  const canMake = (preset: Preset | null) => {
    const video = videos.find((v) => v.preset === preset);
    return Boolean(preset) && (!video || video.status === 'failed');
  };

  useEffect(() => {
    if (!busy) return;
    const timer = setInterval(refresh, POLL_MS);
    return () => clearInterval(timer);
  }, [busy, refresh]);

  const start = async (presets: Preset[]) => {
    setStarting(presets);
    setError(null);
    setNoCredits(false);
    try {
      await apiFetch(`/api/app/listings/${listingId}/videos`, { method: 'POST', json: { presets } });
      track('listing_videos_started', { listingId, presets: presets.join(','), length: 'auto' });
      announceVideosStarted();
      refresh();
      refreshMe();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not start the video.');
      setNoCredits(err instanceof ApiError && err.code === 'insufficient_credits');
    } finally {
      setStarting([]);
    }
  };

  if (api.loading && !api.data) {
    return <div className={CARD_GRID}>{[0, 1, 2].map((i) => <div key={i} className="aspect-[9/16] animate-pulse rounded-xl bg-app-sunken" />)}</div>;
  }

  return (
    <div className="flex flex-col gap-4">
      <div className={CARD_GRID}>
        {VIDEO_PRESETS.map((p) => (
          <VideoCard
            key={p.id}
            name={p.name}
            line={p.line}
            idle={IDLE}
            worksWell={WORKS_WELL_PRESETS.includes(p.id)}
            video={videos.find((v) => v.preset === p.id)}
            starting={starting.includes(p.id)}
            onMake={() => void start([p.id])}
            onPreview={() => setPreviewing(p.id)}
            onCalendar={() => {
              const video = videos.find((v) => v.preset === p.id);
              if (video) setScheduling({ kind: 'video', id: video.id, calendar: video.calendar });
            }}
          />
        ))}
      </div>
      {(api.error || error) && <StartError message={error ?? api.error ?? ''} noCredits={noCredits} />}
      {busy && <p className="text-[13px] text-app-muted">About 5 minutes. You can leave this page; it keeps going and shows in your Library.</p>}
      {scheduling && <ListingCalendarSheet target={scheduling} onDone={refresh} onClose={() => setScheduling(null)} />}
      <PresetPreviewDialog
        preset={previewing}
        name={previewMeta?.name ?? ''}
        line={previewMeta?.line ?? ''}
        onClose={() => setPreviewing(null)}
        onMake={canMake(previewing) ? () => { const preset = previewing; setPreviewing(null); if (preset) void start([preset]); } : undefined}
      />
    </div>
  );
};

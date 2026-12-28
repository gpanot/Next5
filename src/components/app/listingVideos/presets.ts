import { LENGTH_META, PRESET_META, REALTOR_PRESETS, type RealtorPreset, type VideoLength } from '../../../server/realtorVideo/presets';
import type { ListingVideoDto } from '../../../types/business/listingVideos';

/** Every template, in the order the picker shows them (presets.ts is pure data, safe on the client). */
export const VIDEO_PRESETS: { id: RealtorPreset; name: string; line: string }[] = REALTOR_PRESETS.map((id) => ({
  id, name: PRESET_META[id].name, line: PRESET_META[id].line,
}));

/** Styles that perform best (picked 2026-11-11): they get a "Works well" tag. */
export const WORKS_WELL_PRESETS: readonly ListingVideoDto['preset'][] = ['editorial', 'rate'];

export const lengthLabel = (length: VideoLength, durationS: number | null): string =>
  durationS ? `${Math.round(durationS)} s` : LENGTH_META[length].label;

export const presetName = (id: ListingVideoDto['preset']): string => id === 'pro' ? 'Pro Video' : (VIDEO_PRESETS.find((p) => p.id === id)?.name ?? 'Video');

export const STEP_LABEL: Record<ListingVideoDto['status'], string> = {
  preparing: 'Writing the script and voice…',
  queued: 'Waiting to render…',
  rendering: 'Rendering the video…',
  ready: 'Ready',
  failed: 'Could not be made',
};

/** What a video is doing now. A Pro Video has no script or render step. */
export const stepLabel = (v: Pick<ListingVideoDto, 'preset' | 'status'>): string =>
  v.preset === 'pro' && v.status === 'preparing' ? 'Making your video…' : STEP_LABEL[v.status];

export const isVideoBusy = (v: Pick<ListingVideoDto, 'status'>): boolean =>
  v.status === 'preparing' || v.status === 'queued' || v.status === 'rendering';

/** Tells the floating progress pill that a video just started, so it shows at once. */
export const VIDEOS_STARTED_EVENT = 'next5:listing-videos-started';
export const announceVideosStarted = (): void => { window.dispatchEvent(new Event(VIDEOS_STARTED_EVENT)); };

/** A finished example of each style (made from a real listing), so she sees the look before making one. */
export const PRESET_EXAMPLES: Record<ListingVideoDto['preset'], { video: string; poster: string; wide?: boolean }> = {
  editorial: { video: '/videos/listing/bell-editorial.mp4', poster: '/videos/listing/bell-editorial.webp' },
  rate: { video: '/videos/listing/bell-rate.mp4', poster: '/videos/listing/bell-rate.webp' },
  pov: { video: '/videos/listing/bell-pov.mp4', poster: '/videos/listing/bell-pov.webp' },
  day: { video: '/videos/listing/example-day.mp4', poster: '/videos/listing/example-day.jpg' },
  pro: { video: '/videos/listing/example-pro.mp4', poster: '/videos/listing/example-pro.jpg', wide: true },
  top3: { video: '/videos/listing/bell-top3.mp4', poster: '/videos/listing/bell-top3.webp' },
  alert: { video: '/videos/listing/bell-alert.mp4', poster: '/videos/listing/bell-alert.webp' },
  luxe: { video: '/videos/listing/bell-luxe.mp4', poster: '/videos/listing/bell-luxe.webp' },
};

import type { ProDuration, ProRatio } from '../../lib/proVideo';
import type { ListingVideoDto } from './listingVideos';

/** A set of photos Gemini suggests for one Pro Video, in tour order (src/server/proVideo/batches.ts). */
export type ProBatchDto = { title: string; reason: string; photoIds: string[] };

/** Body of that call. `seen`: photo ids of the sets on her screen, so she gets other ones. */
export type SuggestProBody = { aspect: ProRatio; seen: string[][] };

/** The sets for one video length. `checked` is false when the AI could not read the photos. */
export type ProSetsDto = { batches: ProBatchDto[]; checked: boolean };

/** POST /api/app/listings/:id/pro-videos/suggest: sets for every length at once, so changing the length needs no new call. */
export type ProBatchesResponse = { sets: Record<ProDuration, ProSetsDto> };

export type StartProVideoBody = { photoIds: string[]; duration: ProDuration; aspect: ProRatio; prompt: string };

/** GET /api/app/pro-prompts: always one entry per tab, "" when that tab is empty. */
export type ProPromptsResponse = { prompts: string[] };

/** Average time from "Make this video" to ready, per length. Null until one was measured. */
export type ProAverages = Record<ProDuration, number | null>;

/** A Pro Video with the prompt it was made from (null when it was not kept). */
export type ProVideoDto = ListingVideoDto & { prompt: string | null };

/** GET and POST /api/app/listings/:id/pro-videos. */
export type ProVideosResponse = { videos: ProVideoDto[]; averageMs: ProAverages };

// server-only — never import from a 'use client' file.
// The chat connector's home videos: add a home (Zillow link, or photos uploaded in Next5), confirm the settings, make
// one Pro Video, get its link. Lengths and formats come from src/lib/proVideo.ts, so chat and app always offer the same.

import type { Listing, ListingVideo, PostMaterial } from '@prisma/client';
import { prisma } from '../../lib/db';
import { parseZillowUrl } from '../../lib/listingPhotos';
import { PRO_DURATIONS, PRO_MIN_PHOTOS, PRO_PRESET, PRO_RATIOS, PRO_RATIO_USE, isProDuration, isProRatio, type ProDuration, type ProRatio } from '../../lib/proVideo';
import { ensureWelcomeCredits, refundFailedItemsQuietly } from '../credits/itemCharge';
import { getBalance } from '../credits/ledger';
import { appUrl } from '../email/layout';
import { HttpError } from '../http';
import { createListing, getListing, roomsFor } from '../listings/listings';
import { refreshZillowImport, startZillowImport } from '../listings/zillowImport';
import { suggestBatches } from '../proVideo/batches';
import { advanceProVideosLater, expectedTimes, propsOf, startProVideo } from '../proVideo/jobs';
import { readPrompts } from '../proVideo/prompts';
import { enforceRateLimit } from '../rateLimit';
import { toListingVideoDto } from '../realtorVideo/jobs';
import type { StudioWorkspace } from '../workspaces/workspaces';
import { requireRealEstate } from './connectable';
import type { McpCaller } from './oauthStore';

/** Chat apps drop a tool call after about a minute, so add_home answers before that and can be called again. */
const IMPORT_WAIT_MS = 40_000;
const IMPORT_POLL_MS = 4_000;

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const homeUrl = (listingId: string) => appUrl(`/app/brand?listing=${listingId}`);

type Settings = { duration: ProDuration; aspect: ProRatio; prompt: string };

// ---------- add_home ----------

export type AddHomeInput = { zillowUrl?: string; address?: string; representsHome: boolean };

const readyHome = async (ws: StudioWorkspace, listingId: string) => {
  const home = await getListing(ws.id, listingId);
  const photos = roomsFor(home).length;
  const enough = photos >= PRO_MIN_PHOTOS;
  return {
    home_id: home.id, home: home.label, status: enough ? 'ready' : 'needs_photos', photos, home_url: homeUrl(home.id),
    next_step: enough
      ? 'Call make_home_video without "confirmed" to get the settings to ask the user about.'
      : `Give the user home_url to add at least ${PRO_MIN_PHOTOS} photos in Next5. When they say it is done, call add_home again with the same address.`,
  };
};

const waitForImport = async (first: Listing): Promise<Listing> => {
  const until = Date.now() + IMPORT_WAIT_MS;
  let listing = await refreshZillowImport(first);
  while (listing.importStatus === 'fetching' && Date.now() < until) {
    await sleep(IMPORT_POLL_MS);
    listing = await refreshZillowImport(listing);
  }
  return listing;
};

const addFromZillow = async (ws: StudioWorkspace, url: string) => {
  const link = parseZillowUrl(url);
  const known = link && (await prisma.listing.findUnique({ where: { workspaceId_zpid: { workspaceId: ws.id, zpid: link.zpid } } }));
  // Asking again about a home already here or loading starts nothing, so it does not count. Same limit as the app.
  if (!known || known.archivedAt || known.importStatus === 'failed') await enforceRateLimit(`zillow-import:${ws.id}`, 20, 86400);
  const listing = await waitForImport(await startZillowImport(ws, url, true));
  if (listing.importStatus === 'ready') return readyHome(ws, listing.id);
  if (listing.importStatus === 'failed') throw new HttpError(502, 'import_failed', listing.importError ?? 'We could not get this home from Zillow. Try again, or give the address and upload the photos.');
  return { home_id: listing.id, home: listing.label, status: 'loading_photos', next_step: 'The photos are still coming from Zillow. Call add_home again with the same link in about 20 seconds.' };
};

const addByAddress = async (ws: StudioWorkspace, address: string) => {
  const label = address.trim().slice(0, 120);
  const known = await prisma.listing.findFirst({
    where: { workspaceId: ws.id, archivedAt: null, importStatus: 'ready', label: { equals: label, mode: 'insensitive' } },
    orderBy: { createdAt: 'desc' },
  });
  const listing = known ?? (await createListing(ws, { label, attest: true, visibleAiTag: false }));
  return readyHome(ws, listing.id);
};

/** Adds a home, or finds it when it is already there. Free. */
export async function addHome(caller: McpCaller, input: AddHomeInput) {
  const ws = await requireRealEstate(caller.userId);
  if (!input.representsHome) throw new HttpError(400, 'attest_required', 'Ask the user to confirm they represent this home, then call add_home again.');
  if (input.zillowUrl?.trim()) return addFromZillow(ws, input.zillowUrl);
  if (input.address?.trim()) return addByAddress(ws, input.address);
  throw new HttpError(400, 'home_required', 'Ask the user for the Zillow link of the home, or its address if they want to upload photos.');
}

// ---------- make_home_video ----------

export type MakeHomeVideoInput = { homeId: string; lengthSeconds?: number; format?: string; style?: string; confirmed?: boolean };

const formatLabel = (ratio: ProRatio) => `${ratio} (to post on ${PRO_RATIO_USE[ratio]})`;

/** The settings of her latest Pro Video, made in chat or in the app. Null before the first one. */
const lastSettings = async (ws: StudioWorkspace): Promise<Settings | null> => {
  const row = await prisma.listingVideo.findFirst({ where: { workspaceId: ws.id, preset: PRO_PRESET }, orderBy: { createdAt: 'desc' }, select: { props: true } });
  if (!row) return null;
  const { duration, aspect, prompt } = propsOf(row);
  return isProDuration(duration) && isProRatio(aspect) && prompt ? { duration, aspect, prompt } : null;
};

const defaultStyle = async (ws: StudioWorkspace, last: Settings | null): Promise<string> => last?.prompt ?? (await readPrompts(ws))[0]!;

const creditsLeft = async (ws: StudioWorkspace): Promise<number> => {
  await ensureWelcomeCredits(ws);
  return Object.values((await getBalance(ws.id)).byBucket).reduce((sum, n) => sum + n, 0);
};

const askFirst = async (ws: StudioWorkspace, home: Listing, input: MakeHomeVideoInput) => {
  const last = await lastSettings(ws);
  return {
    status: 'needs_confirmation', home_id: home.id, home: home.label,
    length_options: PRO_DURATIONS.map((d) => ({ length_seconds: d, label: `${d} seconds` })),
    format_options: PRO_RATIOS.map((r) => ({ format: r, label: formatLabel(r) })),
    last_choice: last && { length_seconds: last.duration, format: last.aspect },
    style: input.style?.trim() || (await defaultStyle(ws, last)),
    cost_credits: 1, credits_left: await creditsLeft(ws),
    next_step: 'Show the user every length and format option with its label, the style and the cost. If there is a last_choice, offer it as "same as last time". '
      + 'Nothing is made yet. Only after the user answers, call make_home_video again with their length, format, style and confirmed: true.',
  };
};

/** The same video already being made: a chat app that lost our answer calls again, and must not pay twice. */
const sameInProgress = async (ws: StudioWorkspace, listingId: string, s: Settings): Promise<ListingVideo | null> => {
  const rows = await prisma.listingVideo.findMany({ where: { workspaceId: ws.id, listingId, preset: PRO_PRESET, status: 'preparing' }, orderBy: { createdAt: 'desc' } });
  return rows.find((r) => {
    const p = propsOf(r);
    return p.duration === s.duration && p.aspect === s.aspect && p.prompt === s.prompt;
  }) ?? null;
};

const pickPhotos = async (ws: StudioWorkspace, rooms: readonly PostMaterial[], s: Settings): Promise<string[]> => {
  await enforceRateLimit(`pro-video-suggest:${ws.id}`, 30, 3600);
  const { sets } = await suggestBatches(rooms, s.aspect);
  return sets[s.duration].batches[0]!.photoIds;
};

const startedView = async (row: ListingVideo, home: Listing) => ({
  status: 'making', video_id: row.id, home: home.label, usually_takes_minutes: await usualMinutes(row),
  next_step: 'Tell the user about how long it takes and that they can ask if it is ready. Then use get_home_video. Do not start another one.',
});

/** Without `confirmed`: the options to ask the user about. With it: picks the photos and starts the video (1 credit). */
export async function makeHomeVideo(caller: McpCaller, input: MakeHomeVideoInput) {
  const ws = await requireRealEstate(caller.userId);
  const home = await getListing(ws.id, input.homeId);
  const rooms = roomsFor(home);
  if (rooms.length < PRO_MIN_PHOTOS) throw new HttpError(400, 'listing_no_photos', `This home needs at least ${PRO_MIN_PHOTOS} photos first. Add them here: ${homeUrl(home.id)}`);
  const { lengthSeconds: duration, format: aspect } = input;
  if (!input.confirmed || !isProDuration(duration) || !isProRatio(aspect)) return askFirst(ws, home, input);

  const settings: Settings = { duration, aspect, prompt: input.style?.trim() || (await defaultStyle(ws, await lastSettings(ws))) };
  const running = await sameInProgress(ws, home.id, settings);
  if (running) return startedView(running, home);
  // Before the photo pick, which costs us a model call. startProVideo checks again when it charges.
  if ((await creditsLeft(ws)) < 1) throw new HttpError(402, 'insufficient_credits', `No credits left. The user can top up here: ${appUrl('/app/brand/billing')}`);
  const photoIds = await pickPhotos(ws, rooms, settings);
  const startedMeanwhile = await sameInProgress(ws, home.id, settings);
  return startedView(startedMeanwhile ?? (await startProVideo(ws, home.id, { ...settings, photoIds })), home);
}

// ---------- get_home_video ----------

/** Measured average for this length, or our usual 5 minutes before one was measured. */
const usualMinutes = async (row: ListingVideo): Promise<number> => {
  const ms = (await expectedTimes([row])).get(row.id);
  return ms ? Math.max(1, Math.ceil(ms / 60_000)) : 5;
};

/** One home video (default: the latest) and, once ready, its links. */
export async function getHomeVideo(caller: McpCaller, videoId?: string) {
  const ws = await requireRealEstate(caller.userId);
  const row = await prisma.listingVideo.findFirst({ where: { workspaceId: ws.id, preset: PRO_PRESET, ...(videoId ? { id: videoId } : {}) }, orderBy: { createdAt: 'desc' } });
  if (!row) throw new HttpError(404, 'video_not_found', 'No home video found. Make one with make_home_video.');
  const [home, dto] = await Promise.all([prisma.listing.findUnique({ where: { id: row.listingId }, select: { label: true } }), toListingVideoDto(row)]);
  const base = { video_id: row.id, home: home?.label ?? null, length_seconds: row.durationS, format: formatLabel(dto.aspect) };
  if (dto.status === 'ready') {
    return { ...base, status: 'ready', watch_url: dto.videoUrl, download_url: dto.downloadUrl, home_url: homeUrl(row.listingId), note: 'The watch and download links expire within a day. The video stays in Next5 at home_url.' };
  }
  if (dto.status === 'failed') {
    await refundFailedItemsQuietly(ws.id);
    return { ...base, status: 'failed', message: 'This video could not be made. The credit was given back.' };
  }
  advanceProVideosLater([row]);
  const waited = Math.round((Date.now() - row.createdAt.getTime()) / 60_000);
  return { ...base, status: 'making', minutes_so_far: waited, usually_takes_minutes: await usualMinutes(row), next_step: 'Tell the user it is still being made. Check again when they ask.' };
}

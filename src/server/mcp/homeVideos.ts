// server-only — never import from a 'use client' file.
// The chat connector's home videos: add a home (Zillow link, or an address and the user's photos), make one
// Pro Video, get its link. Lengths and formats come from src/lib/proVideo.ts, so chat and app always offer the same.

import type { Listing, ListingVideo, PostMaterial } from '@prisma/client';
import { prisma } from '../../lib/db';
import { parseZillowUrl } from '../../lib/listingPhotos';
import { PRO_CREDITS, PRO_MIN_CREDITS, PRO_MIN_PHOTOS, PRO_PRESET, PRO_RATIO_USE, creditsLabel, isProDuration, isProRatio, type ProDuration, type ProRatio } from '../../lib/proVideo';
import { ensureWelcomeCredits, refundFailedItemsQuietly } from '../credits/itemCharge';
import { getBalance } from '../credits/ledger';
import { appUrl } from '../email/layout';
import { HttpError } from '../http';
import { createListing, getListing, roomsFor } from '../listings/listings';
import { refreshZillowImport, startZillowImport } from '../listings/zillowImport';
import { labelFromUrl } from '../listings/zillowNormalize';
import { suggestBatches } from '../proVideo/batches';
import { advanceProVideosLater, expectedTimes, propsOf, startProVideo } from '../proVideo/jobs';
import { readPrompts } from '../proVideo/prompts';
import { saveSets } from '../proVideo/savedSets';
import { enforceRateLimit } from '../rateLimit';
import { toListingVideoDto } from '../realtorVideo/jobs';
import type { StudioWorkspace } from '../workspaces/workspaces';
import { requireRealEstate } from './connectable';
import type { McpCaller } from './oauthStore';

/** Chat apps drop a tool call after about a minute, and the photo pick comes after the import. Past this, make_home_video answers and is called again. */
const IMPORT_WAIT_MS = 30_000;
const IMPORT_POLL_MS = 4_000;

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
export const homeUrl = (listingId: string) => appUrl(`/app/brand?listing=${listingId}`);

const cleanAddress = (address: string) => address.trim().slice(0, 120);

type Settings = { duration: ProDuration; aspect: ProRatio; prompt: string };

// ---------- Homes ----------

const homeView = async (ws: StudioWorkspace, listingId: string) => {
  const home = await getListing(ws.id, listingId);
  const photos = roomsFor(home).length;
  const enough = photos >= PRO_MIN_PHOTOS;
  return {
    home_id: home.id, home: home.label, status: enough ? 'ready' : 'needs_photos', photos, home_url: homeUrl(home.id),
    next_step: enough
      ? 'Call make_home_video with this home_id. It asks the user everything it needs.'
      : `Give the user home_url to add at least ${PRO_MIN_PHOTOS} photos in Next5. When they say it is done, call make_home_video with this home_id.`,
  };
};

const homeByAddress = (ws: StudioWorkspace, address: string, newHomeId?: string): Promise<Listing | null> =>
  prisma.listing.findFirst({
    where: { workspaceId: ws.id, archivedAt: null, importStatus: 'ready', ...(newHomeId ? { id: newHomeId } : { label: { equals: cleanAddress(address), mode: 'insensitive' } }) },
    orderBy: { createdAt: 'desc' },
  });

/** Adds a home by its address, or finds it when it is already there. The user said they represent it. Free. */
export async function addHomeByAddress(caller: McpCaller, address: string, newHomeId?: string) {
  const ws = await requireRealEstate(caller.userId);
  const known = await homeByAddress(ws, address, newHomeId);
  return homeView(ws, (known ?? (await createListing(ws, { id: newHomeId, label: cleanAddress(address), attest: true, visibleAiTag: false }))).id);
}

const waitForImport = async (first: Listing): Promise<Listing> => {
  const until = Date.now() + IMPORT_WAIT_MS;
  let listing = await refreshZillowImport(first);
  while (listing.importStatus === 'fetching' && Date.now() < until) {
    await sleep(IMPORT_POLL_MS);
    listing = await refreshZillowImport(listing);
  }
  return listing;
};

/** The home behind a Zillow link, once the user said they represent it. Still `fetching` when Zillow needs longer. */
const importHome = async (ws: StudioWorkspace, url: string): Promise<Listing> => {
  const link = parseZillowUrl(url);
  const known = link && (await prisma.listing.findUnique({ where: { workspaceId_zpid: { workspaceId: ws.id, zpid: link.zpid } } }));
  // Asking again about a home already here or loading starts nothing, so it does not count. Same limit as the app.
  if (!known || known.archivedAt || known.importStatus === 'failed') await enforceRateLimit(`zillow-import:${ws.id}`, 20, 86400);
  const listing = await waitForImport(await startZillowImport(ws, url, true));
  if (listing.importStatus === 'failed') throw new HttpError(502, 'import_failed', listing.importError ?? 'We could not get this home from Zillow. Try again, or give the address and upload the photos.');
  return listing;
};

// ---------- make_home_video ----------

/**
 * A home the user asks a video of: one already in Next5, a Zillow link, or an address with the user's own photos.
 * `newHomeId`: the user gave no address, so `address` is only a name and the home is found by this id.
 */
export type HomeTarget = { homeId: string } | { zillowUrl: string } | { address: string; newHomeId?: string };
export type VideoChoices = { duration: ProDuration; aspect: ProRatio };
export type VideoOrder = VideoChoices & { target: HomeTarget; style?: string; askedAt: number };

const formatLabel = (ratio: ProRatio) => `${ratio} (to post on ${PRO_RATIO_USE[ratio]})`;

/** The settings of her latest Pro Video, made in chat or in the app. Null before the first one. */
const lastSettings = async (ws: StudioWorkspace): Promise<Settings | null> => {
  const row = await prisma.listingVideo.findFirst({ where: { workspaceId: ws.id, preset: PRO_PRESET }, orderBy: { createdAt: 'desc' }, select: { props: true } });
  if (!row) return null;
  const { duration, aspect, prompt } = propsOf(row);
  return isProDuration(duration) && isProRatio(aspect) && prompt ? { duration, aspect, prompt } : null;
};

const defaultStyle = async (ws: StudioWorkspace, last: Settings | null): Promise<string> => last?.prompt ?? (await readPrompts(ws))[0]!;

export const billingUrl = () => appUrl('/app/brand/billing');

const creditsLeft = async (ws: StudioWorkspace): Promise<number> => {
  await ensureWelcomeCredits(ws);
  return Object.values((await getBalance(ws.id)).byBucket).reduce((sum, n) => sum + n, 0);
};

const requirePhotos = (home: Parameters<typeof roomsFor>[0] & { id: string }): PostMaterial[] => {
  const rooms = roomsFor(home);
  if (rooms.length < PRO_MIN_PHOTOS) throw new HttpError(400, 'listing_no_photos', `This home needs at least ${PRO_MIN_PHOTOS} photos first. Add them here: ${homeUrl(home.id)}`);
  return rooms;
};

/** What the questions need: the home's name, whether a video can be paid, and the last choice. Throws when no video can be made of it. */
export async function videoBasics(caller: McpCaller, target: HomeTarget) {
  const ws = await requireRealEstate(caller.userId);
  let home: string;
  let addPhotos = false;
  if ('homeId' in target) {
    const listing = await getListing(ws.id, target.homeId);
    addPhotos = roomsFor(listing).length < PRO_MIN_PHOTOS;
    home = listing.label;
  } else if ('address' in target) {
    // Always, even when the home has some: the user may have stopped halfway.
    addPhotos = true;
    home = cleanAddress(target.address);
  } else {
    const link = parseZillowUrl(target.zillowUrl);
    if (!link) throw new HttpError(400, 'invalid_zillow_url', 'That is not the Zillow page of one home. Ask the user to open the home on Zillow and copy that link.');
    home = labelFromUrl(link.url);
  }
  const [credits, last] = await Promise.all([creditsLeft(ws), lastSettings(ws)]);
  return { home, addPhotos, canPay: credits >= PRO_MIN_CREDITS, last: last && { duration: last.duration, aspect: last.aspect } };
}

/**
 * The video these answers already started: still being made, or made since the questions were asked. A chat app that lost
 * our answer calls again, and must not pay twice.
 */
const alreadyStarted = async (ws: StudioWorkspace, listingId: string, s: Settings, askedAt: number): Promise<ListingVideo | null> => {
  const rows = await prisma.listingVideo.findMany({
    where: { workspaceId: ws.id, listingId, preset: PRO_PRESET, OR: [{ status: 'preparing' }, { status: 'ready', createdAt: { gte: new Date(askedAt) } }] },
    orderBy: { createdAt: 'desc' },
  });
  return rows.find((r) => {
    const p = propsOf(r);
    return p.duration === s.duration && p.aspect === s.aspect && p.prompt === s.prompt;
  }) ?? null;
};

/** The home, when it is already in Next5. */
const knownHome = (ws: StudioWorkspace, target: HomeTarget): Promise<{ id: string } | null> => {
  if ('address' in target) return homeByAddress(ws, target.address, target.newHomeId);
  const which = 'homeId' in target ? { id: target.homeId } : { zpid: parseZillowUrl(target.zillowUrl)?.zpid ?? '' };
  return prisma.listing.findFirst({ where: { workspaceId: ws.id, ...which }, select: { id: true } });
};

/** The latest video of this home made since the questions were asked, unless it failed. A card opened again shows it. */
export async function videoSince(caller: McpCaller, target: HomeTarget, askedAt: number): Promise<string | null> {
  const ws = await requireRealEstate(caller.userId);
  const listing = await knownHome(ws, target);
  if (!listing) return null;
  const row = await prisma.listingVideo.findFirst({
    where: { workspaceId: ws.id, listingId: listing.id, preset: PRO_PRESET, status: { not: 'failed' }, createdAt: { gte: new Date(askedAt) } },
    orderBy: { createdAt: 'desc' }, select: { id: true },
  });
  return row?.id ?? null;
}

/** Same photo check as "Suggest photos" in the app. The video uses the first set, and the home's page shows them all. */
const pickPhotos = async (ws: StudioWorkspace, listingId: string, rooms: readonly PostMaterial[], s: Settings): Promise<string[]> => {
  await enforceRateLimit(`pro-video-suggest:${ws.id}`, 30, 3600);
  const suggested = await suggestBatches(rooms, s.aspect);
  await saveSets(ws, listingId, s, suggested);
  return suggested.sets[s.duration].batches[0]!.photoIds;
};

const secondsSoFar = (row: ListingVideo): number => Math.max(0, Math.round((Date.now() - row.createdAt.getTime()) / 1000));

const startedView = async (row: ListingVideo, home: Listing) => {
  const minutes = await usualMinutes(row);
  return {
    status: 'making', video_id: row.id, home: home.label, average_minutes: minutes, seconds_so_far: secondsSoFar(row),
    next_step: `Tell the user the video is being made, that this takes about ${minutes} minutes on average, and that they can ask if it is ready. Then use get_home_video. Do not start another one.`,
  };
};

/** Makes the video the user asked for: gets the home, picks the photos, starts it (1 or 2 credits, by length). `loading` when Zillow needs longer. */
export async function startHomeVideo(caller: McpCaller, order: VideoOrder) {
  const ws = await requireRealEstate(caller.userId);
  const since = Date.now();
  const { target } = order;
  const listing = 'zillowUrl' in target ? await importHome(ws, target.zillowUrl) : null;
  if (listing && (listing.importStatus !== 'ready' || Date.now() - since > IMPORT_WAIT_MS)) return { status: 'loading' as const, home: listing.label };

  const homeId = listing?.id ?? ('homeId' in target ? target.homeId : 'address' in target ? (await addHomeByAddress(caller, target.address, target.newHomeId)).home_id : '');
  const home = await getListing(ws.id, homeId);
  // The user can still add photos to their own home. One from Zillow with no photos is an error.
  if (!listing && roomsFor(home).length < PRO_MIN_PHOTOS) return { status: 'needs_photos' as const, home: home.label, homeId: home.id };
  const rooms = requirePhotos(home);
  const settings: Settings = { duration: order.duration, aspect: order.aspect, prompt: order.style?.trim() || (await defaultStyle(ws, await lastSettings(ws))) };
  const started = async () => {
    const row = await alreadyStarted(ws, home.id, settings, order.askedAt);
    return row && (row.status === 'ready' ? getHomeVideo(caller, row.id) : startedView(row, home));
  };
  const before = await started();
  if (before) return before;
  // Before the photo pick, which costs us a model call. startProVideo checks again when it charges.
  const [needed, available] = [PRO_CREDITS[settings.duration], await creditsLeft(ws)];
  if (available < needed) throw new HttpError(402, 'insufficient_credits', `This video needs ${creditsLabel(needed)} and the user has ${available}. They can buy credits here, then ask again: ${billingUrl()}`, { needed, available });
  const photoIds = await pickPhotos(ws, home.id, rooms, settings);
  return (await started()) ?? startedView(await startProVideo(ws, home.id, { ...settings, photoIds }), home);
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
    return { ...base, status: 'failed', message: 'This video could not be made. The credits were given back.' };
  }
  advanceProVideosLater([row]);
  return { ...base, status: 'making', seconds_so_far: secondsSoFar(row), average_minutes: await usualMinutes(row), next_step: 'Tell the user it is still being made. Check again when they ask.' };
}

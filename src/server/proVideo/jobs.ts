// server-only — never import from a 'use client' file.
// Pro Videos: one Muse Video clip made from the photos she picked. Rows live in listing_videos with preset 'pro', so the
// Library, the calendar, credits and refunds treat them like any listing video.
// They stay 'preparing' until ready or failed: the blitz-worker requeues stale 'rendering' rows and must never touch these.
// The request that starts a video polls it for a few minutes; after that, any page that lists the videos moves it on.

import { after } from 'next/server';
import type { ListingVideo, PostMaterial, Prisma, Workspace } from '@prisma/client';
import sharp from 'sharp';
import { prisma } from '../../lib/db';
import { PRO_CREDITS, PRO_DURATIONS, PRO_MIN_PHOTOS, PRO_PRESET, PRO_PROMPT_MAX, isProDuration, isProRatio, maxProPhotos } from '../../lib/proVideo';
import { getPresignedUrl, uploadToR2 } from '../../lib/r2';
import type { ProAverages, ProVideosResponse, StartProVideoBody } from '../../types/business/proVideos';
import { recordCost } from '../costs/ledger';
import { createPaidItems, LISTING_VIDEO_REF } from '../credits/itemCharge';
import { videoCalendars } from '../calendar/listingSlots';
import { HttpError } from '../http';
import { getListing, roomsFor } from '../listings/listings';
import { toListingVideoDto } from '../realtorVideo/jobs';
import { downloadUrl } from '../shorts/download';
import { getObject } from '../storage/objectStore';
import { MUSE_FALLBACK_MODEL, MUSE_VIDEO_MODEL, checkMuseVideo, submitMuseVideo, type MuseModel, type MuseState } from './museVideo';

/** What a pro row keeps in listing_videos.props. */
export type ProProps = StartProVideoBody & {
  photoKeys?: string[];
  taskId?: string;
  /** The model behind `taskId`. Missing on videos made before Muse Video 2 became the fallback: those are Muse Video. */
  model?: MuseModel;
  /** From "Make this video" to ready. Only set when someone was watching, so the average stays true. */
  genMs?: number;
  /** When the clip was first seen finished at reAPI, before it was saved. */
  doneAt?: string;
};

const POLL_MS = 10_000;
/** The route may run 300 s; stop before that and let the next page load carry on. */
const WATCH_MS = 270_000;
/** One check at a time: a row checked this recently is left alone. */
const LEASE_MS = 8_000;
/** Time one caller gets to copy the finished clip to our storage: `updatedAt` sits in the future until then. */
const SAVE_LEASE_MS = 4 * 60_000;
/** Time one caller gets to send a failed video to the fallback model, held the same way. */
const FALLBACK_LEASE_MS = 2 * 60_000;
/** Checked less than this ago: the finish time is accurate enough for the average. */
const WATCHED_MS = 45_000;
/** No task id after this long: the request that started it died. */
const SUBMIT_TIMEOUT_MS = 6 * 60_000;
const GIVE_UP_MS = 2 * 60 * 60_000;
const AVERAGE_SAMPLE = 100;
/** Muse takes 3 to 5 minutes. A longer time means the clip was noticed late, so it stays out of the average. */
const MAX_MEASURED_MS = 15 * 60_000;

export const propsOf = (row: Pick<ListingVideo, 'props'>): ProProps => (row.props ?? {}) as unknown as ProProps;
const asJson = (props: ProProps): Prisma.InputJsonValue => props as unknown as Prisma.InputJsonValue;
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

const fail = (id: string, error: unknown) =>
  prisma.listingVideo.updateMany({
    where: { id, status: 'preparing' },
    data: { status: 'failed', error: (error instanceof Error ? error.message : String(error)).slice(0, 1_000), renderFinishedAt: new Date() },
  });

/** Checks what the browser sent. `roomIds` are the home's own photos. */
export const parseProInput = (body: Record<string, unknown>, roomIds: readonly string[]): StartProVideoBody => {
  const { duration, aspect } = body;
  if (!isProDuration(duration)) throw new HttpError(400, 'invalid_duration', `Pick ${PRO_DURATIONS.join(' or ')} seconds.`);
  if (!isProRatio(aspect)) throw new HttpError(400, 'invalid_aspect', 'Pick 9:16 or 16:9.');
  const prompt = typeof body.prompt === 'string' ? body.prompt.trim() : '';
  if (!prompt) throw new HttpError(400, 'invalid_prompt', 'Write what the video should look like.');
  if (prompt.length > PRO_PROMPT_MAX) throw new HttpError(400, 'invalid_prompt', `Keep the prompt under ${PRO_PROMPT_MAX} characters.`);
  const photoIds = Array.isArray(body.photoIds) ? [...new Set(body.photoIds.filter((id): id is string => typeof id === 'string'))] : [];
  if (photoIds.some((id) => !roomIds.includes(id))) throw new HttpError(400, 'photo_not_found', 'One of these photos is no longer on this property. Pick again.');
  const max = maxProPhotos(duration);
  if (photoIds.length < PRO_MIN_PHOTOS || photoIds.length > max) {
    throw new HttpError(400, 'invalid_photos', `A ${duration}-second video takes ${PRO_MIN_PHOTOS} to ${max} photos.`);
  }
  return { photoIds, duration, aspect, prompt };
};

/** A light JPEG copy per photo: Muse takes 11 MB in total, and this copy outlives a photo she removes later. */
const copyPhotos = (rowId: string, photos: readonly PostMaterial[]): Promise<string[]> =>
  Promise.all(photos.map(async (photo, i) => {
    const source = await getObject(photo.r2Key);
    if (!source) throw new Error(`Photo ${photo.id} is missing from storage`);
    const jpeg = await sharp(source).rotate().resize({ width: 1600, height: 1600, fit: 'inside', withoutEnlargement: true }).jpeg({ quality: 86 }).toBuffer();
    const key = await uploadToR2(`listing-videos/${rowId}/photo-${i}.jpg`, jpeg);
    if (!key) throw new Error('R2 is not configured');
    return key;
  }));

/** Sends the copied photos to one model and keeps its task on the row. */
const sendTo = async (model: MuseModel, id: string, props: ProProps, photoKeys: string[]): Promise<void> => {
  const urls = await Promise.all(photoKeys.map((key) => getPresignedUrl(key, 24 * 3600)));
  const imageUrls = urls.filter((url): url is string => url !== null);
  const taskId = await submitMuseVideo({ model, prompt: props.prompt, imageUrls, aspect: props.aspect, duration: props.duration });
  const now = new Date();
  await prisma.listingVideo.updateMany({ where: { id, status: 'preparing' }, data: { props: asJson({ ...props, photoKeys, taskId, model }), renderStartedAt: now, updatedAt: now } });
};

const submit = async (row: ListingVideo, photos: readonly PostMaterial[]): Promise<void> => {
  const props = propsOf(row);
  const photoKeys = await copyPhotos(row.id, photos);
  try {
    await sendTo(MUSE_VIDEO_MODEL, row.id, props, photoKeys);
  } catch (err) {
    console.error(`[pro-video] ${row.id} Muse Video did not take it, trying ${MUSE_FALLBACK_MODEL}:`, err);
    await sendTo(MUSE_FALLBACK_MODEL, row.id, props, photoKeys);
  }
};

/**
 * Muse Video failed (reAPI refunds it): the same photos and prompt go to Muse Video 2, once.
 * Returns true while there is a video to wait for. One caller sends it: `updatedAt` sits in the future until then.
 */
const fallBack = async (row: ListingVideo, error: string): Promise<boolean> => {
  const props = propsOf(row);
  if (props.model === MUSE_FALLBACK_MODEL || !props.photoKeys?.length) {
    await fail(row.id, error);
    return false;
  }
  const now = new Date();
  const { count } = await prisma.listingVideo.updateMany({
    where: { id: row.id, status: 'preparing', updatedAt: { lte: now } },
    data: { updatedAt: new Date(now.getTime() + FALLBACK_LEASE_MS) },
  });
  if (count === 0) return true;
  console.warn(`[pro-video] ${row.id} trying ${MUSE_FALLBACK_MODEL} after: ${error}`);
  try {
    await sendTo(MUSE_FALLBACK_MODEL, row.id, props, props.photoKeys);
    return true;
  } catch (err) {
    await fail(row.id, `${error} | ${MUSE_FALLBACK_MODEL}: ${err instanceof Error ? err.message : String(err)}`);
    return false;
  }
};

type DoneTask = Extract<MuseState, { state: 'done' }>;

/**
 * Reserves the save for one caller: every open page checks the same video, and many copies of one clip moving at once
 * are so slow that none gets through. Returns the row to save, or null when someone else is saving it.
 * The making time is kept here, the first time the clip is seen finished, so a slow or repeated save never counts.
 */
const claimSave = async (row: ListingVideo, watched: boolean): Promise<ListingVideo | null> => {
  const props = propsOf(row);
  const now = new Date();
  const seen = props.doneAt ? {} : { doneAt: now.toISOString(), ...(watched ? { genMs: now.getTime() - row.createdAt.getTime() } : {}) };
  const next = asJson({ ...props, ...seen });
  const { count } = await prisma.listingVideo.updateMany({
    where: { id: row.id, status: 'preparing', updatedAt: { lte: now } },
    data: { props: next, updatedAt: new Date(now.getTime() + SAVE_LEASE_MS) },
  });
  return count === 1 ? { ...row, props: next as Prisma.JsonValue } : null;
};

const saveVideo = async (row: ListingVideo, { videoUrl, costMicros }: DoneTask): Promise<void> => {
  const videoKey = await uploadToR2(`listing-videos/${row.id}/video.mp4`, await downloadUrl(videoUrl), 'video/mp4');
  if (!videoKey) throw new Error('R2 is not configured');
  const { doneAt, model = MUSE_VIDEO_MODEL } = propsOf(row);
  const { count } = await prisma.listingVideo.updateMany({
    where: { id: row.id, status: 'preparing' },
    data: { status: 'ready', videoKey, costUsdMicros: costMicros, renderFinishedAt: doneAt ? new Date(doneAt) : new Date() },
  });
  // A save that outlived its lease can run twice; only the one that saved it books the cost.
  if (count === 1) recordCost({ provider: 'reapi', model, usdMicros: costMicros });
};

/** Saves the finished clip unless someone else is doing it. A save that breaks frees the video for the next check. */
const finish = async (row: ListingVideo, task: DoneTask, watched: boolean): Promise<void> => {
  const claimed = await claimSave(row, watched);
  if (!claimed) return;
  try {
    await saveVideo(claimed, task);
  } catch (err) {
    if (Date.now() - row.createdAt.getTime() > GIVE_UP_MS) return void (await fail(row.id, err));
    await prisma.listingVideo.updateMany({ where: { id: row.id, status: 'preparing' }, data: { updatedAt: new Date() } });
    throw err;
  }
};

/** Checks one video being made and saves it when done. Returns false once there is nothing left to wait for. */
const advance = async (id: string): Promise<boolean> => {
  const row = await prisma.listingVideo.findUnique({ where: { id } });
  if (!row || row.status !== 'preparing') return false;
  const now = Date.now();
  const age = now - row.createdAt.getTime();
  const { taskId, duration } = propsOf(row);
  if (!taskId) {
    if (age > SUBMIT_TIMEOUT_MS) await fail(id, 'The video was never sent to Muse');
    return age <= SUBMIT_TIMEOUT_MS;
  }
  const sinceCheck = now - row.updatedAt.getTime();
  if (sinceCheck < LEASE_MS) return true;
  const claim = await prisma.listingVideo.updateMany({ where: { id, status: 'preparing', updatedAt: { lte: new Date(now - LEASE_MS) } }, data: { updatedAt: new Date(now) } });
  if (claim.count === 0) return true;

  const task = await checkMuseVideo(taskId, duration);
  if (task.state === 'done') await finish(row, task, sinceCheck < WATCHED_MS);
  else if (task.state === 'failed') return fallBack(row, task.error);
  else if (age > GIVE_UP_MS) await fail(id, 'Muse took too long');
  else return true;
  return false;
};

/** A missed check (network, reAPI hiccup) is not a failed video: the next one tries again. */
const advanceQuietly = (id: string): Promise<boolean> =>
  advance(id).catch((err: unknown) => {
    console.error(`[pro-video] ${id} check failed:`, err);
    return true;
  });

const makeVideo = async (row: ListingVideo, photos: readonly PostMaterial[]): Promise<void> => {
  const until = Date.now() + WATCH_MS;
  try {
    await submit(row, photos);
  } catch (err) {
    console.error(`[pro-video] ${row.id} could not start:`, err);
    await fail(row.id, err);
    return;
  }
  do await sleep(POLL_MS);
  while (Date.now() < until && (await advanceQuietly(row.id)));
};

/** Moves on every Pro Video still being made in this workspace, after the response is sent. */
export const advanceProVideosLater = (rows: readonly Pick<ListingVideo, 'id' | 'preset' | 'status'>[]): void => {
  const busy = rows.filter((r) => r.preset === PRO_PRESET && r.status === 'preparing');
  if (busy.length > 0) after(() => Promise.all(busy.map((r) => advanceQuietly(r.id))));
};

/** The failed video is not there any more: removed or already tried again, maybe from another page. */
export const failedVideoGone = (): HttpError => new HttpError(404, 'video_not_found', 'This video is no longer in your list. Refresh the page.');

/** Starts one Pro Video and returns its row. It costs PRO_CREDITS for its length, given back if it fails.
 * `replaces`: a failed video this one takes the place of. It goes in the same transaction, so a double tap starts one video,
 * and a short balance keeps the failed one. */
export const startProVideo = async (ws: Workspace, listingId: string, body: Record<string, unknown>, replaces?: string): Promise<ListingVideo> => {
  const rooms = roomsFor(await getListing(ws.id, listingId));
  const input = parseProInput(body, rooms.map((r) => r.id));
  const photos = input.photoIds.flatMap((id) => rooms.find((r) => r.id === id) ?? []);
  const [row] = await createPaidItems(ws, LISTING_VIDEO_REF, async (tx) => {
    if (replaces) {
      const { count } = await tx.listingVideo.deleteMany({ where: { id: replaces, workspaceId: ws.id, status: 'failed' } });
      if (count === 0) throw failedVideoGone();
    }
    return [await tx.listingVideo.create({ data: { workspaceId: ws.id, listingId, preset: PRO_PRESET, durationS: input.duration, props: asJson(input) } })];
  }, PRO_CREDITS[input.duration]);
  if (!row) throw new Error('The video row was not created');
  after(() => makeVideo(row, photos));
  return row;
};

/** Average making time per length over the latest measured videos, all workspaces together. */
export const averageTimes = (rows: readonly Pick<ListingVideo, 'props'>[]): ProAverages => {
  const averageOf = (duration: number): number | null => {
    const times = rows.map(propsOf).flatMap((p) => (p.duration === duration && typeof p.genMs === 'number' && p.genMs <= MAX_MEASURED_MS ? [p.genMs] : []));
    return times.length > 0 ? Math.round(times.reduce((sum, ms) => sum + ms, 0) / times.length) : null;
  };
  return Object.fromEntries(PRO_DURATIONS.map((d) => [d, averageOf(d)])) as ProAverages;
};

const measuredAverages = async (): Promise<ProAverages> =>
  averageTimes(await prisma.listingVideo.findMany({ where: { preset: PRO_PRESET, status: 'ready' }, orderBy: { createdAt: 'desc' }, take: AVERAGE_SAMPLE, select: { props: true } }));

/** How long each Pro Video being made in `rows` usually takes. Asks the database only when there is one. */
export const expectedTimes = async (rows: readonly Pick<ListingVideo, 'id' | 'preset' | 'status' | 'durationS'>[]): Promise<Map<string, number>> => {
  const busy = rows.filter((r) => r.preset === PRO_PRESET && r.status === 'preparing');
  if (busy.length === 0) return new Map();
  const averages = await measuredAverages();
  return new Map(busy.flatMap(({ id, durationS }) => {
    const ms = isProDuration(durationS) ? averages[durationS] : null;
    return ms === null ? [] : [[id, ms] as const];
  }));
};

export const listProVideos = async (ws: Workspace, listingId: string): Promise<ProVideosResponse> => {
  await getListing(ws.id, listingId);
  const [rows, averageMs] = await Promise.all([
    prisma.listingVideo.findMany({ where: { workspaceId: ws.id, listingId, preset: PRO_PRESET }, orderBy: { createdAt: 'desc' }, take: 30 }),
    measuredAverages(),
  ]);
  advanceProVideosLater(rows);
  const calendars = await videoCalendars(ws.id, rows.map((r) => r.id));
  const videos = await Promise.all(rows.map(async (r) => ({ ...(await toListingVideoDto(r)), calendar: calendars.get(r.id) ?? null, prompt: propsOf(r).prompt || null })));
  return { videos, averageMs };
};

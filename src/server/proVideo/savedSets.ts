// server-only — never import from a 'use client' file.
// The last photo sets suggested for a home, asked for in the app or by the chat connector. The listing page opens with
// them, so a video made in chat shows its photos there too, on any device. One small file per home.

import type { Workspace } from '@prisma/client';
import { prisma } from '../../lib/db';
import { PRO_DURATIONS, PRO_PRESET, isProDuration, isProRatio, type ProDuration, type ProRatio } from '../../lib/proVideo';
import type { ProBatchesResponse, SavedProSets } from '../../types/business/proVideos';
import { proSetsKey } from '../storage/keys';
import { getObject, putObject } from '../storage/objectStore';
import { propsOf } from './jobs';

type OwnerId = Pick<Workspace, 'id'>;
type Settings = { aspect: ProRatio; duration: ProDuration | null };

/** Keeps these sets and returns when. A failed save only means the page cannot show them later, so it never throws. */
export const saveSets = async (ws: OwnerId, listingId: string, { aspect, duration }: Settings, { sets }: ProBatchesResponse): Promise<string> => {
  const saved: SavedProSets = { aspect, duration, sets, at: new Date().toISOString() };
  await putObject(proSetsKey(ws.id, listingId), Buffer.from(JSON.stringify(saved), 'utf8'), 'application/json')
    .catch((err: unknown) => console.error(`[pro-video] could not keep the photo sets of ${listingId}:`, err));
  return saved.at;
};

/** Videos made before sets were kept (2026-12-30): the photos of the latest one, as a single set. */
const fromLastVideo = async (ws: OwnerId, listingId: string): Promise<SavedProSets | null> => {
  const row = await prisma.listingVideo.findFirst({
    where: { workspaceId: ws.id, listingId, preset: PRO_PRESET, status: { not: 'failed' } }, orderBy: { createdAt: 'desc' }, select: { props: true, createdAt: true },
  });
  if (!row) return null;
  const { aspect, duration, photoIds } = propsOf(row);
  if (!isProRatio(aspect) || !isProDuration(duration) || !Array.isArray(photoIds)) return null;
  const batches = [{ title: 'Your last video', reason: 'The photos used in the last video of this home.', photoIds }];
  const sets = Object.fromEntries(PRO_DURATIONS.map((d) => [d, { batches: d === duration ? batches : [], checked: true }])) as SavedProSets['sets'];
  return { aspect, duration, sets, at: row.createdAt.toISOString(), fromVideo: true };
};

/** The sets kept for this home, or null when none were suggested and no video was made. */
export const readSets = async (ws: OwnerId, listingId: string): Promise<SavedProSets | null> => {
  const file = await getObject(proSetsKey(ws.id, listingId));
  if (!file) return fromLastVideo(ws, listingId);
  try {
    return JSON.parse(file.toString('utf8')) as SavedProSets;
  } catch {
    return null;
  }
};

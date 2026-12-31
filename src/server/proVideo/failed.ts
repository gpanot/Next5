// server-only — never import from a 'use client' file.
// A Pro Video that could not be made: try it again with the same settings, or take it off the list.
// Both give its credits back first: the refund looks for the failed row, so the row must still be there.

import { after } from 'next/server';
import type { ListingVideo, Workspace } from '@prisma/client';
import { prisma } from '../../lib/db';
import { PRO_PRESET } from '../../lib/proVideo';
import { deleteFromR2 } from '../../lib/r2';
import { refundFailedItems } from '../credits/itemCharge';
import { HttpError } from '../http';
import { failedVideoGone, propsOf, startProVideo } from './jobs';

const getFailed = async (ws: Workspace, listingId: string, id: string): Promise<ListingVideo> => {
  const row = await prisma.listingVideo.findFirst({ where: { id, workspaceId: ws.id, listingId, preset: PRO_PRESET } });
  if (!row) throw failedVideoGone();
  if (row.status !== 'failed') throw new HttpError(409, 'video_not_failed', 'Only a video that could not be made can be tried again or removed.');
  return row;
};

/** The photo copies made for the video. The home's own photos are other files and stay. */
const deleteCopiesLater = (row: ListingVideo): void => {
  const keys = propsOf(row).photoKeys ?? [];
  if (keys.length === 0) return;
  after(async () => {
    const results = await Promise.allSettled(keys.map((key) => deleteFromR2(key)));
    if (results.some((r) => r.status === 'rejected')) console.error(`[pro-video] ${row.id} some photo copies were not deleted`);
  });
};

/** Starts the same video again; the new one takes the place of the failed one. */
export const retryProVideo = async (ws: Workspace, listingId: string, id: string): Promise<void> => {
  const row = await getFailed(ws, listingId, id);
  const { photoIds, duration, aspect, prompt } = propsOf(row);
  await refundFailedItems(ws.id);
  await startProVideo(ws, listingId, { photoIds, duration, aspect, prompt }, row.id);
  deleteCopiesLater(row);
};

export const removeFailedProVideo = async (ws: Workspace, listingId: string, id: string): Promise<void> => {
  const row = await getFailed(ws, listingId, id);
  await refundFailedItems(ws.id);
  const { count } = await prisma.listingVideo.deleteMany({ where: { id: row.id, status: 'failed' } });
  if (count > 0) deleteCopiesLater(row);
};

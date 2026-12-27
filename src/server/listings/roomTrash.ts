// server-only — never import from a 'use client' file.
// Removing a property photo: it leaves the property at once, its file stays 7 days so she can undo,
// then the daily cron deletes the file.

import { prisma } from '../../lib/db';
import { HttpError } from '../http';
import { deleteObject, getObject } from '../storage/objectStore';
import { thumbKeyOf } from '../storage/thumbs';
import { MAX_ROOMS_PER_LISTING, getListing } from './listings';
import { mapLimit } from './mapLimit';

/** How long a removed photo can be restored. */
export const ROOM_RESTORE_DAYS = 7;
const RESTORE_MS = ROOM_RESTORE_DAYS * 24 * 60 * 60 * 1000;
/** Files deleted per cron run; the rest wait for the next day. */
const PURGE_BATCH = 200;
/** `r2Key` of a row with no file behind it. */
const NO_FILE = 'pending';

const cutoff = (now: Date): Date => new Date(now.getTime() - RESTORE_MS);
const gone = () => new HttpError(404, 'room_not_restorable', 'That photo can no longer be restored. Add it again.');

/** Takes a photo off the property. The file stays until `purgeRemovedRooms`. */
export const removeRoom = async (workspaceId: string, listingId: string, materialId: string): Promise<void> => {
  const { count } = await prisma.postMaterial.updateMany({ where: { id: materialId, workspaceId, listingId, archivedAt: null }, data: { archivedAt: new Date() } });
  if (count === 0) throw new HttpError(404, 'room_not_found', 'That photo is no longer on this property.');
};

/** Undo of `removeRoom`: the photo is back in its old place. Safe to call twice. */
export const restoreRoom = async (workspaceId: string, listingId: string, materialId: string, now = new Date()): Promise<void> => {
  const listing = await getListing(workspaceId, listingId);
  if (listing.materials.some((m) => m.id === materialId)) return;
  const removed = { id: materialId, workspaceId, listingId, archivedAt: { gt: cutoff(now) }, r2Key: { not: NO_FILE } };
  const material = await prisma.postMaterial.findFirst({ where: removed });
  if (!material) throw gone();
  // She already added the same Zillow photo back: restoring would show it twice.
  if (material.sourceUrl && listing.materials.some((m) => m.sourceUrl === material.sourceUrl)) return;
  if (listing.materials.length >= MAX_ROOMS_PER_LISTING) {
    throw new HttpError(400, 'too_many_rooms', `A property can hold up to ${MAX_ROOMS_PER_LISTING} photos. Remove one first.`);
  }
  // Photos removed before files were kept have no file left.
  if (!(await getObject(material.r2Key))) throw gone();
  const { count } = await prisma.postMaterial.updateMany({ where: removed, data: { archivedAt: null } });
  if (count === 0) throw gone();
};

/** Daily cron: deletes the files of photos removed more than 7 days ago. A failed delete is tried again the next day. */
export const purgeRemovedRooms = async (now = new Date()): Promise<number> => {
  const rows = await prisma.postMaterial.findMany({
    where: { archivedAt: { lte: cutoff(now) }, r2Key: { not: NO_FILE } },
    orderBy: { archivedAt: 'asc' },
    take: PURGE_BATCH,
    select: { id: true, r2Key: true },
  });
  const done = await mapLimit(rows, 10, async ({ id, r2Key }) => {
    try {
      await Promise.all([deleteObject(r2Key), deleteObject(thumbKeyOf(r2Key))]);
      await prisma.postMaterial.update({ where: { id }, data: { r2Key: NO_FILE } });
      return true;
    } catch (err) {
      console.error('[roomTrash] purge', id, err instanceof Error ? err.message : err);
      return false;
    }
  });
  return done.filter(Boolean).length;
};

// server-only — never import from a 'use client' file.

import type { Prisma } from '@prisma/client';
import { prisma } from '../../lib/db';
import type { ListingPhotoDto } from '../../types/business/batches';
import { toItemDto } from './dto';
import { advanceBatch } from './poll';

/** Older photos stay in the Library. */
const MAX_PHOTOS = 120;

const batchWhere = (workspaceId: string, listingId: string): Prisma.BatchWhereInput => ({ workspaceId, listingId, preview: false, variation: false });

/** Moves the listing's unfinished batches forward, waiting at most `waitMs`. Returns the full ticks for `after()` to keep alive. */
export const advanceListingPhotos = async (workspaceId: string, listingId: string, waitMs: number): Promise<Promise<void>[]> => {
  const active = await prisma.batch.findMany({ where: { ...batchWhere(workspaceId, listingId), status: { in: ['queued', 'generating'] } }, select: { id: true } });
  const advanced = await Promise.all(active.map((b) => advanceBatch(b.id, waitMs)));
  return advanced.map(({ tick }) => tick);
};

/** Every photo made for a listing across its batches: newest batch first, each in the order it was asked for. */
export const listListingPhotos = async (workspaceId: string, listingId: string): Promise<ListingPhotoDto[]> => {
  const items = await prisma.batchItem.findMany({
    where: { archivedAt: null, batch: batchWhere(workspaceId, listingId) },
    orderBy: [{ batch: { createdAt: 'desc' } }, { createdAt: 'asc' }, { id: 'asc' }],
    take: MAX_PHOTOS,
    include: { batch: { select: { name: true, highRes: true } } },
  });
  const slots = await prisma.postSlot.findMany({ where: { itemId: { in: items.map((i) => i.id) } }, select: { itemId: true, scheduledFor: true, status: true } });
  const slotOf = new Map(slots.map((s) => [s.itemId, s]));
  return Promise.all(items.map(async (item) => ({
    ...(await toItemDto(item, slotOf.get(item.id) ?? null)),
    batchId: item.batchId,
    batchName: item.batch.name,
    highRes: item.batch.highRes,
  })));
};

import type { Workspace } from '@prisma/client';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { prisma } from '../../../src/lib/db';
import { listListingPhotos } from '../../../src/server/generation/listingPhotos';
import { createListing } from '../../../src/server/listings/listings';
import { at, createTestWorkspace, resetBusinessTables } from '../../helpers/db';

beforeEach(resetBusinessTables);
afterAll(() => prisma.$disconnect());

const addBatch = async (ws: Workspace, listingId: string | null, name: string, day: string, over: { preview?: boolean; archived?: boolean } = {}) =>
  prisma.batch.create({
    data: {
      workspaceId: ws.id, kind: 'brand_theme', name, listingId, formats: ['story_9_16'], createdAt: at(day), preview: over.preview ?? false,
      items: { create: { format: 'story_9_16', prompt: 'p', pendingRefundKey: name, archivedAt: over.archived ? at(day) : null } },
    },
  });

describe('listListingPhotos', () => {
  it('returns every photo of the property across batches, newest first, and nothing else', async () => {
    const ws = await createTestWorkspace('brand');
    const home = await createListing(ws, { label: '1 Oak St', attest: true, visibleAiTag: false });
    const other = await createListing(ws, { label: '2 Elm St', attest: true, visibleAiTag: false });
    await addBatch(ws, home.id, 'older', '2026-09-01T10:00:00Z');
    const newer = await addBatch(ws, home.id, 'newer', '2026-09-02T10:00:00Z');
    await addBatch(ws, home.id, 'preview', '2026-09-03T10:00:00Z', { preview: true });
    await addBatch(ws, home.id, 'archived', '2026-09-03T10:00:00Z', { archived: true });
    await addBatch(ws, other.id, 'other home', '2026-09-03T10:00:00Z');
    await addBatch(ws, null, 'no home', '2026-09-03T10:00:00Z');

    const photos = await listListingPhotos(ws.id, home.id);
    expect(photos.map((p) => p.batchName)).toEqual(['newer', 'older']);
    expect(photos[0]).toMatchObject({ batchId: newer.id, status: 'queued', highRes: false, url: null });
  });

  it('does not show another workspace the photos', async () => {
    const mine = await createTestWorkspace('brand');
    const theirs = await createTestWorkspace('brand');
    const home = await createListing(theirs, { label: '1 Oak St', attest: true, visibleAiTag: false });
    await addBatch(theirs, home.id, 'theirs', '2026-09-01T10:00:00Z');
    expect(await listListingPhotos(mine.id, home.id)).toEqual([]);
  });
});

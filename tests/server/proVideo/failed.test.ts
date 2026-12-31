import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { prisma } from '../../../src/lib/db';
import { createTestWorkspace, resetBusinessTables } from '../../helpers/db';

const later: (() => unknown)[] = [];
const r2 = vi.hoisted(() => ({ remove: vi.fn<(key: string) => Promise<void>>() }));
vi.mock('next/server', async (original) => ({ ...(await original<object>()), after: (fn: () => unknown) => later.push(fn) }));
vi.mock('../../../src/lib/r2', async (original) => ({ ...(await original<object>()), deleteFromR2: r2.remove, getCachedMediaUrl: async (key: string) => `https://r2.test/${key}` }));

const { startProVideo } = await import('../../../src/server/proVideo/jobs');
const { removeFailedProVideo, retryProVideo } = await import('../../../src/server/proVideo/failed');
const { addRoom, createListing } = await import('../../../src/server/listings/listings');

beforeEach(async () => {
  later.length = 0;
  r2.remove.mockReset().mockResolvedValue(undefined);
  await resetBusinessTables();
});
afterAll(() => prisma.$disconnect());

const balance = async (workspaceId: string) => (await prisma.creditLedger.aggregate({ where: { workspaceId }, _sum: { delta: true } }))._sum.delta ?? 0;

/** A Pro Video in `status`, charged and not refunded yet. */
const made = async (status: 'failed' | 'ready' | 'preparing') => {
  const ws = await createTestWorkspace('brand');
  const listing = await createListing(ws, { label: '1 Main St', attest: true, visibleAiTag: false });
  const rooms = await Promise.all([1, 2].map(() => addRoom(ws, listing.id, Buffer.from('89504e47', 'hex'), null)));
  const body = { photoIds: rooms.map((r) => r.id), duration: 10, aspect: '16:9', prompt: 'Tour' };
  const { id } = await startProVideo(ws, listing.id, body);
  await prisma.listingVideo.update({ where: { id }, data: { status, props: { ...body, photoKeys: ['a.jpg'], taskId: 't1', model: 'muse-video-2' } } });
  later.length = 0;
  return { ws, listing, id, body };
};

describe('a Pro Video that failed', () => {
  it('starts again with the same settings, in place of the failed one, for the price of one video', async () => {
    const { ws, listing, id, body } = await made('failed');
    const before = await balance(ws.id);
    await retryProVideo(ws, listing.id, id);
    const rows = await prisma.listingVideo.findMany();
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ status: 'preparing', preset: 'pro', durationS: 10, props: body });
    expect(rows[0]?.props).not.toHaveProperty('taskId');
    expect(rows[0]?.id).not.toBe(id);
    expect(await balance(ws.id)).toBe(before);
  });

  it('starts one video on a double tap', async () => {
    const { ws, listing, id } = await made('failed');
    const before = await balance(ws.id);
    const results = await Promise.allSettled([retryProVideo(ws, listing.id, id), retryProVideo(ws, listing.id, id)]);
    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    expect(await prisma.listingVideo.count()).toBe(1);
    expect(await balance(ws.id)).toBe(before);
  });

  it('keeps the failed video when one of its photos is gone', async () => {
    const { ws, listing, id, body } = await made('failed');
    await prisma.postMaterial.delete({ where: { id: body.photoIds[0] } });
    await expect(retryProVideo(ws, listing.id, id)).rejects.toMatchObject({ code: 'photo_not_found' });
    expect(await prisma.listingVideo.count({ where: { id } })).toBe(1);
  });

  it('gives the credit back before it is removed, and deletes only its own photo copies', async () => {
    const { ws, listing, id } = await made('failed');
    const before = await balance(ws.id);
    await removeFailedProVideo(ws, listing.id, id);
    expect(await prisma.listingVideo.count()).toBe(0);
    expect(await balance(ws.id)).toBe(before + 1);
    for (const fn of later.splice(0)) await fn();
    expect(r2.remove.mock.calls).toEqual([['a.jpg']]);
    expect(await prisma.postMaterial.count({ where: { listingId: listing.id } })).toBe(2);
  });

  it.each(['ready', 'preparing'] as const)('never touches a %s video', async (status) => {
    const { ws, listing, id } = await made(status);
    await expect(removeFailedProVideo(ws, listing.id, id)).rejects.toMatchObject({ code: 'video_not_failed' });
    await expect(retryProVideo(ws, listing.id, id)).rejects.toMatchObject({ code: 'video_not_failed' });
    expect(await prisma.listingVideo.count({ where: { id, status } })).toBe(1);
  });

  it("does not touch another workspace's video", async () => {
    const { listing, id } = await made('failed');
    const other = await createTestWorkspace('brand');
    await expect(removeFailedProVideo(other, listing.id, id)).rejects.toMatchObject({ code: 'video_not_found' });
    expect(await prisma.listingVideo.count({ where: { id } })).toBe(1);
  });
});

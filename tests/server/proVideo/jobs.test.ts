import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { prisma } from '../../../src/lib/db';
import type { MuseState } from '../../../src/server/proVideo/museVideo';
import { createTestWorkspace, resetBusinessTables } from '../../helpers/db';

const later: (() => unknown)[] = [];
const muse = vi.hoisted(() => ({ check: vi.fn<() => Promise<MuseState>>(), submit: vi.fn<(input: { model?: string }) => Promise<string>>(), cost: vi.fn(), download: vi.fn<() => Promise<Buffer>>() }));
vi.mock('next/server', async (original) => ({ ...(await original<object>()), after: (fn: () => unknown) => later.push(fn) }));
vi.mock('../../../src/server/proVideo/museVideo', () => ({ MUSE_VIDEO_MODEL: 'muse-video', MUSE_FALLBACK_MODEL: 'muse-video-2', submitMuseVideo: muse.submit, checkMuseVideo: muse.check }));
// The real one writes without waiting, which can collide with the table reset of the next test.
vi.mock('../../../src/server/costs/ledger', async (original) => ({ ...(await original<object>()), recordCost: muse.cost }));
vi.mock('../../../src/server/shorts/download', () => ({ downloadUrl: muse.download }));
vi.mock('../../../src/lib/r2', async (original) => ({
  ...(await original<object>()),
  uploadToR2: async (key: string) => key,
  getPresignedUrl: async (key: string) => `https://r2.test/${key}`,
  getCachedMediaUrl: async (key: string) => `https://r2.test/${key}`,
}));

const { listProVideos, startProVideo } = await import('../../../src/server/proVideo/jobs');
const { listWorkspaceVideos } = await import('../../../src/server/realtorVideo/library');
const { addRoom, createListing } = await import('../../../src/server/listings/listings');
const { refundFailedItems } = await import('../../../src/server/credits/itemCharge');

beforeEach(async () => {
  later.length = 0;
  muse.check.mockReset();
  muse.submit.mockReset().mockResolvedValue('t2');
  muse.cost.mockReset();
  muse.download.mockReset().mockResolvedValue(Buffer.from('mp4'));
  await resetBusinessTables();
});
afterAll(() => prisma.$disconnect());

const runLater = async () => { for (const fn of later.splice(0)) await fn(); };
const balance = async (workspaceId: string) => (await prisma.creditLedger.aggregate({ where: { workspaceId }, _sum: { delta: true } }))._sum.delta ?? 0;

/** A started video whose Muse task was sent 2 minutes ago and last checked `checkedS` ago. */
const started = async (checkedS: number, duration: 10 | 20 = 10) => {
  const ws = await createTestWorkspace('brand');
  const listing = await createListing(ws, { label: '1 Main St', attest: true, visibleAiTag: false });
  const rooms = await Promise.all([1, 2].map(() => addRoom(ws, listing.id, Buffer.from('89504e47', 'hex'), null)));
  await startProVideo(ws, listing.id, { photoIds: rooms.map((r) => r.id), duration, aspect: '16:9', prompt: 'Tour' });
  later.length = 0;
  await prisma.$executeRaw`UPDATE listing_videos SET props = props || '{"taskId":"t1"}', created_at = now() - interval '120 seconds', updated_at = now() - make_interval(secs => ${checkedS})`;
  return { ws, listing };
};

describe('Pro Video jobs', () => {
  it('charges 1 credit, saves the finished clip and records its making time', async () => {
    const { ws, listing } = await started(10);
    const charged = await balance(ws.id);
    muse.check.mockResolvedValue({ state: 'done', videoUrl: 'https://v', costMicros: 100_000 });
    expect((await listProVideos(ws, listing.id)).videos[0]).toMatchObject({ status: 'preparing', aspect: '16:9', durationS: 10, prompt: 'Tour' });
    await runLater();
    const { videos, averageMs } = await listProVideos(ws, listing.id);
    expect(videos[0]?.status).toBe('ready');
    expect(videos[0]?.videoUrl).toContain('video.mp4');
    expect(muse.cost).toHaveBeenCalledOnce();
    expect(averageMs[10]).toBeGreaterThan(115_000);
    expect(averageMs[10]).toBeLessThan(130_000);
    expect(await prisma.creditLedger.count({ where: { workspaceId: ws.id, refType: 'listing_video' } })).toBe(1);
    expect(await balance(ws.id)).toBe(charged);
  });

  it('leaves the time out of the average when nobody was watching', async () => {
    const { ws, listing } = await started(100);
    muse.check.mockResolvedValue({ state: 'done', videoUrl: 'https://v', costMicros: 100_000 });
    await listProVideos(ws, listing.id);
    await runLater();
    const { videos, averageMs } = await listProVideos(ws, listing.id);
    expect(videos[0]?.status).toBe('ready');
    expect(averageMs).toEqual({ 10: null, 20: null });
  });

  it('tells the Library and the floating box the usual time for that length', async () => {
    const { ws, listing } = await started(10);
    const list = () => listWorkspaceVideos(ws, { active: true, limit: 20 });
    expect((await list())[0]?.expectedMs).toBeNull();
    const row = (durationS: number, genMs: number) => ({ workspaceId: ws.id, listingId: listing.id, preset: 'pro', status: 'ready', durationS, props: { duration: durationS, genMs } });
    await prisma.listingVideo.createMany({ data: [row(10, 100_000), row(10, 140_000), row(20, 400_000)] });
    expect((await list()).map((v) => v.expectedMs)).toEqual([120_000]);
    expect((await listWorkspaceVideos(ws, { active: false, limit: 60 })).filter((v) => v.expectedMs !== null)).toHaveLength(1);
  });

  it('gives the credit back when Muse fails', async () => {
    const { ws, listing } = await started(10);
    const before = await balance(ws.id);
    muse.check.mockResolvedValue({ state: 'failed', error: 'refused' });
    await listProVideos(ws, listing.id);
    await runLater();
    expect((await listProVideos(ws, listing.id)).videos[0]?.status).toBe('failed');
    expect(await refundFailedItems(ws.id)).toBe(1);
    expect(await balance(ws.id)).toBe(before + 1);
  });

  it('charges 2 credits for 20 seconds, and gives both back when it fails', async () => {
    const { ws, listing } = await started(10, 20);
    const charge = await prisma.creditLedger.aggregate({ where: { workspaceId: ws.id, refType: 'listing_video' }, _sum: { delta: true } });
    expect(charge._sum.delta).toBe(-2);
    const before = await balance(ws.id);
    muse.check.mockResolvedValue({ state: 'failed', error: 'refused' });
    await listProVideos(ws, listing.id);
    await runLater();
    await refundFailedItems(ws.id);
    expect(await balance(ws.id)).toBe(before + 2);
  });

  it('copies a finished clip once, however many pages are checking it', async () => {
    const { ws, listing } = await started(10);
    muse.check.mockResolvedValue({ state: 'done', videoUrl: 'https://v', costMicros: 100_000 });
    let release = (): void => undefined;
    muse.download.mockImplementation(() => new Promise((resolve) => { release = () => resolve(Buffer.from('mp4')); }));
    await listProVideos(ws, listing.id);
    const saving = runLater();
    await vi.waitFor(() => expect(muse.download).toHaveBeenCalledOnce());
    // A minute into a slow copy, other pages check again.
    await prisma.$executeRaw`UPDATE listing_videos SET updated_at = updated_at - interval '60 seconds'`;
    for (let i = 0; i < 3; i++) await listProVideos(ws, listing.id);
    await runLater();
    expect(muse.download).toHaveBeenCalledOnce();
    release();
    await saving;
    expect((await listProVideos(ws, listing.id)).videos[0]?.status).toBe('ready');
    expect(muse.cost).toHaveBeenCalledOnce();
  });

  it('tries a broken save again and keeps the first finish time', async () => {
    const { ws, listing } = await started(10);
    muse.check.mockResolvedValue({ state: 'done', videoUrl: 'https://v', costMicros: 100_000 });
    muse.download.mockRejectedValueOnce(new Error('timeout'));
    await listProVideos(ws, listing.id);
    await runLater();
    // 100 s later the next page load checks again.
    await prisma.$executeRaw`UPDATE listing_videos SET created_at = created_at - interval '100 seconds', updated_at = updated_at - interval '100 seconds'`;
    await listProVideos(ws, listing.id);
    await runLater();
    const { videos, averageMs } = await listProVideos(ws, listing.id);
    expect(videos[0]?.status).toBe('ready');
    expect(averageMs[10]).toBeLessThan(130_000);
  });

  /** `started` with its photos copied, so Muse Video 2 can take over. */
  const startedWithPhotos = async () => {
    const made = await started(10);
    await prisma.$executeRaw`UPDATE listing_videos SET props = props || '{"photoKeys":["a.jpg","b.jpg"]}'`;
    return made;
  };
  const checkAgain = async (ws: Parameters<typeof listProVideos>[0], listingId: string) => {
    await prisma.$executeRaw`UPDATE listing_videos SET updated_at = now() - interval '10 seconds'`;
    await listProVideos(ws, listingId);
    await runLater();
  };

  it('sends a failed video to Muse Video 2 and books the cost on that model', async () => {
    const { ws, listing } = await startedWithPhotos();
    const charged = await balance(ws.id);
    muse.check.mockResolvedValueOnce({ state: 'failed', error: '80003' });
    await listProVideos(ws, listing.id);
    await runLater();
    expect(muse.submit).toHaveBeenCalledExactlyOnceWith({ model: 'muse-video-2', prompt: 'Tour', imageUrls: ['https://r2.test/a.jpg', 'https://r2.test/b.jpg'], aspect: '16:9', duration: 10 });
    expect((await prisma.listingVideo.findFirstOrThrow()).props).toMatchObject({ taskId: 't2', model: 'muse-video-2' });
    muse.check.mockResolvedValue({ state: 'done', videoUrl: 'https://v', costMicros: 100_000 });
    await checkAgain(ws, listing.id);
    expect((await listProVideos(ws, listing.id)).videos[0]?.status).toBe('ready');
    expect(muse.cost).toHaveBeenCalledExactlyOnceWith({ provider: 'reapi', model: 'muse-video-2', usdMicros: 100_000 });
    expect(await refundFailedItems(ws.id)).toBe(0);
    expect(await balance(ws.id)).toBe(charged);
  });

  it('fails and refunds when Muse Video 2 fails too, without a third try', async () => {
    const { ws, listing } = await startedWithPhotos();
    muse.check.mockResolvedValue({ state: 'failed', error: '80003' });
    await listProVideos(ws, listing.id);
    await runLater();
    await checkAgain(ws, listing.id);
    expect((await listProVideos(ws, listing.id)).videos[0]?.status).toBe('failed');
    expect(muse.submit).toHaveBeenCalledOnce();
    expect(await refundFailedItems(ws.id)).toBe(1);
  });

  it('sends the fallback once, however many pages are checking', async () => {
    const { ws, listing } = await startedWithPhotos();
    muse.check.mockResolvedValue({ state: 'failed', error: '80003' });
    let release = (): void => undefined;
    muse.submit.mockImplementation(() => new Promise((resolve) => { release = () => resolve('t2'); }));
    await listProVideos(ws, listing.id);
    const sending = runLater();
    await vi.waitFor(() => expect(muse.submit).toHaveBeenCalledOnce());
    await prisma.$executeRaw`UPDATE listing_videos SET updated_at = updated_at - interval '60 seconds'`;
    for (let i = 0; i < 3; i++) await listProVideos(ws, listing.id);
    await runLater();
    expect(muse.submit).toHaveBeenCalledOnce();
    release();
    await sending;
    expect((await listProVideos(ws, listing.id)).videos[0]?.status).toBe('preparing');
  });

  it('keeps going when a check cannot reach reAPI', async () => {
    const { ws, listing } = await started(10);
    muse.check.mockRejectedValue(new Error('timeout'));
    await listProVideos(ws, listing.id);
    await runLater();
    expect((await listProVideos(ws, listing.id)).videos[0]?.status).toBe('preparing');
  });
});

import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { prisma } from '../../../src/lib/db';
import { PRO_DURATIONS } from '../../../src/lib/proVideo';
import { createTestWorkspace, resetBusinessTables } from '../../helpers/db';

vi.mock('next/server', async (original) => ({ ...(await original<object>()), after: () => undefined }));
const suggest = vi.hoisted(() => vi.fn());
vi.mock('../../../src/server/proVideo/batches', () => ({ suggestBatches: suggest }));
const zillow = vi.hoisted(() => ({ start: vi.fn(), refresh: vi.fn() }));
vi.mock('../../../src/server/listings/zillowImport', () => ({ startZillowImport: zillow.start, refreshZillowImport: zillow.refresh }));
vi.mock('../../../src/lib/r2', async (original) => ({ ...(await original<object>()), getCachedMediaUrl: async (key: string) => `https://r2.test/${key}` }));
vi.mock('../../../src/server/proVideo/prompts', () => ({ readPrompts: async () => ['Our style'] }));

const { addHome, getHomeVideo, makeHomeVideo } = await import('../../../src/server/mcp/homeVideos');
const { addRoom } = await import('../../../src/server/listings/listings');

beforeEach(async () => {
  vi.clearAllMocks();
  await resetBusinessTables();
  suggest.mockImplementation(async (rooms: { id: string }[]) => {
    const batches = [{ title: 'Tour', reason: '', photoIds: rooms.map((r) => r.id) }];
    return { sets: Object.fromEntries(PRO_DURATIONS.map((d) => [d, { batches, checked: true }])) };
  });
});
afterAll(() => prisma.$disconnect());

const setup = async (photos = 2) => {
  const ws = await createTestWorkspace('brand');
  const caller = { userId: ws.ownerUserId, email: 'a@acme.test', defaultWorkspaceId: ws.id, clientId: 'c' };
  const { home_id: homeId } = await addHome(caller, { address: '1 Main St', representsHome: true });
  for (let i = 0; i < photos; i++) await addRoom(ws, homeId, Buffer.from('89504e47', 'hex'), null);
  return { ws, caller, homeId };
};
const videos = (workspaceId: string) => prisma.listingVideo.count({ where: { workspaceId } });
const yes = { lengthSeconds: 20, format: '16:9', confirmed: true };

describe('home videos from chat', () => {
  it('needs the user to represent the home', async () => {
    const { caller } = await setup();
    await expect(addHome(caller, { address: '2 Main St', representsHome: false })).rejects.toThrow('represent');
  });

  it('asks for photos, then finds the same home by its address', async () => {
    const { ws, caller, homeId } = await setup(0);
    expect(await addHome(caller, { address: '1 main st', representsHome: true })).toMatchObject({ home_id: homeId, status: 'needs_photos', photos: 0 });
    for (let i = 0; i < 2; i++) await addRoom(ws, homeId, Buffer.from('89504e47', 'hex'), null);
    expect(await addHome(caller, { address: '1 Main St', representsHome: true })).toMatchObject({ home_id: homeId, status: 'ready', photos: 2 });
  });

  it('imports a Zillow home in one call', async () => {
    const { ws, caller, homeId } = await setup();
    const listing = await prisma.listing.findUniqueOrThrow({ where: { id: homeId } });
    zillow.start.mockResolvedValue(listing);
    zillow.refresh.mockResolvedValue(listing);
    expect(await addHome(caller, { zillowUrl: 'https://www.zillow.com/homedetails/1-Main-St/12345_zpid/', representsHome: true })).toMatchObject({ status: 'ready' });
    expect(zillow.start).toHaveBeenCalledWith(expect.objectContaining({ id: ws.id }), expect.any(String), true);
  });

  it('makes nothing until the user confirmed, and lists every option', async () => {
    const { ws, caller, homeId } = await setup();
    const ask = await makeHomeVideo(caller, { homeId, lengthSeconds: 10, format: '9:16' });
    expect(ask).toMatchObject({
      status: 'needs_confirmation', last_choice: null, style: 'Our style', cost_credits: 1,
      length_options: PRO_DURATIONS.map((d) => ({ length_seconds: d })),
      format_options: [{ format: '9:16', label: '9:16 (to post on Instagram, TikTok)' }, { format: '16:9', label: '16:9 (to post on YouTube, LinkedIn)' }],
    });
    // A yes without a length still asks.
    expect(await makeHomeVideo(caller, { homeId, format: '9:16', confirmed: true })).toMatchObject({ status: 'needs_confirmation' });
    expect(await videos(ws.id)).toBe(0);
    expect(suggest).not.toHaveBeenCalled();
  });

  it('starts the confirmed video, then offers those settings but still asks', async () => {
    const { ws, caller, homeId } = await setup();
    const made = await makeHomeVideo(caller, { homeId, ...yes, style: 'Sunset mood' });
    expect(made).toMatchObject({ status: 'making', home: '1 Main St' });
    expect(await makeHomeVideo(caller, { homeId })).toMatchObject({ status: 'needs_confirmation', last_choice: { length_seconds: 20, format: '16:9' }, style: 'Sunset mood' });
    expect(await videos(ws.id)).toBe(1);
  });

  it('does not charge twice when the chat app repeats the call', async () => {
    const { ws, caller, homeId } = await setup();
    const first = await makeHomeVideo(caller, { homeId, ...yes });
    expect(await makeHomeVideo(caller, { homeId, ...yes })).toEqual(first);
    expect(await videos(ws.id)).toBe(1);
    expect(await prisma.creditLedger.count({ where: { workspaceId: ws.id, reason: 'batch_reserve' } })).toBe(1);
  });

  it('gives the links once ready, and never another user\'s video', async () => {
    const { caller, homeId } = await setup();
    await makeHomeVideo(caller, { homeId, ...yes });
    expect(await getHomeVideo(caller)).toMatchObject({ status: 'making' });
    await prisma.listingVideo.updateMany({ data: { status: 'ready', videoKey: 'v.mp4' } });
    const ready = await getHomeVideo(caller);
    expect(ready).toMatchObject({ status: 'ready', watch_url: 'https://r2.test/v.mp4' });
    const other = await createTestWorkspace('brand');
    await expect(getHomeVideo({ ...caller, userId: other.ownerUserId }, ready.video_id)).rejects.toThrow('No home video');
    await expect(makeHomeVideo({ ...caller, userId: other.ownerUserId }, { homeId })).rejects.toThrow('no longer');
  });
});

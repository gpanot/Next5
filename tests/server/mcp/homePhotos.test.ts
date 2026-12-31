import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createMcpHandler } from '@modelcontextprotocol/server';
import sharp from 'sharp';
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { prisma } from '../../../src/lib/db';
import { PRO_DURATIONS } from '../../../src/lib/proVideo';
import type { CardPhotos } from '../../../src/lib/videoCard';
import { createTestWorkspace, resetBusinessTables } from '../../helpers/db';

const dir = await mkdtemp(join(tmpdir(), 'next5-home-photos-'));
process.env.NEXT5_STORAGE = 'local';
process.env.NEXT5_STORAGE_DIR = dir;
vi.mock('next/server', async (original) => ({ ...(await original<object>()), after: () => undefined }));
vi.mock('../../../src/server/proVideo/batches', () => ({
  suggestBatches: async (rooms: { id: string }[]) => {
    const batches = [{ title: 'Tour', reason: '', photoIds: rooms.slice(0, 9).map((r) => r.id) }];
    return { sets: Object.fromEntries(PRO_DURATIONS.map((d) => [d, { batches, checked: true }])) };
  },
}));
vi.mock('../../../src/server/proVideo/prompts', () => ({ readPrompts: async () => ['Our style'] }));

const { createNext5Server } = await import('../../../src/server/mcp/server');
const { mintUploadPass, readUploadPass } = await import('../../../src/server/mcp/uploadTokens');
const { getListing, roomsFor } = await import('../../../src/server/listings/listings');
const { removeRoom } = await import('../../../src/server/listings/roomTrash');
const route = await import('../../../app/api/mcp/photos/route');

const ORIGIN = 'https://next5.test';
const ANSWERS = { represents_home: true, length_seconds: 20, format: '16:9' };

beforeEach(resetBusinessTables);
afterAll(async () => { await rm(dir, { recursive: true, force: true }); await prisma.$disconnect(); });

const setup = async () => {
  const ws = await createTestWorkspace('brand');
  return { ws, caller: { userId: ws.ownerUserId, email: 'a@acme.test', defaultWorkspaceId: ws.id, clientId: 'c' } };
};
type Caller = Awaited<ReturnType<typeof setup>>['caller'];

const rpc = async <T>(caller: Caller, method: string, name: string, params: object): Promise<T> => {
  const handler = createMcpHandler(() => createNext5Server(caller, ORIGIN), { legacy: 'reject', responseMode: 'json' });
  const _meta = {
    'io.modelcontextprotocol/protocolVersion': '2026-07-28', 'io.modelcontextprotocol/clientInfo': { name: 'test', version: '1' },
    'io.modelcontextprotocol/clientCapabilities': { extensions: { 'io.modelcontextprotocol/ui': { mimeTypes: ['text/html;profile=mcp-app'] } } },
  };
  const res = await handler.fetch(new Request(`${ORIGIN}/api/mcp`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream', 'Mcp-Protocol-Version': '2026-07-28', 'Mcp-Method': method, ...(name ? { 'Mcp-Name': name } : {}) },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params: { ...params, _meta } }),
  }));
  const body = (await res.json()) as { result?: T; error?: { message: string } };
  if (!body.result) throw new Error(body.error?.message);
  return body.result;
};
const call = async <T = Record<string, unknown>>(caller: Caller, name: string, args: object): Promise<T> => {
  const { content } = await rpc<{ content: { text: string }[] }>(caller, 'tools/call', name, { name, arguments: args });
  try {
    return JSON.parse(content[0]!.text) as T;
  } catch {
    return { error: content[0]!.text } as T;
  }
};

const jpeg = (shade: number) => sharp({ create: { width: 800, height: 600, channels: 3, background: { r: shade, g: 90, b: 90 } } }).jpeg().toBuffer();
const upload = (step: Pick<CardPhotos, 'upload_token'>, body: Buffer, n = 0) =>
  route.POST(new Request(`${ORIGIN}/api/mcp/photos?n=${n}`, { method: 'POST', headers: { Authorization: `Bearer ${step.upload_token}` }, body: new Uint8Array(body) }));

/** Asks for a video by address, says "I represent it", and gets the photo step. */
const openStep = async (caller: Caller, target: object = { address: '12 Main St' }) => {
  const asked = await call<{ continue_token: string; add_photos?: boolean; questions: unknown[] }>(caller, 'make_home_video', target);
  const step = await call<CardPhotos>(caller, 'open_photo_step', { continue_token: asked.continue_token, represents_home: true });
  return { asked, step };
};
const homeOf = async (ws: { id: string }) => getListing(ws.id, (await prisma.listing.findFirstOrThrow({ where: { workspaceId: ws.id } })).id);

describe('a video from the user\'s own photos', () => {
  it('adds the home, saves 20 photos in order, then the answers start the video', async () => {
    const { ws, caller } = await setup();
    const { asked, step } = await openStep(caller);
    expect(asked).toMatchObject({ add_photos: true });
    expect(asked.questions).toHaveLength(3);
    expect(step).toMatchObject({ status: 'photos', home: '12 Main St', have: 0, min: 2, upload_url: `${ORIGIN}/api/mcp/photos` });
    const photos = await Promise.all(Array.from({ length: 20 }, (_, i) => jpeg(i * 10)));
    // Last one first: the order comes from the position, not from when a photo arrives.
    for (const i of photos.map((_, n) => 19 - n)) expect((await upload(step, photos[i]!, i)).status).toBe(200);
    const rooms = roomsFor(await homeOf(ws));
    expect(rooms).toHaveLength(20);
    const times = rooms.map((r) => r.createdAt.getTime()).sort((a, b) => a - b);
    expect(times.at(-1)! - times[0]!).toBe(19);
    const again = await call<CardPhotos>(caller, 'open_photo_step', { continue_token: step.continue_token, represents_home: true, done: true });
    expect(again.have).toBe(20);
    expect(await call(caller, 'make_home_video', { continue_token: again.continue_token, ...ANSWERS })).toMatchObject({ status: 'making' });
    expect(await prisma.listing.count({ where: { workspaceId: ws.id } })).toBe(1);
    // Opened again from the first token, the card finds the video.
    expect(await call(caller, 'get_home_video', { continue_token: asked.continue_token })).toMatchObject({ status: 'making' });
  });

  it('saves the same photo once, also through the chat app, and brings back a removed one', async () => {
    const { ws, caller } = await setup();
    const { step } = await openStep(caller);
    const photo = await jpeg(10);
    await upload(step, photo);
    await upload(step, photo);
    expect(await call(caller, 'send_photo', { upload_token: step.upload_token, photo: photo.toString('base64'), position: 0 })).toEqual({ status: 'saved' });
    const home = await homeOf(ws);
    expect(roomsFor(home)).toHaveLength(1);
    await removeRoom(ws.id, home.id, home.materials[0]!.id);
    expect(roomsFor(await homeOf(ws))).toHaveLength(0);
    await upload(step, photo);
    expect(roomsFor(await homeOf(ws))).toHaveLength(1);
  });

  it('needs no address: each request gets a home of its own, and opening it again finds the same one', async () => {
    const { ws, caller } = await setup();
    const first = await openStep(caller, {});
    const second = await openStep(caller, {});
    expect(first.asked).toMatchObject({ add_photos: true, home: expect.stringMatching(/^New home, /) });
    for (const n of [0, 1]) await upload(first.step, await jpeg(n * 50), n);
    const haves = await Promise.all([first, second].map(({ asked }) => call<CardPhotos>(caller, 'open_photo_step', { continue_token: asked.continue_token, represents_home: true })));
    expect(haves.map((s) => s.have)).toEqual([2, 0]);
    expect(await prisma.listing.count({ where: { workspaceId: ws.id } })).toBe(2);
    // A card opened before this change still sends a quality.
    expect(await call(caller, 'make_home_video', { continue_token: haves[0]!.continue_token, ...ANSWERS, quality: '720p' })).toMatchObject({ status: 'making' });
    expect(await call(caller, 'get_home_video', { continue_token: first.asked.continue_token })).toMatchObject({ status: 'making' });
    expect(await call(caller, 'get_home_video', { continue_token: second.asked.continue_token })).toMatchObject({ status: 'not_started' });
  });

  it('adds no home before they say they represent it', async () => {
    const { ws, caller } = await setup();
    const asked = await call(caller, 'make_home_video', { address: '12 Main St' });
    expect(await call(caller, 'open_photo_step', { continue_token: asked.continue_token })).toMatchObject({ status: 'not_possible' });
    expect(await prisma.listing.count({ where: { workspaceId: ws.id } })).toBe(0);
  });

  it('gives the Next5 link, and charges nothing, when the answers come without photos', async () => {
    const { ws, caller } = await setup();
    const asked = await call(caller, 'make_home_video', { address: '12 Main St' });
    const reply = await call(caller, 'make_home_video', { continue_token: asked.continue_token, ...ANSWERS });
    expect(reply).toMatchObject({ status: 'needs_photos', home_url: expect.stringContaining('/app/brand?listing=') });
    expect(await prisma.listingVideo.count({ where: { workspaceId: ws.id } })).toBe(0);
    const { step } = await openStep(caller);
    for (const n of [0, 1]) await upload(step, await jpeg(n * 50), n);
    expect(await call(caller, 'make_home_video', { continue_token: reply.continue_token })).toMatchObject({ status: 'making' });
  });
});

describe('who may upload, and what', () => {
  it('refuses a wrong or old pass, someone else, a file that is no photo, and one too many', async () => {
    const { ws, caller } = await setup();
    const { step } = await openStep(caller);
    const photo = await jpeg(10);
    const pass = readUploadPass(step.upload_token);
    const forged = `${Buffer.from(JSON.stringify({ ...pass, homeId: 'other' })).toString('base64url')}.${step.upload_token.split('.')[1]}`;
    const old = mintUploadPass({ ...pass, startedAt: Date.now() - 3 * 3_600_000 });
    for (const token of ['', 'x.y', forged, old]) expect((await upload({ upload_token: token }, photo)).status).toBe(401);
    const { caller: stranger } = await setup();
    expect((await upload({ upload_token: mintUploadPass({ ...pass, userId: stranger.userId }) }, photo)).status).toBe(404);
    expect(await call(stranger, 'send_photo', { upload_token: step.upload_token, photo: photo.toString('base64'), position: 0 })).toHaveProperty('error');
    expect((await upload(step, Buffer.from('not a photo'))).status).toBe(422);
    expect((await upload(step, Buffer.alloc(4_000_001))).status).toBe(413);
    expect((await homeOf(ws)).materials).toHaveLength(0);
    await prisma.postMaterial.createMany({ data: Array.from({ length: 60 }, (_, i) => ({ workspaceId: ws.id, listingId: pass.homeId, r2Key: `k${i}`, kind: 'listing' as const })) });
    expect((await upload(step, photo)).status).toBe(400);
  });

  it('lets the card reach only our own address, and hides its two tools from the model', async () => {
    const { caller } = await setup();
    const { tools } = await rpc<{ tools: { name: string; _meta?: { ui?: { visibility?: string[] } } }[] }>(caller, 'tools/list', '', {});
    for (const name of ['open_photo_step', 'send_photo']) expect(tools.find((t) => t.name === name)?._meta?.ui?.visibility).toEqual(['app']);
    const uri = 'ui://next5/home-video.html';
    const { contents } = await rpc<{ contents: { _meta?: { ui?: { csp?: { connectDomains?: string[] } } } }[] }>(caller, 'resources/read', uri, { uri });
    expect(contents[0]?._meta?.ui?.csp?.connectDomains).toEqual([ORIGIN]);
    expect(route.OPTIONS().headers.get('access-control-allow-origin')).toBe('*');
  });
});

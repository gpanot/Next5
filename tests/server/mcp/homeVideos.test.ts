import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createMcpHandler } from '@modelcontextprotocol/server';
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { prisma } from '../../../src/lib/db';
import { PRO_DEFAULT_PROMPT, PRO_CREDITS, PRO_DURATIONS, creditsLabel } from '../../../src/lib/proVideo';
import type { CardQuestion } from '../../../src/lib/videoCard';
import { createTestWorkspace, resetBusinessTables } from '../../helpers/db';

const dir = await mkdtemp(join(tmpdir(), 'next5-home-videos-'));
process.env.NEXT5_STORAGE = 'local';
process.env.NEXT5_STORAGE_DIR = dir;
vi.mock('next/server', async (original) => ({ ...(await original<object>()), after: () => undefined }));
const suggest = vi.hoisted(() => vi.fn());
vi.mock('../../../src/server/proVideo/batches', () => ({ suggestBatches: suggest }));
const zillow = vi.hoisted(() => ({ start: vi.fn(), refresh: vi.fn() }));
vi.mock('../../../src/server/listings/zillowImport', () => ({ startZillowImport: zillow.start, refreshZillowImport: zillow.refresh }));
vi.mock('../../../src/lib/r2', async (original) => ({ ...(await original<object>()), getCachedMediaUrl: async (key: string) => `https://r2.test/${key}` }));

const { addHomeByAddress, getHomeVideo } = await import('../../../src/server/mcp/homeVideos');
const { addRoom } = await import('../../../src/server/listings/listings');
const { readSets } = await import('../../../src/server/proVideo/savedSets');
const { createNext5Server } = await import('../../../src/server/mcp/server');

beforeEach(async () => {
  vi.clearAllMocks();
  await resetBusinessTables();
  suggest.mockImplementation(async (rooms: { id: string }[]) => {
    const batches = [{ title: 'Tour', reason: '', photoIds: rooms.map((r) => r.id) }];
    return { sets: Object.fromEntries(PRO_DURATIONS.map((d) => [d, { batches, checked: true }])) };
  });
});
afterAll(async () => { await rm(dir, { recursive: true, force: true }); await prisma.$disconnect(); });

const setup = async (photos = 2) => {
  const ws = await createTestWorkspace('brand');
  const caller = { userId: ws.ownerUserId, email: 'a@acme.test', defaultWorkspaceId: ws.id, clientId: 'c' };
  const { home_id: homeId } = await addHomeByAddress(caller, '1 Main St');
  for (let i = 0; i < photos; i++) await addRoom(ws, homeId, Buffer.from('89504e47', 'hex'), null);
  const listing = await prisma.listing.findUniqueOrThrow({ where: { id: homeId } });
  zillow.start.mockResolvedValue(listing);
  zillow.refresh.mockResolvedValue(listing);
  return { ws, caller, homeId, listing };
};
type Caller = Awaited<ReturnType<typeof setup>>['caller'];
const videos = (workspaceId: string) => prisma.listingVideo.count({ where: { workspaceId } });
const LINK = 'https://www.zillow.com/homedetails/1-Main-St/12345_zpid/';

type Reply = { isError?: boolean; content?: { text: string }[]; structuredContent?: unknown };
type Data = Record<string, unknown> & { continue_token: string; next_step: string; questions: CardQuestion[] };
const CARDS = { extensions: { 'io.modelcontextprotocol/ui': { mimeTypes: ['text/html;profile=mcp-app'] } } };

/** One request over HTTP as a chat app sends it on MCP 2026-07-28. `capabilities` says what it can show. */
const send = async <T>(caller: Caller, method: string, name: string, params: object, capabilities: object): Promise<T> => {
  const handler = createMcpHandler(() => createNext5Server(caller), { legacy: 'reject', responseMode: 'json' });
  const _meta = {
    'io.modelcontextprotocol/protocolVersion': '2026-07-28', 'io.modelcontextprotocol/clientInfo': { name: 'test', version: '1' },
    'io.modelcontextprotocol/clientCapabilities': capabilities,
  };
  const res = await handler.fetch(new Request('https://next5.test/api/mcp', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream', 'Mcp-Protocol-Version': '2026-07-28', 'Mcp-Method': method, ...(name ? { 'Mcp-Name': name } : {}) },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params: { ...params, _meta } }),
  }));
  const body = (await res.json()) as { result?: T; error?: { message: string } };
  if (!body.result) throw new Error(body.error?.message);
  return body.result;
};
const call = (caller: Caller, name: string, args: object, capabilities: object = CARDS) => send<Reply>(caller, 'tools/call', name, { name, arguments: args }, capabilities);
const data = (r: Reply) => JSON.parse(r.content![0]!.text) as Data;
const ALL = { represents_home: true, length_seconds: 20, format: '16:9' };
/** Answers the card like a user: the questions, then every answer at once. */
const click = async (caller: Caller, args: object, answers: object = ALL) => {
  const asked = data(await call(caller, 'make_home_video', args));
  return { asked, reply: await call(caller, 'make_home_video', { continue_token: asked.continue_token, ...answers }) };
};

describe('the home video card', () => {
  it('is linked to make_home_video, and its page is served', async () => {
    const { caller } = await setup();
    const { tools } = await send<{ tools: { name: string; _meta?: { ui?: { resourceUri: string } } }[] }>(caller, 'tools/list', '', {}, CARDS);
    const uri = tools.find((t) => t.name === 'make_home_video')!._meta!.ui!.resourceUri;
    const { contents } = await send<{ contents: { mimeType: string; text: string }[] }>(caller, 'resources/read', uri, { uri }, CARDS);
    expect(contents[0]).toMatchObject({ mimeType: 'text/html;profile=mcp-app', text: expect.stringContaining('<main id="card"') });
  });

  it('is built from the current source (run `npm run build:mcp-card`)', async () => {
    const { buildCardFile } = (await import('../../../scripts/build-mcp-card.mjs')) as { buildCardFile: () => Promise<string> };
    expect((await readFile('src/server/mcp/videoCardHtml.generated.ts', 'utf8')) === (await buildCardFile())).toBe(true);
  });

  it('asks three questions with only our options, then the answers start the video', async () => {
    const { ws, caller } = await setup();
    const { asked, reply } = await click(caller, { zillow_url: LINK });
    expect(asked).toMatchObject({ status: 'questions', home: '1 Main St', can_pay: true });
    expect(asked.questions.map((q) => [q.question, q.options.map((o) => [o.title, o.subtitle].filter(Boolean).join(' / '))])).toEqual([
      ['Do you represent this home, as its agent or owner?', ['Yes, I represent it', "No, I don't"]],
      ['How long should the video be?', PRO_DURATIONS.map((d) => `${d} seconds / ${creditsLabel(PRO_CREDITS[d])}`)],
      ['Which format do you want?', ['For Instagram and TikTok / Vertical 9:16', 'For YouTube and LinkedIn / Wide 16:9']],
    ]);
    expect(reply.structuredContent).toMatchObject({ status: 'making', average_minutes: 5 });
    expect(await prisma.listingVideo.findFirst({ where: { workspaceId: ws.id } })).toMatchObject({ durationS: 20 });
    expect(zillow.start).toHaveBeenCalledWith(expect.objectContaining({ id: ws.id }), LINK, true);
  });

  it('uses our chat prompt every time, and adds the style the user asked for', async () => {
    const { ws, caller } = await setup();
    const TEN = { ...ALL, length_seconds: 10 };
    const prompts = async () => (await prisma.listingVideo.findMany({ where: { workspaceId: ws.id }, orderBy: { createdAt: 'asc' } })).map((v) => (v.props as { prompt: string }).prompt);
    await click(caller, { zillow_url: LINK, style: 'Sunset mood.' }, TEN);
    // The style of the last video does not come back.
    await click(caller, { zillow_url: LINK }, TEN);
    expect(await prompts()).toEqual([`${PRO_DEFAULT_PROMPT} Sunset mood.`, PRO_DEFAULT_PROMPT]);
  });

  it('keeps the suggested photo sets for the home page in the app', async () => {
    const { ws, caller, homeId } = await setup();
    expect(await readSets(ws, homeId)).toBeNull();
    await click(caller, { zillow_url: LINK });
    const saved = await readSets(ws, homeId);
    expect(saved).toMatchObject({ aspect: '16:9', duration: 20 });
    expect(saved?.sets[20].batches[0]?.photoIds).toHaveLength(2);
    expect(saved?.fromVideo).toBeUndefined();
    // A home whose sets were never kept shows the photos of its last video.
    await rm(dir, { recursive: true, force: true });
    expect(await readSets(ws, homeId)).toMatchObject({ duration: 20, fromVideo: true, sets: { 10: { batches: [] }, 20: { batches: [{ photoIds: saved?.sets[20].batches[0]?.photoIds }] } } });
  });

  it('needs 2 credits for 20 seconds: with 1 left, only 10 seconds can start', async () => {
    const { ws, caller } = await setup();
    const credits = await import('../../../src/server/credits/ledger');
    const one = vi.spyOn(credits, 'getBalance').mockResolvedValue({ byBucket: { trial: 1 } } as Awaited<ReturnType<typeof credits.getBalance>>);
    const { asked, reply } = await click(caller, { zillow_url: LINK });
    expect(asked.can_pay).toBe(true);
    expect(data(reply)).toMatchObject({ status: 'no_credits', needed: 2, available: 1 });
    expect(await videos(ws.id)).toBe(0);
    expect(data((await click(caller, { zillow_url: LINK }, { ...ALL, length_seconds: 10 })).reply)).toMatchObject({ status: 'making' });
    one.mockRestore();
  });

  it('shows the last choice, and skips the first question for a home already in Next5', async () => {
    const { caller, homeId } = await setup();
    await click(caller, { zillow_url: LINK });
    const { asked } = await click(caller, { zillow_url: LINK });
    expect(asked.questions.map((q) => q.last_choice)).toEqual([undefined, 20, '16:9']);
    expect((await click(caller, { home_id: homeId })).asked.questions).toHaveLength(2);
  });

  it('makes nothing when they do not represent it, an answer is missing, or it is not one of ours', async () => {
    const { ws, caller } = await setup();
    expect(data((await click(caller, { zillow_url: LINK }, { ...ALL, represents_home: false })).reply)).toMatchObject({ status: 'not_possible' });
    expect(data((await click(caller, { zillow_url: LINK }, { ...ALL, represents_home: undefined })).reply)).toMatchObject({ status: 'questions' });
    const wrong = await click(caller, { zillow_url: LINK }, { ...ALL, length_seconds: 60 }).then((r) => r.reply.isError, () => true);
    expect(wrong).toBe(true);
    expect(zillow.start).not.toHaveBeenCalled();
    expect(await videos(ws.id)).toBe(0);
  });

  it('does not charge twice when the answers are sent again, even once the video is ready', async () => {
    const { ws, caller } = await setup();
    const { asked, reply } = await click(caller, { zillow_url: LINK });
    const again = () => call(caller, 'make_home_video', { continue_token: asked.continue_token, ...ALL });
    expect(data(await again())).toMatchObject({ status: 'making', video_id: data(reply).video_id });
    await prisma.listingVideo.updateMany({ data: { status: 'ready', videoKey: 'v.mp4' } });
    expect(data(await again())).toMatchObject({ status: 'ready', video_id: data(reply).video_id });
    expect(await videos(ws.id)).toBe(1);
    expect(await prisma.creditLedger.count({ where: { workspaceId: ws.id, reason: 'batch_reserve' } })).toBe(1);
  });

  it('opened again, finds the video it started, and only that one', async () => {
    const { ws, caller, homeId } = await setup();
    await prisma.listing.update({ where: { id: homeId }, data: { zpid: '12345' } });
    const asked = data(await call(caller, 'make_home_video', { zillow_url: LINK }));
    const reopen = async () => data(await call(caller, 'get_home_video', { continue_token: asked.continue_token }));
    expect(await reopen()).toEqual({ status: 'not_started', can_pay: true });
    const made = data(await call(caller, 'make_home_video', { continue_token: asked.continue_token, ...ALL }));
    expect(await reopen()).toMatchObject({ status: 'making', video_id: made.video_id, average_minutes: 5 });
    // The card's timer goes on from when the video started.
    await prisma.listingVideo.updateMany({ where: { workspaceId: ws.id }, data: { createdAt: new Date(Date.now() + 1) } });
    vi.spyOn(Date, 'now').mockReturnValue(Date.now() + 130_000);
    const later = Number((await reopen()).seconds_so_far);
    vi.restoreAllMocks();
    expect(later).toBeGreaterThanOrEqual(129);
    await prisma.listingVideo.updateMany({ where: { workspaceId: ws.id }, data: { createdAt: new Date(Date.now() - 86_400_000) } });
    expect(await reopen()).toMatchObject({ status: 'not_started' });
  });

  it('keeps the answers when Zillow is slow, and refuses them from someone else', async () => {
    const { ws, caller, listing } = await setup();
    vi.spyOn(Date, 'now').mockImplementation(((real) => { let t = real(); return () => (t += 20_000); })(Date.now));
    zillow.refresh.mockResolvedValue({ ...listing, importStatus: 'fetching' });
    const slow = data((await click(caller, { zillow_url: LINK })).reply);
    vi.restoreAllMocks();
    expect(slow).toMatchObject({ status: 'loading_photos' });
    zillow.start.mockResolvedValue(listing);
    zillow.refresh.mockResolvedValue(listing);
    const stranger = { ...caller, userId: (await createTestWorkspace('brand')).ownerUserId };
    for (const tool of ['make_home_video', 'get_home_video']) expect((await call(stranger, tool, { continue_token: slow.continue_token })).isError).toBe(true);
    expect(data(await call(caller, 'make_home_video', { continue_token: slow.continue_token }))).toMatchObject({ status: 'making' });
    expect(await videos(ws.id)).toBe(1);
  });

  it('sends them to the billing page when no credit is left', async () => {
    const { ws, caller } = await setup();
    const credits = await import('../../../src/server/credits/ledger');
    const empty = vi.spyOn(credits, 'getBalance').mockResolvedValue({ byBucket: {} } as Awaited<ReturnType<typeof credits.getBalance>>);
    const { asked, reply } = await click(caller, { zillow_url: LINK });
    expect(asked).toMatchObject({ can_pay: false, billing_url: expect.stringMatching(/\/app\/brand\/billing$/) });
    expect(asked.next_step).toContain('/app/brand/billing');
    expect(data(reply)).toMatchObject({ status: 'no_credits', billing_url: asked.billing_url });
    empty.mockRestore();
    expect(await videos(ws.id)).toBe(0);
  });
});

describe('a chat app that does not say it shows cards', () => {
  it('may ask in words, with the same options and a token, and starts nothing before', async () => {
    const { ws, caller } = await setup();
    const withCard = data(await call(caller, 'make_home_video', { zillow_url: LINK }));
    expect(withCard.next_step).not.toContain('Only when this chat app cannot show cards');
    const asked = data(await call(caller, 'make_home_video', { zillow_url: LINK, ...ALL }, {}));
    expect(asked.next_step).toContain('Only when this chat app cannot show cards');
    expect(asked.questions).toEqual(withCard.questions);
    expect(await videos(ws.id)).toBe(0);
    expect(data(await call(caller, 'make_home_video', { continue_token: asked.continue_token, ...ALL }, {}))).toMatchObject({ status: 'making' });
  });
});

describe('homes and finished videos', () => {
  it('adds a home by address once they say they represent it, and asks for photos', async () => {
    const { caller } = await setup(0);
    expect((await call(caller, 'add_home', { address: '2 Main St' })).isError).toBe(true);
    expect(data(await call(caller, 'add_home', { address: '2 Main St', represents_home: false }))).toMatchObject({ status: 'not_possible' });
    expect(data(await call(caller, 'add_home', { address: '1 main st', represents_home: true }))).toMatchObject({ status: 'needs_photos', photos: 0 });
  });

  it('gives the links once ready, and never another user\'s video', async () => {
    const { caller, homeId } = await setup();
    await click(caller, { home_id: homeId });
    expect(await getHomeVideo(caller)).toMatchObject({ status: 'making' });
    await prisma.listingVideo.updateMany({ data: { status: 'ready', videoKey: 'v.mp4' } });
    const ready = await getHomeVideo(caller);
    expect(ready).toMatchObject({ status: 'ready', watch_url: 'https://r2.test/v.mp4' });
    // The card's "Open in Next5" button opens this home, where the video is listed.
    expect(ready).toHaveProperty('home_url', expect.stringMatching(new RegExp(`/app/brand\\?listing=${homeId}$`)));
    const stranger = { ...caller, userId: (await createTestWorkspace('brand')).ownerUserId };
    await expect(getHomeVideo(stranger, ready.video_id)).rejects.toThrow('No home video');
    expect((await call(stranger, 'make_home_video', { home_id: homeId })).isError).toBe(true);
  });
});

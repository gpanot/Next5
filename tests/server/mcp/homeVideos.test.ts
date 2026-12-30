import { createMcpHandler } from '@modelcontextprotocol/server';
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

const { addHomeByAddress, getHomeVideo } = await import('../../../src/server/mcp/homeVideos');
const { addRoom } = await import('../../../src/server/listings/listings');
const { createNext5Server } = await import('../../../src/server/mcp/server');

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

type Form = { method: string; params: { mode?: string; message: string; url?: string; requestedSchema?: { properties: Record<string, { title: string; default?: string; oneOf: { const: string; title: string }[] }> } } };
type Reply = { resultType?: string; inputRequests?: Record<string, Form>; requestState?: string; isError?: boolean; content?: { text: string }[] };
type Extra = { inputResponses?: unknown; requestState?: string };

/** One tools/call over HTTP as Claude sends it on MCP 2026-07-28, with the requests it can show. */
const call = async (caller: Caller, name: string, args: object, extra: Extra = {}, elicitation: object | null = { form: {}, url: {} }): Promise<Reply> => {
  const handler = createMcpHandler(() => createNext5Server(caller), { legacy: 'reject', responseMode: 'json' });
  const _meta = {
    'io.modelcontextprotocol/protocolVersion': '2026-07-28', 'io.modelcontextprotocol/clientInfo': { name: 'test', version: '1' },
    'io.modelcontextprotocol/clientCapabilities': elicitation ? { elicitation } : {},
  };
  const res = await handler.fetch(new Request('https://next5.test/api/mcp', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream', 'Mcp-Protocol-Version': '2026-07-28', 'Mcp-Method': 'tools/call', 'Mcp-Name': name },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: args, ...extra, _meta } }),
  }));
  const body = (await res.json()) as { result?: Reply; error?: { message: string } };
  if (!body.result) throw new Error(body.error?.message);
  return body.result;
};
const data = (r: Reply) => JSON.parse(r.content![0]!.text) as Record<string, unknown> & { continue_token: string };
const answer = (key: string, value: string) => ({ [key]: { action: 'accept', content: { [key]: value } } });

/** Answers the forms in turn, like a user clicking. Returns every form shown and the last reply. */
const click = async (caller: Caller, args: object, values: Record<string, string>) => {
  const shown: Form[] = [];
  let reply = await call(caller, 'make_home_video', args);
  while (reply.resultType === 'input_required' && shown.length < 8) {
    const [key, form] = Object.entries(reply.inputRequests!)[0]!;
    shown.push(form);
    reply = await call(caller, 'make_home_video', args, { inputResponses: answer(key, values[key]!), requestState: reply.requestState });
  }
  return { shown, reply };
};
const ALL = { represents: 'yes', duration: '20', aspect: '16:9', quality: '720p' };

describe('home video questions as Claude forms', () => {
  it('asks four steps with only our options, then starts the video without another confirmation', async () => {
    const { ws, caller } = await setup();
    const { shown, reply } = await click(caller, { zillow_url: LINK }, ALL);
    const fields = shown.map((f) => Object.values(f.params.requestedSchema!.properties)[0]!);
    expect(shown.map((f) => f.params.message)).toEqual([1, 2, 3, 4].map((n) => `1 Main St. Step ${n} of 4.`));
    expect(fields.map((f) => [f.title, f.oneOf.map((o) => o.title)])).toEqual([
      ['Do you represent this home, as its agent or owner?', ['Yes, I represent it', "No, I don't"]],
      ['How long should the video be?', PRO_DURATIONS.map((d) => `${d} seconds`)],
      ['Which format do you want?', ['For Instagram and TikTok (Vertical 9:16)', 'For YouTube and LinkedIn (Wide 16:9)']],
      ['Select the quality', ['720p - High Quality (1 credit)']],
    ]);
    expect(data(reply)).toMatchObject({ status: 'making', average_minutes: 5 });
    expect(await prisma.listingVideo.findFirst({ where: { workspaceId: ws.id } })).toMatchObject({ durationS: 20 });
    expect(zillow.start).toHaveBeenCalledWith(expect.objectContaining({ id: ws.id }), LINK, true);
  });

  it('preselects the last choice, and never the first question', async () => {
    const { caller, homeId } = await setup();
    await click(caller, { zillow_url: LINK }, ALL);
    const { shown } = await click(caller, { zillow_url: LINK }, ALL);
    expect(shown.map((f) => Object.values(f.params.requestedSchema!.properties)[0]!.default)).toEqual([undefined, '20', '16:9', '720p']);
    // A home already in Next5 was confirmed when it was added.
    expect((await click(caller, { home_id: homeId }, ALL)).shown).toHaveLength(3);
  });

  it('makes nothing when they do not represent it, close the form, or send an answer we did not offer', async () => {
    const { ws, caller } = await setup();
    expect(data((await click(caller, { zillow_url: LINK }, { ...ALL, represents: 'no' })).reply)).toMatchObject({ status: 'not_possible' });
    const first = await call(caller, 'make_home_video', { zillow_url: LINK });
    const respond = (response: object) => call(caller, 'make_home_video', { zillow_url: LINK }, { inputResponses: { represents: response }, requestState: first.requestState });
    expect(data(await respond({ action: 'decline' }))).toMatchObject({ status: 'closed' });
    expect(data(await respond({ action: 'cancel' }))).toMatchObject({ status: 'questions' });
    expect(Object.keys((await respond({ action: 'accept', content: { represents: 'maybe' } })).inputRequests!)).toEqual(['represents']);
    expect(zillow.start).not.toHaveBeenCalled();
    expect(await videos(ws.id)).toBe(0);
  });

  it('does not charge twice when the last answer is sent again, even once the video is ready', async () => {
    const { ws, caller } = await setup();
    let reply = await call(caller, 'make_home_video', { zillow_url: LINK });
    for (const key of ['represents', 'duration', 'aspect'] as const) reply = await call(caller, 'make_home_video', { zillow_url: LINK }, { inputResponses: answer(key, ALL[key]), requestState: reply.requestState });
    const last = { inputResponses: answer('quality', '720p'), requestState: reply.requestState };
    const made = data(await call(caller, 'make_home_video', { zillow_url: LINK }, last));
    expect(data(await call(caller, 'make_home_video', { zillow_url: LINK }, last))).toEqual(made);
    await prisma.listingVideo.updateMany({ data: { status: 'ready', videoKey: 'v.mp4' } });
    expect(data(await call(caller, 'make_home_video', { zillow_url: LINK }, last))).toMatchObject({ status: 'ready', video_id: made.video_id });
    expect(await videos(ws.id)).toBe(1);
    expect(await prisma.creditLedger.count({ where: { workspaceId: ws.id, reason: 'batch_reserve' } })).toBe(1);
  });

  it('keeps the answers when Zillow is slow, and refuses them from someone else', async () => {
    const { ws, caller, listing } = await setup();
    vi.spyOn(Date, 'now').mockImplementation(((real) => { let t = real(); return () => (t += 20_000); })(Date.now));
    zillow.refresh.mockResolvedValue({ ...listing, importStatus: 'fetching' });
    const slow = data((await click(caller, { zillow_url: LINK }, ALL)).reply);
    vi.restoreAllMocks();
    expect(slow).toMatchObject({ status: 'loading_photos' });
    zillow.start.mockResolvedValue(listing);
    zillow.refresh.mockResolvedValue(listing);
    const other = await createTestWorkspace('brand');
    expect((await call({ ...caller, userId: other.ownerUserId }, 'make_home_video', { continue_token: slow.continue_token })).isError).toBe(true);
    expect(data(await call(caller, 'make_home_video', { continue_token: slow.continue_token }))).toMatchObject({ status: 'making' });
    expect(await videos(ws.id)).toBe(1);
  });

  it('opens the billing page before any question when no credit is left', async () => {
    const { ws, caller } = await setup();
    await call(caller, 'make_home_video', { zillow_url: LINK });
    await prisma.creditLedger.deleteMany({ where: { workspaceId: ws.id } });
    const credits = await import('../../../src/server/credits/ledger');
    const empty = vi.spyOn(credits, 'getBalance').mockResolvedValue({ byBucket: {} } as Awaited<ReturnType<typeof credits.getBalance>>);
    const asked = await call(caller, 'make_home_video', { zillow_url: LINK });
    expect(asked.inputRequests!.billing!.params).toMatchObject({ mode: 'url', url: expect.stringMatching(/\/app\/brand\/billing$/) });
    const back = { inputResponses: { billing: { action: 'accept' } }, requestState: asked.requestState };
    const still = await call(caller, 'make_home_video', { zillow_url: LINK }, back);
    expect(still.isError).toBe(true);
    expect(still.content![0]!.text).toContain('/app/brand/billing');
    empty.mockRestore();
    await prisma.creditLedger.deleteMany({ where: { workspaceId: ws.id } });
  });
});

describe('home video questions in words, for other chat apps', () => {
  it('lists the options, starts nothing without the token, then starts on the answers', async () => {
    const { ws, caller } = await setup();
    const given = { represents_home: true, length_seconds: 10, format: '9:16', quality: '720p' };
    const asked = data(await call(caller, 'make_home_video', { zillow_url: LINK, ...given }, {}, null));
    expect(asked).toMatchObject({ status: 'questions', questions: [
      { step: '1 of 4', answer_goes_in: 'represents_home' }, { options: PRO_DURATIONS.map((d) => ({ value: String(d) })) },
      { options: [{ title: 'For Instagram and TikTok', subtitle: 'Vertical 9:16' }, { title: 'For YouTube and LinkedIn', subtitle: 'Wide 16:9' }] },
      { options: [{ title: '720p - High Quality (1 credit)' }] },
    ] });
    expect(await videos(ws.id)).toBe(0);
    const { continue_token } = asked;
    expect(data(await call(caller, 'make_home_video', { continue_token, represents_home: true }, {}, null))).toMatchObject({ status: 'questions' });
    expect(data(await call(caller, 'make_home_video', { continue_token, ...given }, {}, null))).toMatchObject({ status: 'making' });
  });
});

describe('homes and finished videos', () => {
  it('adds a home by address after the first question, and asks for photos', async () => {
    const { caller } = await setup(0);
    const asked = await call(caller, 'add_home', { address: '1 main st' });
    expect(Object.keys(asked.inputRequests!)).toEqual(['represents']);
    expect(data(await call(caller, 'add_home', { address: '1 main st' }, { inputResponses: answer('represents', 'yes') }))).toMatchObject({ status: 'needs_photos', photos: 0 });
    expect((await call(caller, 'add_home', { address: '2 Main St' }, {}, null)).isError).toBe(true);
    expect(data(await call(caller, 'add_home', { address: '2 Main St', represents_home: true }, {}, null))).toMatchObject({ status: 'needs_photos' });
  });

  it('gives the links once ready, and never another user\'s video', async () => {
    const { caller, homeId } = await setup();
    await click(caller, { home_id: homeId }, ALL);
    expect(await getHomeVideo(caller)).toMatchObject({ status: 'making' });
    await prisma.listingVideo.updateMany({ data: { status: 'ready', videoKey: 'v.mp4' } });
    const ready = await getHomeVideo(caller);
    expect(ready).toMatchObject({ status: 'ready', watch_url: 'https://r2.test/v.mp4' });
    const stranger = { ...caller, userId: (await createTestWorkspace('brand')).ownerUserId };
    await expect(getHomeVideo(stranger, ready.video_id)).rejects.toThrow('No home video');
    expect((await call(stranger, 'make_home_video', { home_id: homeId })).isError).toBe(true);
  });
});

import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Prisma } from '@prisma/client';
import { prisma } from '../../../src/lib/db';
import { createTestWorkspace, resetBusinessTables } from '../../helpers/db';

const ai = vi.hoisted(() => ({ on: true, chat: vi.fn(), problems: vi.fn() }));
vi.mock('../../../src/server/ai/openai', async (original) => ({ ...(await original<object>()), isOpenAiEnabled: () => ai.on, chatJson: ai.chat }));
vi.mock('../../../src/server/compliance/fairHousingCheck', () => ({ fairHousingProblems: ai.problems }));
vi.mock('../../../src/server/ai/imageInput', () => ({ imageDataUrl: async (key: string) => `data:${key}` }));

const { getVideoPostKit, kitText, videoKitOf } = await import('../../../src/server/postKit/videoKit');

const { playbookOf } = await import('../../../src/server/calendar/playbookSlot');
const { SLOT_INCLUDE } = await import('../../../src/server/calendar/calendar');

const RAW = { hook: 'Wait for the kitchen', caption: 'Three beds in Austin. Comment TOUR.', hashtags: ['#AustinHomes', 'home tour'] };

beforeEach(async () => {
  ai.on = true;
  ai.chat.mockReset().mockResolvedValue(RAW);
  ai.problems.mockReset().mockResolvedValue([]);
  await resetBusinessTables();
});
afterAll(() => prisma.$disconnect());

const made = async ({ planId = 'brand_pro' as string | null, status = 'ready', preset = 'pro', props = { photoKeys: ['a', 'b', 'c', 'd', 'e'] } as Prisma.InputJsonObject } = {}) => {
  const created = await createTestWorkspace('brand');
  const ws = await prisma.workspace.update({ where: { id: created.id }, data: { agentName: 'Ana Ruiz', brokerage: 'Compass' } });
  if (planId) {
    const now = Date.now();
    await prisma.subscription.create({ data: { workspaceId: ws.id, planId, termMonths: 1, status: 'active', startsAt: new Date(now - 1_000), endsAt: new Date(now + 86_400_000) } });
  }
  const listing = await prisma.listing.create({ data: { workspaceId: ws.id, label: '1 Main St', address: { city: 'Austin', state: 'TX' }, beds: 3, priceCents: BigInt(40_000_000) } });
  const video = await prisma.listingVideo.create({ data: { workspaceId: ws.id, listingId: listing.id, preset, status, props } });
  return { ws, video };
};
const propsNow = async (id: string) => (await prisma.listingVideo.findUniqueOrThrow({ where: { id } })).props as Record<string, unknown>;

describe('the Post Kit of a video', () => {
  it.each([null, 'brand_starter'])('is refused on plan %s, before anything is written', async (planId) => {
    const { ws, video } = await made({ planId });
    await expect(getVideoPostKit(ws, video.id)).rejects.toMatchObject({ status: 403, code: 'plan_required' });
    expect(ai.chat).not.toHaveBeenCalled();
    expect(await propsNow(video.id)).not.toHaveProperty('postKit');
  });

  it('is written once, signed with the brokerage line, and keeps the other props', async () => {
    const { ws, video } = await made();
    const kit = await getVideoPostKit(ws, video.id);
    expect(kit).toMatchObject({ hook: RAW.hook, caption: `${RAW.caption}\n\nListed by Ana Ruiz, Compass`, hashtags: ['#AustinHomes', '#hometour'] });
    expect(await propsNow(video.id)).toEqual({ photoKeys: ['a', 'b', 'c', 'd', 'e'], postKit: kit });
    expect(await getVideoPostKit(ws, video.id)).toEqual(kit);
    expect(ai.chat).toHaveBeenCalledTimes(1);
    await getVideoPostKit(ws, video.id, { rewrite: true });
    expect(ai.chat).toHaveBeenCalledTimes(2);
  });

  it('sends the first, middle and last photo of a Pro Video, and the spoken words of a styled one', async () => {
    const pro = await made();
    await getVideoPostKit(pro.ws, pro.video.id);
    expect(JSON.stringify(ai.chat.mock.calls[0])).toMatch(/data:a.*data:c.*data:e/);
    const styled = await made({ preset: 'rate', props: { words: [{ word: 'Rate' }, { word: 'it' }] } });
    await getVideoPostKit(styled.ws, styled.video.id);
    expect(JSON.stringify(ai.chat.mock.calls[1])).toContain('<voice>Rate it</voice>');
  });

  it('tries again without a Fair Housing problem, then falls back to the plain facts', async () => {
    const { ws, video } = await made();
    ai.problems.mockResolvedValue(['great schools']);
    const kit = await getVideoPostKit(ws, video.id);
    expect(ai.chat).toHaveBeenCalledTimes(2);
    expect(JSON.stringify(ai.chat.mock.calls[1])).toContain('great schools');
    expect(kit.hook).toBe('Take a look inside this Austin home');
    expect(kit.caption).toContain('$400,000 · 3 bd');
  });

  it('keeps nothing when the writer fails', async () => {
    const { ws, video } = await made();
    ai.chat.mockResolvedValue(null);
    await expect(getVideoPostKit(ws, video.id)).rejects.toMatchObject({ code: 'post_kit_failed' });
    expect(await propsNow(video.id)).not.toHaveProperty('postKit');
  });

  it("refuses a video being made, and another workspace's video", async () => {
    const { ws, video } = await made({ status: 'rendering' });
    await expect(getVideoPostKit(ws, video.id)).rejects.toMatchObject({ code: 'video_not_ready' });
    const other = await made();
    await expect(getVideoPostKit(other.ws, video.id)).rejects.toMatchObject({ code: 'video_not_found' });
  });

  it('stays readable after the plan ends, but is not written again', async () => {
    const postKit = { hook: 'H', caption: 'C', hashtags: ['#a', '#b'], description: null };
    const { ws, video } = await made({ planId: null, props: { postKit } });
    expect(await getVideoPostKit(ws, video.id)).toEqual(postKit);
    await expect(getVideoPostKit(ws, video.id, { rewrite: true })).rejects.toMatchObject({ code: 'plan_required' });
    expect(kitText(videoKitOf(video)!)).toBe('H\n\nC\n\n#a #b');
  });

  it('is the caption of the video on the calendar, unless she wrote her own', async () => {
    const { ws, video } = await made({ props: { postKit: { hook: 'H', caption: 'C', hashtags: ['#a'], description: null } } });
    await prisma.listingVideo.update({ where: { id: video.id }, data: { videoKey: null } });
    const schedule = await prisma.postSchedule.create({ data: { workspaceId: ws.id, icsToken: 't1' } });
    const slot = await prisma.postSlot.create({ data: { workspaceId: ws.id, scheduleId: schedule.id, scheduledFor: new Date('2027-02-01'), listingVideoId: video.id }, include: SLOT_INCLUDE });
    expect((await playbookOf(slot))?.caption).toBe('H\n\nC\n\n#a');
    expect((await playbookOf({ ...slot, captionOverride: 'Mine' }))?.caption).toBe('Mine');
  });
});

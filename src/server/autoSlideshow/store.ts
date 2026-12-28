// server-only — never import from a 'use client' file.
// Database rows → client DTOs, with slide images as signed links.

import type { AutoSlideshow, AutoSlideshowPost, AutoSlideshowRun, BlitzAsset } from '@prisma/client';
import { prisma } from '../../lib/db';
import { DRAFT_STATUSES, type AutoPhoto, type AutoPhotoDto, type AutoPlan, type AutoRunDto, type AutoRunStatus, type AutoRunSummary, type AutoSlide, type AutoSlideshowDto, type AutoSlideshowStatus, type AutoStep } from '../../types/admin/autoSlideshow';
import type { BrandProfile } from '../../types/admin/companyIntel';
import { isContentGoal } from '../../types/admin/contentGoals';
import type { BrandLever, StepCost } from '../../types/admin/metaAds';
import { presignObject } from '../storage/objectStore';
import { trackDto } from './music';
import { toPostDto } from './posting';

type ShowRow = AutoSlideshow & { audio?: BlitzAsset | null; posts?: AutoSlideshowPost[] };

/** Relations every slideshow DTO needs. */
export const SHOW_INCLUDE = { audio: true, posts: { orderBy: { platform: 'desc' } } } as const;

const LIVE = ['scheduled', 'sending', 'processing', 'posted'];

/** The calendar's post: the first live one (TikTok sorts first), else the latest. */
const primaryPost = (posts: AutoSlideshowPost[]): AutoSlideshowPost | null =>
  posts.find((p) => LIVE.includes(p.status)) ?? [...posts].sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime())[0] ?? null;

export const toSlideshowDto = async (s: ShowRow): Promise<AutoSlideshowDto> => ({
  id: s.id,
  position: s.position,
  modelId: s.modelId,
  modelName: s.modelName,
  hookPattern: s.hookPattern,
  topic: s.topic,
  goal: isContentGoal(s.goal) ? s.goal : null,
  slides: await Promise.all((s.slides as unknown as AutoSlide[]).map(async (slide) => ({ ...slide, imageUrl: slide.imageKey ? await presignObject(slide.imageKey) : null }))),
  caption: s.caption,
  hashtags: s.hashtags,
  audio: await trackDto(s.audio ?? null, s.audioStart),
  recommendedAudioId: s.recommendedAudioAssetId,
  post: (() => { const p = primaryPost(s.posts ?? []); return p ? toPostDto(p) : null; })(),
  posts: (s.posts ?? []).map(toPostDto),
  plannedAt: s.plannedAt?.toISOString() ?? null,
  status: s.status as AutoSlideshowStatus,
  error: s.error,
});

export const toRunDto = async (run: AutoSlideshowRun & { slideshows: ShowRow[] }): Promise<AutoRunDto> => ({
  id: run.id,
  url: run.url,
  count: run.count,
  workspaceId: run.workspaceId,
  status: run.status as AutoRunStatus,
  failedStep: run.failedStep as AutoStep | null,
  error: run.error,
  profile: run.profile as unknown as BrandProfile | null,
  levers: run.levers as unknown as BrandLever[] | null,
  plan: run.plan as unknown as AutoPlan | null,
  photos: run.photos as unknown as AutoPhoto[] | null,
  stepTimings: run.stepTimings as Partial<Record<AutoStep, number>>,
  stepCosts: run.stepCosts as unknown as Partial<Record<AutoStep, StepCost>>,
  slideshows: await Promise.all(run.slideshows.map(async (s) => ({ ...(await toSlideshowDto(s)), ...(s.status === 'written' && run.coverOnlyPositions.includes(s.position) ? { coverOnly: true } : {}) }))),
  createdAt: run.createdAt.toISOString(),
  startedAt: run.startedAt.toISOString(),
  finishedAt: run.finishedAt?.toISOString() ?? null,
});

export const getRunDto = async (runId: string): Promise<AutoRunDto | null> => {
  // Hand-made drafts stay out until they are ready: the wizard reads them (manual/draft.ts).
  const run = await prisma.autoSlideshowRun.findUnique({ where: { id: runId }, include: { slideshows: { where: { status: { notIn: DRAFT_STATUSES } }, orderBy: { position: 'asc' }, include: SHOW_INCLUDE } } });
  return run ? toRunDto(run) : null;
};

export const getSlideshowDto = async (runId: string, slideshowId: string): Promise<AutoSlideshowDto | null> => {
  const show = await prisma.autoSlideshow.findFirst({ where: { id: slideshowId, runId }, include: SHOW_INCLUDE });
  return show ? toSlideshowDto(show) : null;
};

/** The run's photo set with signed links, for the editor's photo picker. */
export const listPhotoDtos = async (runId: string): Promise<AutoPhotoDto[]> => {
  const run = await prisma.autoSlideshowRun.findUnique({ where: { id: runId }, select: { photos: true } });
  const photos = (run?.photos as unknown as AutoPhoto[] | null) ?? [];
  return Promise.all(photos.map(async (p, index) => ({
    index,
    prompt: p.prompt,
    url: p.imageKey ? await presignObject(p.imageKey) : null,
    showId: p.altFor ?? p.owner?.split(':')[0] ?? null,
  })));
};

/** Recent runs; `workspaceId` limits them to one workspace's (a signed-in user's own). */
export const listRuns = async (workspaceId?: string): Promise<AutoRunSummary[]> => {
  const runs = await prisma.autoSlideshowRun.findMany({
    // Campaign runs live on the Campaigns page: the Calendar and Library read the latest auto run from this list.
    where: workspaceId ? { workspaceId, kind: 'auto' } : { ideaForRunId: null, kind: 'auto' },
    orderBy: { createdAt: 'desc' },
    take: 20,
    // Only what the list shows: a full run also carries its plan, photos and costs.
    select: { id: true, url: true, profile: true, count: true, status: true, createdAt: true, _count: { select: { slideshows: { where: { status: 'ready' } } } } },
  });
  return runs.map((r) => ({
    id: r.id,
    url: r.url,
    brandName: (r.profile as unknown as BrandProfile | null)?.brandName ?? null,
    count: r.count,
    readyCount: r._count.slideshows,
    status: r.status as AutoRunStatus,
    createdAt: r.createdAt.toISOString(),
  }));
};

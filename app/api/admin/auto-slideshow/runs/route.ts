/**
 * GET  /api/admin/auto-slideshow/runs — recent runs (newest first, 20); a signed-in user passes ?workspace= and sees its runs
 * POST /api/admin/auto-slideshow/runs — { url, count (1-20), workspaceId (users), tzOffsetMin? } → create a run and start the 6-step
 *      pipeline in the background. `tzOffsetMin` (Date.getTimezoneOffset) plans the workspace's first ideas on the user's days.
 */
import type { NextRequest } from 'next/server';
import { waitUntil } from '@vercel/functions';
import { json } from '../../../../../src/server/admin/route';
import { requireUser, workspaceParam } from '../../../../../src/server/autoSlideshow/access';
import { slideshowRoute } from '../../../../../src/server/autoSlideshow/route';
import { requireSlideshowWorkspace } from '../../../../../src/server/autoSlideshow/workspaces';
import { prisma } from '../../../../../src/lib/db';
import { runAutoPipeline } from '../../../../../src/server/autoSlideshow/pipeline';
import { listRuns } from '../../../../../src/server/autoSlideshow/store';
import { runWaitsForTarget } from '../../../../../src/server/autoSlideshow/targetClient';
import { expireStuckFromPage } from '../../../../../src/server/autoSlideshow/stuck';
import { normalizeUrl } from '../../../../../src/server/companyIntel/profile';
import { enforceRateLimit } from '../../../../../src/server/rateLimit';
import { requireCredits } from '../../../../../src/server/slideshowCredits/charge';
import { DEFAULT_SLIDESHOWS, isSlideshowCount, MAX_SLIDESHOWS } from '../../../../../src/types/admin/autoSlideshow';

// Steps 1-4 run here; on Vercel steps 5-6 continue in their own invocation (see the pipeline hand-off).
export const maxDuration = 300;

export const GET = slideshowRoute(async (req: NextRequest, _ctx: unknown, access) => {
  const [workspaceId] = await Promise.all([access.admin ? undefined : workspaceParam(req, access), expireStuckFromPage()]);
  return json({ runs: await listRuns(workspaceId) });
});

export const POST = slideshowRoute(async (req: NextRequest, _ctx: unknown, access) => {
  const body = (await req.json().catch(() => ({}))) as { url?: unknown; count?: unknown; workspaceId?: unknown; tzOffsetMin?: unknown };
  let url: string;
  try {
    url = normalizeUrl(typeof body.url === 'string' ? body.url : '');
  } catch {
    return json({ error: 'Enter a valid website, like yourbrand.com' }, { status: 400 });
  }
  if (body.count !== undefined && !isSlideshowCount(body.count)) return json({ error: `count must be 1 to ${MAX_SLIDESHOWS}` }, { status: 400 });
  // A user's run belongs to one of their workspaces. Each run pays for photos: a user can start 10 a day in all.
  // Each slideshow costs SLIDESHOW_PRICE_CENTS: the balance must cover the whole run before it starts.
  const count = (body.count as number | undefined) ?? DEFAULT_SLIDESHOWS;
  let workspaceId: string | null = null;
  if (!access.admin) {
    const user = requireUser(access);
    workspaceId = (await requireSlideshowWorkspace(user.userId, typeof body.workspaceId === 'string' ? body.workspaceId : '')).id;
    if (!user.impersonated) await requireCredits(user.userId, count);
    await enforceRateLimit(`slideshow-run:${user.userId}`, 10, 24 * 60 * 60);
    const tz = body.tzOffsetMin;
    if (typeof tz === 'number' && Number.isInteger(tz) && Math.abs(tz) <= 14 * 60) await prisma.workspace.update({ where: { id: workspaceId }, data: { ideaTzOffsetMin: tz } });
  }
  // A new workspace's first run makes no face and no slideshow before the owner picks the target client.
  const waitForTarget = workspaceId ? await runWaitsForTarget(workspaceId) : false;
  const run = await prisma.autoSlideshowRun.create({ data: { url, count, workspaceId, waitForTarget } });
  waitUntil(runAutoPipeline(run.id, 1));
  return json({ runId: run.id }, { status: 201 });
});

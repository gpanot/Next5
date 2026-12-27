import { NextResponse } from 'next/server';
import { saveGeneratingVideos } from '../../../../src/server/admin/ugcVideos';
import { purgeDeletedSlideshowWorkspaces } from '../../../../src/server/autoSlideshow/workspaceTrash';
import { sendWeeklyDigests } from '../../../../src/server/calendar/digest';
import { runGenerationTick } from '../../../../src/server/generation/poll';
import { runBillingDaily } from '../../../../src/server/lifecycle/billingDaily';
import { purgeRemovedRooms } from '../../../../src/server/listings/roomTrash';
import { runDueDrops } from '../../../../src/server/shop/drops';
import { syncDueConnections } from '../../../../src/server/shopImport/service';

export const maxDuration = 60;

/** GET /api/cron/billing-daily — Vercel cron (daily). Grants, expiries, reminders, plus a generation sweep for lost webhooks. Idempotent. */
export async function GET(req: Request): Promise<Response> {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get('authorization') !== `Bearer ${secret}`) {
    return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  }
  const summary = await runBillingDaily();
  const storeSyncs = await syncDueConnections().catch(() => 0);
  const drops = await runDueDrops().catch(() => 0);
  const digests = await sendWeeklyDigests().catch(() => 0);
  const ugcVideosSaved = await saveGeneratingVideos().catch(() => 0);
  const workspacesPurged = await purgeDeletedSlideshowWorkspaces().catch(() => 0);
  const removedPhotosPurged = await purgeRemovedRooms().catch(() => 0);
  await runGenerationTick({ budgetMs: 20_000 });
  return NextResponse.json({ ok: true, summary, storeSyncs, drops, digests, ugcVideosSaved, workspacesPurged, removedPhotosPurged });
}

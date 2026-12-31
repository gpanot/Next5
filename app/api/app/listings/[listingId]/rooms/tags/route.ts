import { after, NextResponse } from 'next/server';
import { authedRoute } from '../../../../../../../src/server/api';
import { getListing, tagUntaggedRooms } from '../../../../../../../src/server/listings/listings';
import { enforceRateLimit } from '../../../../../../../src/server/rateLimit';
import { requireWorkspace } from '../../../../../../../src/server/workspaces/workspaces';

type Ctx = { params: Promise<{ listingId: string }> };

/** POST — finds what room each new photo shows, once, after a run of one-by-one uploads (`rooms?tags=later`). */
export const POST = authedRoute(async (_req, session, { params }: Ctx) => {
  const ws = await requireWorkspace(session.userId, 'brand');
  const { listingId } = await params;
  await getListing(ws.id, listingId);
  await enforceRateLimit(`room-tags:${ws.id}`, 100, 86400);
  after(() => tagUntaggedRooms(ws.id, listingId).catch((err: unknown) => console.error('[listings] tagging failed:', err)));
  return NextResponse.json({ ok: true });
});

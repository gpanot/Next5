import { after, NextResponse } from 'next/server';
import { authedRoute } from '../../../../../../src/server/api';
import { advanceListingPhotos, listListingPhotos } from '../../../../../../src/server/generation/listingPhotos';
import { getListing } from '../../../../../../src/server/listings/listings';
import { requireWorkspace } from '../../../../../../src/server/workspaces/workspaces';

export const maxDuration = 30;

type Ctx = { params: Promise<{ listingId: string }> };

/** GET — every photo made for this listing, newest first. Also advances the ones in progress (answers within ~3 s; the rest runs after). */
export const GET = authedRoute(async (_req, session, { params }: Ctx) => {
  const ws = await requireWorkspace(session.userId, 'brand');
  const { listingId } = await params;
  await getListing(ws.id, listingId);
  const ticks = await advanceListingPhotos(ws.id, listingId, 3_000);
  if (ticks.length > 0) after(() => Promise.all(ticks));
  return NextResponse.json({ photos: await listListingPhotos(ws.id, listingId) });
});

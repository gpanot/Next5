import { NextResponse } from 'next/server';
import { authedRoute } from '../../../../../../../../src/server/api';
import { getListing, toListingDto } from '../../../../../../../../src/server/listings/listings';
import { restoreRoom } from '../../../../../../../../src/server/listings/roomTrash';
import { requireWorkspace } from '../../../../../../../../src/server/workspaces/workspaces';

type Ctx = { params: Promise<{ listingId: string; materialId: string }> };

/** POST — "Undo" after removing a photo. Works for 7 days after the removal. */
export const POST = authedRoute(async (_req, session, { params }: Ctx) => {
  const ws = await requireWorkspace(session.userId, 'brand');
  const { listingId, materialId } = await params;
  await restoreRoom(ws.id, listingId, materialId);
  return NextResponse.json({ listing: await toListingDto(await getListing(ws.id, listingId)) });
});

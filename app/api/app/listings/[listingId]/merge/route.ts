import { after, NextResponse } from 'next/server';
import { authedRoute } from '../../../../../../src/server/api';
import { readJsonObject } from '../../../../../../src/server/http';
import { getListing, tagUntaggedRooms, toListingDto } from '../../../../../../src/server/listings/listings';
import { mergeListings } from '../../../../../../src/server/listings/mergeListings';
import { requireWorkspace } from '../../../../../../src/server/workspaces/workspaces';

type Ctx = { params: Promise<{ listingId: string }> };

/** POST { fromId } — her own photos, uploaded while Zillow was loading, move onto the Zillow property. */
export const POST = authedRoute(async (req, session, { params }: Ctx) => {
  const ws = await requireWorkspace(session.userId, 'brand');
  const { listingId } = await params;
  await mergeListings(ws, listingId, String((await readJsonObject(req)).fromId ?? ''));
  after(() => tagUntaggedRooms(ws.id, listingId).catch((err: unknown) => console.error('[listings] tagging failed:', err)));
  return NextResponse.json({ listing: await toListingDto(await getListing(ws.id, listingId)) });
});

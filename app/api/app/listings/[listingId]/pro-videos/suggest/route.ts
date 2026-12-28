import { NextResponse } from 'next/server';
import { isProDuration, isProRatio } from '../../../../../../../src/lib/proVideo';
import { authedRoute } from '../../../../../../../src/server/api';
import { HttpError } from '../../../../../../../src/server/http';
import { getListing, roomsFor } from '../../../../../../../src/server/listings/listings';
import { suggestBatches } from '../../../../../../../src/server/proVideo/batches';
import { enforceRateLimit } from '../../../../../../../src/server/rateLimit';
import { requireWorkspace } from '../../../../../../../src/server/workspaces/workspaces';

// Gemini reads up to 60 photos.
export const maxDuration = 120;

type Ctx = { params: Promise<{ listingId: string }> };

/** POST SuggestProBody — 2 or 3 sets of photos for a Pro Video. Free for her, so it is rate limited. */
export const POST = authedRoute(async (req, session, { params }: Ctx) => {
  const ws = await requireWorkspace(session.userId, 'brand');
  const { listingId } = await params;
  const { duration, aspect, seen } = ((await req.json().catch(() => null)) ?? {}) as { duration?: unknown; aspect?: unknown; seen?: unknown };
  if (!isProDuration(duration) || !isProRatio(aspect)) throw new HttpError(400, 'invalid_settings', 'Pick a length and a format.');
  const listing = await getListing(ws.id, listingId);
  await enforceRateLimit(`pro-video-suggest:${ws.id}`, 30, 3600);
  return NextResponse.json(await suggestBatches(roomsFor(listing), duration, aspect, seen));
});

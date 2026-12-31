import { NextResponse } from 'next/server';
import { isProRatio } from '../../../../../../../src/lib/proVideo';
import { authedRoute } from '../../../../../../../src/server/api';
import { HttpError } from '../../../../../../../src/server/http';
import { getListing, roomsFor } from '../../../../../../../src/server/listings/listings';
import { suggestBatches } from '../../../../../../../src/server/proVideo/batches';
import { readSets, saveSets } from '../../../../../../../src/server/proVideo/savedSets';
import { enforceRateLimit } from '../../../../../../../src/server/rateLimit';
import { requireWorkspace } from '../../../../../../../src/server/workspaces/workspaces';

// Gemini reads up to 60 photos.
export const maxDuration = 120;

type Ctx = { params: Promise<{ listingId: string }> };

/** GET — the last sets suggested for this home, in the app or in chat. Free, and never asks the AI. */
export const GET = authedRoute(async (_req, session, { params }: Ctx) => {
  const ws = await requireWorkspace(session.userId, 'brand');
  const { listingId } = await params;
  await getListing(ws.id, listingId);
  return NextResponse.json({ saved: await readSets(ws, listingId) });
});

/** POST SuggestProBody — 2 or 3 sets of photos per video length. Free for her, so it is rate limited. */
export const POST = authedRoute(async (req, session, { params }: Ctx) => {
  const ws = await requireWorkspace(session.userId, 'brand');
  const { listingId } = await params;
  const { aspect, seen } = ((await req.json().catch(() => null)) ?? {}) as { aspect?: unknown; seen?: unknown };
  if (!isProRatio(aspect)) throw new HttpError(400, 'invalid_settings', 'Pick a format.');
  const listing = await getListing(ws.id, listingId);
  await enforceRateLimit(`pro-video-suggest:${ws.id}`, 30, 3600);
  const suggested = await suggestBatches(roomsFor(listing), aspect, seen);
  return NextResponse.json({ ...suggested, at: await saveSets(ws, listingId, { aspect, duration: null }, suggested) });
});

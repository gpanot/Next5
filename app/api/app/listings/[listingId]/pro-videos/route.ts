import { NextResponse } from 'next/server';
import { authedRoute } from '../../../../../../src/server/api';
import { listProVideos, startProVideo } from '../../../../../../src/server/proVideo/jobs';
import { requireWorkspace } from '../../../../../../src/server/workspaces/workspaces';

// The video is made in after(): photo copies, the Muse Video task, then polling until it is saved.
export const maxDuration = 300;

type Ctx = { params: Promise<{ listingId: string }> };

/** GET — this home's Pro Videos, newest first, and how long one takes on average. */
export const GET = authedRoute(async (_req, session, { params }: Ctx) => {
  const ws = await requireWorkspace(session.userId, 'brand');
  const { listingId } = await params;
  return NextResponse.json(await listProVideos(ws, listingId));
});

/** POST StartProVideoBody — makes one Pro Video for 1 or 2 credits, by length (402 insufficient_credits when the balance is short). */
export const POST = authedRoute(async (req, session, { params }: Ctx) => {
  const ws = await requireWorkspace(session.userId, 'brand');
  const { listingId } = await params;
  const body = ((await req.json().catch(() => null)) ?? {}) as Record<string, unknown>;
  await startProVideo(ws, listingId, body);
  return NextResponse.json(await listProVideos(ws, listingId));
});

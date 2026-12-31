import { NextResponse } from 'next/server';
import { authedRoute } from '../../../../../../../src/server/api';
import { removeFailedProVideo, retryProVideo } from '../../../../../../../src/server/proVideo/failed';
import { listProVideos } from '../../../../../../../src/server/proVideo/jobs';
import { requireWorkspace } from '../../../../../../../src/server/workspaces/workspaces';

// Trying again makes the video in after(), like the route that starts one.
export const maxDuration = 300;

type Ctx = { params: Promise<{ listingId: string; videoId: string }> };

/** POST — tries a failed Pro Video again with the same photos, format, length and prompt. It costs the same as a new one. */
export const POST = authedRoute(async (_req, session, { params }: Ctx) => {
  const ws = await requireWorkspace(session.userId, 'brand');
  const { listingId, videoId } = await params;
  await retryProVideo(ws, listingId, videoId);
  return NextResponse.json(await listProVideos(ws, listingId));
});

/** DELETE — takes a failed Pro Video off the list. */
export const DELETE = authedRoute(async (_req, session, { params }: Ctx) => {
  const ws = await requireWorkspace(session.userId, 'brand');
  const { listingId, videoId } = await params;
  await removeFailedProVideo(ws, listingId, videoId);
  return NextResponse.json(await listProVideos(ws, listingId));
});

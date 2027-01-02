import { NextResponse } from 'next/server';
import { authedRoute } from '../../../../../../src/server/api';
import { getVideoPostKit } from '../../../../../../src/server/postKit/videoKit';
import { enforceRateLimit } from '../../../../../../src/server/rateLimit';
import { requireWorkspace } from '../../../../../../src/server/workspaces/workspaces';

// Two tries of the writer, each with its Fair Housing check.
export const maxDuration = 90;

type Ctx = { params: Promise<{ videoId: string }> };

/** POST { rewrite?: boolean } — hook, caption and hashtags of a finished video. Kept on the video; `rewrite` writes new ones. */
export const POST = authedRoute(async (req, session, { params }: Ctx) => {
  const ws = await requireWorkspace(session.userId, 'brand');
  const { videoId } = await params;
  const body = (await req.json().catch(() => ({}))) as { rewrite?: unknown } | null;
  await enforceRateLimit(`postkit:${session.userId}`, 300, 3600);
  return NextResponse.json({ postKit: await getVideoPostKit(ws, videoId, { rewrite: body?.rewrite === true }) });
});

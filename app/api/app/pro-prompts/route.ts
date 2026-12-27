import { NextResponse } from 'next/server';
import { authedRoute } from '../../../../src/server/api';
import { readJsonObject } from '../../../../src/server/http';
import { readPrompts, savePrompt } from '../../../../src/server/proVideo/prompts';
import { requireWorkspace } from '../../../../src/server/workspaces/workspaces';

/** GET — her saved Pro Video prompts, one per tab. */
export const GET = authedRoute(async (_req, session) => {
  const ws = await requireWorkspace(session.userId, 'brand');
  return NextResponse.json({ prompts: await readPrompts(ws) });
});

/** PUT { slot, text } — saves one tab. */
export const PUT = authedRoute(async (req, session) => {
  const ws = await requireWorkspace(session.userId, 'brand');
  await savePrompt(ws, await readJsonObject(req));
  return NextResponse.json({ ok: true });
});

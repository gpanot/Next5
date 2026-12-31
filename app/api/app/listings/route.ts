import { NextResponse } from 'next/server';
import { authedRoute } from '../../../../src/server/api';
import { createListing, listListings, toListingDto } from '../../../../src/server/listings/listings';
import { readJsonObject } from '../../../../src/server/http';
import { requireWorkspace } from '../../../../src/server/workspaces/workspaces';

const all = async (workspaceId: string) => Promise.all((await listListings(workspaceId)).map(toListingDto));

/** GET /api/app/listings — her properties and their rooms. */
export const GET = authedRoute(async (_req, session) => {
  const ws = await requireWorkspace(session.userId, 'brand');
  return NextResponse.json({ listings: await all(ws.id) });
});

/** POST { label, attest, visibleAiTag } — she confirms she represents the property. `createdId` is the new one. */
export const POST = authedRoute(async (req, session) => {
  const ws = await requireWorkspace(session.userId, 'brand');
  const body = await readJsonObject(req);
  const created = await createListing(ws, {
    label: String(body.label ?? ''),
    attest: body.attest === true,
    visibleAiTag: body.visibleAiTag === true,
  });
  return NextResponse.json({ listings: await all(ws.id), createdId: created.id });
});

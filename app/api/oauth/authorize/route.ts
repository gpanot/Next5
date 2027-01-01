import { NextResponse } from 'next/server';
import { requireSession } from '../../../../src/server/auth/session';
import { HttpError, readJsonObject, toErrorResponse } from '../../../../src/server/http';
import { requestOf, requireAuthorize } from '../../../../src/server/mcp/authorizeRequest';
import { listConnectable } from '../../../../src/server/mcp/connectable';
import { createFirstWorkspace } from '../../../../src/server/mcp/firstWorkspace';
import { redirectWith } from '../../../../src/server/mcp/oauthCore';
import { clientIp, enforceRateLimit } from '../../../../src/server/rateLimit';
import { readAgreement } from '../../../../src/server/onboarding/consents';
import { asHttpError, issueCode } from '../../../../src/server/mcp/oauthStore';

const str = (v: unknown): string => (typeof v === 'string' ? v : '');

/**
 * GET /api/oauth/authorize?<the /oauth/authorize query> — for the connect screen: which app asks and, when signed in
 * with the Next5 session, the user's workspaces to pick from. A bad request is an error here, never a redirect.
 */
export async function GET(req: Request) {
  try {
    const session = req.headers.has('authorization') ? requireSession(req) : null;
    // Signed out, anyone can ask, and an unknown client id makes us read its metadata document.
    if (!session) await enforceRateLimit(`connect-info:${clientIp(req)}`, 120, 3600);
    const q = new URL(req.url).searchParams;
    const { clientName } = await requireAuthorize(requestOf((k) => q.get(k)));
    const app = { clientName, redirectHost: new URL(str(q.get('redirect_uri'))).host };
    if (!session) return NextResponse.json(app);
    const workspaces = await listConnectable(session.userId);
    return NextResponse.json({ ...app, email: session.email, workspaces });
  } catch (err) {
    return toErrorResponse(err);
  }
}

/**
 * POST /api/oauth/authorize — { ...the /authorize query, state, workspaceId, approve, consents } from the consent page.
 * No workspaceId: a new user with none yet. Allow creates their Real Estate workspace, with the terms they accepted.
 * Returns { redirectTo }: back to Claude with a code, or with error=access_denied when the user said no.
 */
export async function POST(req: Request) {
  try {
    const session = requireSession(req);
    if (session.impersonated) throw new HttpError(403, 'impersonated', 'Connect from your own sign-in, not an "Open as user" tab.');
    const body = await readJsonObject(req);
    const r = requestOf((k) => body[k]);
    const state = str(body.state) || undefined;
    await requireAuthorize(r);
    if (body.approve !== true) return NextResponse.json({ redirectTo: redirectWith(r.redirectUri, { error: 'access_denied', state }) });
    const workspaceId = str(body.workspaceId) || (await createFirstWorkspace(session.userId, session.email, readAgreement(req, body.consents)));
    const code = await issueCode(session.userId, workspaceId, r).catch((err: unknown) => {
      throw asHttpError(err);
    });
    return NextResponse.json({ redirectTo: redirectWith(r.redirectUri, { code, state }) });
  } catch (err) {
    return toErrorResponse(err);
  }
}

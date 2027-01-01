import { NextResponse } from 'next/server';
import { HttpError, readJsonObject, toErrorResponse } from '../../../../src/server/http';
import { requestOf, requireAuthorize } from '../../../../src/server/mcp/authorizeRequest';
import { connectByEmail } from '../../../../src/server/mcp/connectByEmail';
import { redirectWith } from '../../../../src/server/mcp/oauthCore';
import { readAgreement } from '../../../../src/server/onboarding/consents';
import { clientIp, enforceRateLimit } from '../../../../src/server/rateLimit';

/**
 * POST /api/oauth/connect — { ...the /authorize query, state, email, consents } from the connect screen, signed out.
 * New email: { status: 'connected', token, redirectTo }. Existing account: { status: 'code_sent', challenge }.
 */
export async function POST(req: Request) {
  try {
    const ip = clientIp(req);
    await enforceRateLimit(`connect:${ip}`, 30, 3600);
    const body = await readJsonObject(req);
    if (typeof body.email !== 'string') throw new HttpError(400, 'invalid_email', 'Enter a valid email address.');
    const r = requestOf((k) => body[k]);
    await requireAuthorize(r);
    const result = await connectByEmail(body.email, r, readAgreement(req, body.consents), ip);
    if (result.status === 'code_sent') return NextResponse.json(result);
    const state = typeof body.state === 'string' && body.state ? body.state : undefined;
    return NextResponse.json({ status: result.status, token: result.token, redirectTo: redirectWith(r.redirectUri, { code: result.code, state }) });
  } catch (err) {
    return toErrorResponse(err);
  }
}

import { NextResponse } from 'next/server';
import { signInWithCode } from '../../../../../src/server/auth/emailCode';
import { readJsonObject, toErrorResponse } from '../../../../../src/server/http';
import { clientIp, enforceRateLimit } from '../../../../../src/server/rateLimit';

/** POST /api/oauth/connect/code — { challenge, code }: the emailed 6 digits. Returns { token }, the Next5 session. */
export async function POST(req: Request) {
  try {
    await enforceRateLimit(`connect-code:${clientIp(req)}`, 60, 3600);
    const body = await readJsonObject(req);
    const text = (v: unknown) => (typeof v === 'string' ? v : '');
    return NextResponse.json({ token: await signInWithCode(text(body.challenge), text(body.code)) });
  } catch (err) {
    return toErrorResponse(err);
  }
}

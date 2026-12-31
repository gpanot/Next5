import { NextResponse } from 'next/server';
import { businessRoute } from '../../../../../src/server/api';
import { clientIp, enforceRateLimit } from '../../../../../src/server/rateLimit';
import { readJsonObject } from '../../../../../src/server/http';
import { readAgreement } from '../../../../../src/server/onboarding/consents';
import { parseAccountInput, startAccount } from '../../../../../src/server/onboarding/account';

/** POST /api/app/onboarding/account — step 1 of the wizard (no session needed). */
export const POST = businessRoute(async (req) => {
  await enforceRateLimit(`account:${clientIp(req)}`, 5, 3600);
  const body = await readJsonObject(req);
  return NextResponse.json(await startAccount(parseAccountInput(body), readAgreement(req, body.consents)), { status: 201 });
});

import { NextResponse } from 'next/server';
import { authedRoute } from '../../../../src/server/api';
import { HttpError, readJsonObject } from '../../../../src/server/http';
import { readAgreement, recordConsents } from '../../../../src/server/onboarding/consents';

/** POST /api/app/consents — { types: ('terms' | 'face_processing' | 'ai_labeling')[] } */
export const POST = authedRoute(async (req, session) => {
  const body = await readJsonObject(req);
  const agreement = readAgreement(req, body.types);
  if (!agreement.types.includes('terms')) throw new HttpError(400, 'terms_required', 'Accept the terms to continue.');
  await recordConsents(session.userId, agreement);
  return NextResponse.json({ recorded: agreement.types });
});

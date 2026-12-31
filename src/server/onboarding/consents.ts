// server-only — never import from a 'use client' file.

import { CONSENT_TYPES, CONSENT_VERSION, type ConsentType } from '../../config/consents';
import { prisma } from '../../lib/db';

/** What someone just accepted, and from where. */
export type Agreement = { types: ConsentType[]; ip: string | null; userAgent: string | null };

/** Reads the accepted boxes of a request. Anything that is not a consent type is dropped. */
export const readAgreement = (req: Request, types: unknown): Agreement => ({
  types: Array.isArray(types) ? CONSENT_TYPES.filter((type) => types.includes(type)) : [],
  ip: req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? null,
  userAgent: req.headers.get('user-agent')?.slice(0, 300) ?? null,
});

export const recordConsents = async (userId: string, { types, ip, userAgent }: Agreement): Promise<void> => {
  if (types.length === 0) return;
  await prisma.consentRecord.createMany({ data: types.map((type) => ({ userId, type, version: CONSENT_VERSION, ip, userAgent })) });
};

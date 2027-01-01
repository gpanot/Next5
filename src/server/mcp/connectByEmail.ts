// server-only — never import from a 'use client' file.
// The connect screen without a session: a new email gets its account, its Real Estate workspace and a connection in one
// click. An email that already has an account gets a code instead: typing an address never opens someone's account.

import { Prisma } from '@prisma/client';
import { hasSignUpConsents } from '../../config/consents';
import { prisma } from '../../lib/db';
import { TEMPORARY_EMAIL } from '../../lib/emailDomain';
import { deriveFirstName } from '../../lib/firstName';
import { signSessionToken } from '../../lib/studio-auth';
import { sendLoginCode } from '../auth/emailCode';
import { HttpError } from '../http';
import type { Agreement } from '../onboarding/consents';
import { mayOpenAccount } from '../onboarding/emailRule';
import { enforceRateLimit } from '../rateLimit';
import { createFirstWorkspace } from './firstWorkspace';
import { issueCode, type AuthorizeRequest } from './oauthStore';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export type ConnectResult = { status: 'connected'; token: string; code: string } | { status: 'code_sent'; challenge: string };

/** The new user, or null when the email already has an account (or got one a moment ago, in another request). */
const createUser = async (email: string): Promise<{ id: string } | null> => {
  try {
    return await prisma.user.create({ data: { email, displayName: deriveFirstName(email) }, select: { id: true } });
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') return null;
    throw err;
  }
};

/** `r` is already checked (requireAuthorize). */
export const connectByEmail = async (rawEmail: string, r: AuthorizeRequest, agreement: Agreement, ip: string): Promise<ConnectResult> => {
  const email = rawEmail.trim().toLowerCase();
  if (email.length > 160 || !EMAIL_RE.test(email)) throw new HttpError(400, 'invalid_email', 'Enter a valid email address.');
  const codeSent = async (): Promise<ConnectResult> => ({ status: 'code_sent', challenge: await sendLoginCode(email) });

  if (await prisma.user.findUnique({ where: { email }, select: { id: true } })) return codeSent();
  if (!mayOpenAccount(email, 'realtor')) throw new HttpError(400, 'temporary_email', TEMPORARY_EMAIL);
  if (!hasSignUpConsents(agreement.types)) throw new HttpError(400, 'consent_required', 'Accept the terms to connect.');
  // Same limit as the sign-up page, counted together.
  await enforceRateLimit(`account:${ip}`, 5, 3600);
  const user = await createUser(email);
  if (!user) return codeSent();
  const workspaceId = await createFirstWorkspace(user.id, email, agreement);
  return { status: 'connected', token: signSessionToken(user.id, email), code: await issueCode(user.id, workspaceId, r) };
};

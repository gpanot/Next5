/**
 * Custom JWT-based magic-link auth for the Next5 Studio portal.
 *
 * Flow:
 *  1. POST /api/auth/studio/magic  — creates short-lived magic token, sends email via Resend
 *  2. User clicks link → /studio?token=<magic_token>
 *  3. Page POSTs to /api/auth/studio/verify — verifies magic token, returns session token
 *  4. Session token stored in localStorage as "studio_token"
 *  5. All authenticated API calls send: Authorization: Bearer <studio_token>
 */

import { createHmac, timingSafeEqual } from 'node:crypto';
import jwt from 'jsonwebtoken';

const JWT_SECRET = process.env.JWT_SECRET ?? 'dev-secret-change-in-production';

/** 15 minutes — short-lived magic link for "request new link" flow */
const MAGIC_LINK_TTL_S = 15 * 60;

/** 30 days — magic link sent in post-payment email */

/** 30 days — long-lived session */
const SESSION_TTL_S = 30 * 24 * 60 * 60;

/** `name`: typed on the sign-in form; saved on the user when the link is opened (so only the inbox owner sets it). */
export type MagicPayload = { email: string; type: 'magic'; name?: string };
/** `impersonated`: minted by an admin to view the app as this user (short-lived, never stored in localStorage). */
export type SessionPayload = { userId: string; email: string; type: 'session'; impersonated?: boolean };

/** 1 hour — admin "Open as user" session */
const IMPERSONATION_TTL_S = 60 * 60;

export function signMagicToken(email: string, name?: string): string {
  return jwt.sign({ email, type: 'magic', ...(name ? { name } : {}) } satisfies MagicPayload, JWT_SECRET, {
    expiresIn: MAGIC_LINK_TTL_S,
  });
}

export function verifyMagicToken(token: string): MagicPayload {
  const payload = jwt.verify(token, JWT_SECRET) as MagicPayload;
  if (payload.type !== 'magic') throw new Error('Not a magic token');
  return payload;
}

export function signSessionToken(userId: string, email: string): string {
  return jwt.sign({ userId, email, type: 'session' } satisfies SessionPayload, JWT_SECRET, {
    expiresIn: SESSION_TTL_S,
  });
}

/** A short session for an admin viewing the app as this user. */
export function signImpersonationToken(userId: string, email: string): string {
  return jwt.sign({ userId, email, type: 'session', impersonated: true } satisfies SessionPayload, JWT_SECRET, {
    expiresIn: IMPERSONATION_TTL_S,
  });
}

/** 10 minutes: time to open the inbox and type the 6 digits. */
const CODE_TTL_S = 10 * 60;

/** What the browser keeps while the user reads the emailed code. It holds a keyed hash of the code, never the code. */
export type CodeChallenge = { email: string; id: string; hash: string; type: 'code'; iat: number };

const codeHash = (id: string, email: string, code: string): string =>
  createHmac('sha256', JWT_SECRET).update(`login-code:${id}:${email}:${code}`).digest('base64url');

export function signCodeChallenge(email: string, id: string, code: string): string {
  return jwt.sign({ email, id, hash: codeHash(id, email, code), type: 'code' } satisfies Omit<CodeChallenge, 'iat'>, JWT_SECRET, { expiresIn: CODE_TTL_S });
}

/** Throws when the challenge is not ours or is older than 10 minutes. */
export function verifyCodeChallenge(token: string): CodeChallenge {
  const payload = jwt.verify(token, JWT_SECRET) as CodeChallenge;
  if (payload.type !== 'code') throw new Error('Not a code challenge');
  return payload;
}

export const codeMatches = (challenge: CodeChallenge, code: string): boolean => {
  const given = Buffer.from(codeHash(challenge.id, challenge.email, code));
  const expected = Buffer.from(challenge.hash);
  return given.length === expected.length && timingSafeEqual(given, expected);
};

export function verifySessionToken(token: string): SessionPayload {
  const payload = jwt.verify(token, JWT_SECRET) as SessionPayload;
  if (payload.type !== 'session') throw new Error('Not a session token');
  return payload;
}

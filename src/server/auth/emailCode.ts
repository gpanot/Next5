// server-only — never import from a 'use client' file.
// Sign in with a 6-digit code sent by email, typed on the screen that asked for it. Nothing is stored but counters: the
// browser keeps a signed challenge, and the rate limit table counts tries and makes each code work once.

import { randomInt, randomUUID } from 'node:crypto';
import { THEME } from '../../config/theme';
import { prisma } from '../../lib/db';
import { sendEmail } from '../../lib/maileroo';
import { codeMatches, signCodeChallenge, signSessionToken, verifyCodeChallenge, type CodeChallenge } from '../../lib/studio-auth';
import { HttpError } from '../http';
import { enforceRateLimit } from '../rateLimit';

const MAX_TRIES = 5;
/** Longer than a challenge lives (10 minutes). */
const COUNT_WINDOW_S = 15 * 60;

const emailOf = (code: string) => ({
  subject: `${code} is your Next5 code`,
  html: `<div style="font-family:Arial,sans-serif;max-width:480px;margin:0 auto;padding:32px 24px;color:${THEME.ink}"><h1 style="font-size:22px;margin:0 0 12px">Your Next5 code</h1><p style="font-size:34px;font-weight:bold;letter-spacing:8px;margin:0 0 16px">${code}</p><p style="font-size:15px;color:${THEME.muted};line-height:1.6;margin:0">Type it on the page where you entered your email. It works for 10 minutes. Never share it. If you didn't ask for it, ignore this email.</p></div>`,
  plain: `Your Next5 code: ${code}\n\nType it on the page where you entered your email. It works for 10 minutes. Never share it. If you didn't ask for it, ignore this email.`,
});

/** Emails a code to an existing account. Returns the challenge the browser sends back with the code. */
export const sendLoginCode = async (email: string): Promise<string> => {
  // Shared with the sign-in link: 5 emails an hour per address in all.
  await enforceRateLimit(`magic:${email}`, 5, 3600);
  const code = String(randomInt(0, 1_000_000)).padStart(6, '0');
  const sent = await sendEmail({ to: email, ...emailOf(code) });
  if (sent === 'dev-no-key' && process.env.VERCEL_ENV === 'production') throw new HttpError(503, 'email_unavailable', 'We can’t send emails right now. Try again in a few minutes.');
  return signCodeChallenge(email, randomUUID(), code);
};

const readChallenge = (token: string): CodeChallenge => {
  try {
    return verifyCodeChallenge(token);
  } catch {
    throw new HttpError(400, 'code_expired', 'This code has expired. Ask for a new one.');
  }
};

/** Counts from when the code was sent, so the count never restarts while the code still works. */
const countOnce = async (key: string, limit: number, challenge: CodeChallenge, message: string): Promise<void> => {
  try {
    await enforceRateLimit(`${key}:${challenge.id}`, limit, COUNT_WINDOW_S, new Date(challenge.iat * 1000));
  } catch (err) {
    throw err instanceof HttpError && err.status === 429 ? new HttpError(400, 'code_expired', message) : err;
  }
};

/** The right code signs its owner in, once. */
export const signInWithCode = async (token: string, code: string): Promise<string> => {
  const challenge = readChallenge(token);
  await countOnce('code-tries', MAX_TRIES, challenge, 'Too many wrong codes. Ask for a new one.');
  if (!codeMatches(challenge, code)) throw new HttpError(400, 'code_wrong', 'That code is not right. Check the email and try again.');
  await countOnce('code-used', 1, challenge, 'This code was already used. Ask for a new one.');
  const user = await prisma.user.findUnique({ where: { email: challenge.email }, select: { id: true, email: true } });
  if (!user) throw new HttpError(400, 'code_expired', 'This account no longer exists.');
  return signSessionToken(user.id, user.email);
};

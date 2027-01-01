// server-only — never import from a 'use client' file.

import { emailKind } from '../../lib/emailDomain';

/** SIGNUP_EMAIL_ALLOWLIST (comma separated): personal emails that may still sign up, e.g. the team's test accounts. */
const signupExempt = (email: string): boolean =>
  (process.env.SIGNUP_EMAIL_ALLOWLIST ?? '').split(',').some((e) => e.trim().toLowerCase() === email);

/** Business emails only for new accounts, whichever page they sign up on. `email` is trimmed and lower case. */
export const mayOpenAccount = (email: string): boolean => emailKind(email) === 'business' || signupExempt(email);

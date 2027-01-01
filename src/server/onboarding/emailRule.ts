// server-only — never import from a 'use client' file.

import { emailKind } from '../../lib/emailDomain';

/** SIGNUP_EMAIL_ALLOWLIST (comma separated): personal emails that may still sign up, e.g. the team's test accounts. */
const signupExempt = (email: string): boolean =>
  (process.env.SIGNUP_EMAIL_ALLOWLIST ?? '').split(',').some((e) => e.trim().toLowerCase() === email);

/**
 * Who may open a new account. `email` is trimmed and lower case.
 * Realtors: any real inbox, many solo agents work from Gmail. Everyone else: business emails only.
 */
export const mayOpenAccount = (email: string, door: 'realtor' | 'business'): boolean => {
  const kind = emailKind(email);
  return kind === 'business' || (door === 'realtor' && kind === 'personal') || signupExempt(email);
};

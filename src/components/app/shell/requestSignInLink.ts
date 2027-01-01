import { BUSINESS_EMAIL_ONLY, TEMPORARY_EMAIL, WORK_EMAIL_ONLY } from '../../../lib/emailDomain';

export type LinkRequest = { email: string; name?: string; destination: 'app' | 'slideshow'; returnTo?: string };

/** `field`: the email itself is the problem. Otherwise the address is fine and something else went wrong. */
export type LinkError = { field: boolean; message: string };

const OFFLINE = 'You seem to be offline. Check your connection and try again.';
const TOO_MANY = 'Too many tries. Wait a little, then try again.';
const OUR_SIDE = 'Something went wrong on our side. Your email is fine. Try again in a minute.';

/** Says what really went wrong, so nobody fixes an email that was right. */
export const linkErrorOf = (status: number | null, code?: string): LinkError => {
  if (status === null) return { field: false, message: OFFLINE };
  if (status === 429) return { field: false, message: TOO_MANY };
  if (status === 400 && code === TEMPORARY_EMAIL) return { field: true, message: TEMPORARY_EMAIL };
  if (status === 400) return { field: true, message: code === BUSINESS_EMAIL_ONLY ? WORK_EMAIL_ONLY : 'Check this email address and try again.' };
  return { field: false, message: OUR_SIDE };
};

/** Emails a sign-in link. Null when it is on its way. */
export const requestSignInLink = async (body: LinkRequest): Promise<LinkError | null> => {
  const res = await fetch('/api/auth/studio/magic', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }).catch(() => null);
  if (res?.ok) return null;
  const data = (await res?.json().catch(() => null)) as { error?: string } | null | undefined;
  return linkErrorOf(res?.status ?? null, data?.error);
};

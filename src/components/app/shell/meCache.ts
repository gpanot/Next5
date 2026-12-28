'use client';

import { isImpersonating } from '../../../lib/impersonation';
import type { MeDto, ProductLineDto } from '../../../types/business/me';

/**
 * The account answer (/api/app/me) from the last visit on this device, so the app opens at once while the account is
 * checked again in the background. Tied to the session (its last characters), never shown to another account signed in
 * on the same browser, and removed on sign-out.
 */
const KEY = 'next5-me-cache';

type Cached = { owner: string; me: MeDto };

const ownerOf = (token: string): string => token.slice(-16);

/** The saved answer, when it belongs to this session and to the studio being opened. */
export const readCachedMe = (token: string, studio: ProductLineDto | null): MeDto | null => {
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return null;
    const cached = JSON.parse(raw) as Cached;
    const product = cached.me?.workspace?.product;
    return cached.owner === ownerOf(token) && product && (!studio || product === studio) ? cached.me : null;
  } catch {
    return null;
  }
};

/** Keeps the answer for the next visit. An admin viewing the app as a user leaves nothing behind. */
export const writeCachedMe = (token: string, me: MeDto): void => {
  if (isImpersonating() || !me.workspace) return;
  try {
    window.localStorage.setItem(KEY, JSON.stringify({ owner: ownerOf(token), me } satisfies Cached));
  } catch {
    // storage blocked or full: the account just loads from the server next time
  }
};

export const clearCachedMe = (): void => {
  try {
    window.localStorage.removeItem(KEY);
  } catch {
    // storage blocked: nothing was saved
  }
};

// server-only — never import from a 'use client' file.

/** The Videos tab (voiced listing videos) is hidden while Pro Videos is tested: only these accounts see it. */
const VIDEOS_TAB_EMAILS: readonly string[] = ['giompanot@gmail.com'];

export const canSeeVideosTab = (email: string): boolean => VIDEOS_TAB_EMAILS.includes(email.trim().toLowerCase());

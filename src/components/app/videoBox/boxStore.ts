'use client';

import { useSyncExternalStore } from 'react';
import { createLocalStore } from '../../../lib/localStore';
import type { ListingDto } from '../../../types/business/listings';
import { EMPTY_DRAFT, parseBoxDraft, roomsOf, type BoxDraft, type BoxUpload } from './boxModel';

export type BoxState = {
  draft: BoxDraft;
  link: ListingDto | null;
  own: ListingDto | null;
  uploads: BoxUpload[];
  /** The link is being sent to Zillow. */
  linking: boolean;
  linkError: string | null;
  /** Her photos are moving onto the Zillow home. */
  merging: boolean;
  /** Something about the photos went wrong (removing, moving, too many). */
  photoError: string | null;
  /** Goes up each time the property list is out of date. */
  changes: number;
  /** The homes of the stored draft were looked up. Once per page load: later, a home still being made is not in the list yet. */
  restored: boolean;
};

const EMPTY: BoxState = { draft: EMPTY_DRAFT, link: null, own: null, uploads: [], linking: false, linkError: null, merging: false, photoError: null, changes: 0, restored: false };

/** One box per workspace. It outlives the page, so uploads go on while she looks at another property. */
const states = new Map<string, BoxState>();
const listeners = new Set<() => void>();
const storeFor = (ws: string) => createLocalStore(`next5-video-box:${ws}`);

export const readBox = (ws: string): BoxState => {
  const known = states.get(ws);
  if (known) return known;
  const loaded = { ...EMPTY, draft: parseBoxDraft(storeFor(ws).get()) };
  states.set(ws, loaded);
  return loaded;
};

export const writeBox = (ws: string, patch: Partial<BoxState>): void => {
  states.set(ws, { ...readBox(ws), ...patch });
  if (patch.draft) storeFor(ws).set(JSON.stringify(patch.draft));
  listeners.forEach((listener) => listener());
};

export const patchDraft = (ws: string, patch: Partial<BoxDraft>): void => writeBox(ws, { draft: { ...readBox(ws).draft, ...patch } });
export const listChanged = (ws: string): void => writeBox(ws, { changes: readBox(ws).changes + 1 });

/** Empties the box. The homes stay in her properties. */
export const clearBox = (ws: string): void => {
  const { uploads, changes } = readBox(ws);
  uploads.forEach((u) => URL.revokeObjectURL(u.preview));
  writeBox(ws, { ...EMPTY, changes: changes + 1, restored: true });
};

/** She removed this home from her list: a box that still holds it starts over. */
export const forgetHome = (ws: string, listingId: string): void => {
  const { link, own } = readBox(ws);
  if (link?.id === listingId || own?.id === listingId) clearBox(ws);
};

/** After a refresh: finds the homes of the draft in her list. One that is gone is forgotten. */
export const restoreBox = (ws: string, listings: readonly ListingDto[]): void => {
  const { draft, restored } = readBox(ws);
  if (restored) return;
  const find = (id: string | null) => listings.find((l) => l.id === id) ?? null;
  const next = { link: find(draft.linkId), own: find(draft.ownId) };
  const failed = next.link?.importStatus === 'failed' ? next.link : null;
  // Its home was removed: the link goes too, or resumeLink would bring the home back.
  const gone = draft.linkId !== null && next.link === null;
  const emptied = gone && next.own === null;
  writeBox(ws, {
    ...next,
    restored: true,
    ...(failed ? { link: null, linkError: failed.importError ?? 'We can’t read this link.' } : {}),
    draft: { ...draft, url: gone ? '' : draft.url, attested: draft.attested && !emptied, linkId: failed ? null : (next.link?.id ?? null), ownId: next.own?.id ?? null },
  });
};

/** Ids of her photos (uploads on their way included) and of Zillow's. */
export const photoIds = ({ link, own, uploads }: Pick<BoxState, 'link' | 'own' | 'uploads'>): { own: string[]; zillow: string[] } => {
  const rooms = roomsOf(link, own);
  return {
    own: [...rooms.filter((r) => !r.fromZillow).map((r) => r.id), ...uploads.map((u) => u.key)],
    zillow: rooms.filter((r) => r.fromZillow).map((r) => r.id),
  };
};

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
};

export const useBoxState = (ws: string): BoxState => useSyncExternalStore(subscribe, () => readBox(ws), () => EMPTY);

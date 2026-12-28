'use client';

import { useCallback, useSyncExternalStore } from 'react';
import { ApiError, apiFetch } from '../../../../lib/apiClient';
import { createLocalStore } from '../../../../lib/localStore';
import type { ProBatchesResponse, SuggestProBody } from '../../../../types/business/proVideos';
import { EMPTY_DRAFT, parseDraft, type ProDraft } from './proDraft';

type State = { draft: ProDraft; suggesting: boolean; error: string | null };

const EMPTY: State = { draft: EMPTY_DRAFT, suggesting: false, error: null };

/** One entry per home. It outlives the panel, so photos suggested while she is on another page are there when she is back. */
const states = new Map<string, State>();
const listeners = new Set<() => void>();
const storeFor = (listingId: string) => createLocalStore(`next5-pro-draft:${listingId}`);

const read = (listingId: string): State => {
  const known = states.get(listingId);
  if (known) return known;
  const loaded = { ...EMPTY, draft: parseDraft(storeFor(listingId).get()) };
  states.set(listingId, loaded);
  return loaded;
};

const write = (listingId: string, patch: Partial<State>): void => {
  states.set(listingId, { ...read(listingId), ...patch });
  if (patch.draft) storeFor(listingId).set(JSON.stringify(patch.draft));
  listeners.forEach((listener) => listener());
};

const change = (listingId: string, patch: Partial<ProDraft>): void => write(listingId, { draft: { ...read(listingId).draft, ...patch } });

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
};

const suggest = async (listingId: string): Promise<void> => {
  const { draft, suggesting } = read(listingId);
  if (suggesting) return;
  write(listingId, { suggesting: true, error: null });
  try {
    const json: SuggestProBody = { duration: draft.duration, aspect: draft.aspect, seen: draft.batches.map((b) => b.photoIds) };
    const { batches, checked } = await apiFetch<ProBatchesResponse>(`/api/app/listings/${listingId}/pro-videos/suggest`, { method: 'POST', json });
    change(listingId, { batches, checked, picked: 0 });
  } catch (err) {
    write(listingId, { error: err instanceof ApiError ? err.message : 'Could not check the photos. Try again.' });
  } finally {
    write(listingId, { suggesting: false });
  }
};

/** Format, length and photo sets of this home's next Pro Video, and her changes to them. */
export const useProDraft = (listingId: string) => {
  const { draft, suggesting, error } = useSyncExternalStore(subscribe, () => read(listingId), () => EMPTY);
  const set = useCallback((patch: Partial<ProDraft>) => change(listingId, patch), [listingId]);

  /** Changing a set also picks it. */
  const setPhotos = (index: number, photoIds: string[]) =>
    set({ picked: index, batches: draft.batches.map((batch, i) => (i === index ? { ...batch, photoIds } : batch)) });

  return { ...draft, suggesting, error, set, setPhotos, suggest: () => void suggest(listingId) };
};

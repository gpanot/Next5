'use client';

import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import { ApiError, apiFetch } from '../../../../lib/apiClient';
import { createLocalStore } from '../../../../lib/localStore';
import { PRO_DURATIONS } from '../../../../lib/proVideo';
import type { SavedProSetsResponse, SuggestProBody, SuggestedProSets } from '../../../../types/business/proVideos';
import { EMPTY_DRAFT, adoptSaved, choicesFrom, parseDraft, type ProChoice, type ProDraft } from './proDraft';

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
    const json: SuggestProBody = { aspect: draft.aspect, seen: PRO_DURATIONS.flatMap((d) => draft.choices[d].batches.map((b) => b.photoIds)) };
    const suggested = await apiFetch<SuggestedProSets>(`/api/app/listings/${listingId}/pro-videos/suggest`, { method: 'POST', json });
    change(listingId, { choices: choicesFrom(suggested), at: suggested.at });
  } catch (err) {
    write(listingId, { error: err instanceof ApiError ? err.message : 'Could not check the photos. Try again.' });
  } finally {
    write(listingId, { suggesting: false });
  }
};

/** Brings in sets suggested in chat or on another device. Without an answer, this browser's own draft stays. */
const syncSaved = async (listingId: string): Promise<void> => {
  const reply = await apiFetch<SavedProSetsResponse>(`/api/app/listings/${listingId}/pro-videos/suggest`).catch(() => null);
  const { draft, suggesting } = read(listingId);
  const newer = suggesting || !reply ? null : adoptSaved(draft, reply.saved);
  if (newer) change(listingId, newer);
};

/** Format, length and the photo sets for that length of this home's next Pro Video, and her changes to them. */
export const useProDraft = (listingId: string) => {
  const { draft, suggesting, error } = useSyncExternalStore(subscribe, () => read(listingId), () => EMPTY);
  /** The home whose saved sets were checked: from then on, no set shows up by itself. */
  const [syncedFor, setSyncedFor] = useState<string | null>(null);
  useEffect(() => void syncSaved(listingId).then(() => setSyncedFor(listingId)), [listingId]);
  const { aspect, duration, choices } = draft;
  const choice = choices[duration];
  const set = useCallback((patch: Partial<Pick<ProDraft, 'aspect' | 'duration'>>) => change(listingId, patch), [listingId]);
  const setChoice = (patch: Partial<ProChoice>) => change(listingId, { choices: { ...choices, [duration]: { ...choice, ...patch } } });
  const setPicked = (picked: number) => setChoice({ picked });

  /** Changing a set also picks it. */
  const setPhotos = (index: number, photoIds: string[]) =>
    setChoice({ picked: index, batches: choice.batches.map((batch, i) => (i === index ? { ...batch, photoIds } : batch)) });

  return { aspect, duration, ...choice, suggesting, error, synced: syncedFor === listingId, set, setPicked, setPhotos, suggest: () => void suggest(listingId) };
};

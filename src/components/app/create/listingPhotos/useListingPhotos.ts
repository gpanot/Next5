'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { ApiError, apiFetch } from '../../../../lib/apiClient';
import type { ItemStatusDto, ListingPhotoDto } from '../../../../types/business/batches';

const POLL_MS = 2_500;
const MAX_BACKOFF_MS = 30_000;
const IN_FLIGHT: readonly ItemStatusDto[] = ['queued', 'submitting', 'generating'];

type State = { photos: ListingPhotoDto[] | null; error: string | null };

/** The photos made for one property, polled while some are being made (each GET also advances generation). */
export const useListingPhotos = (listingId: string) => {
  const [state, setState] = useState<State>({ photos: null, error: null });
  const lastAsked = useRef(0);
  const patches = useRef(0);
  const failures = useRef(0);

  const refresh = useCallback(async (): Promise<void> => {
    const asked = ++lastAsked.current;
    try {
      let photos: ListingPhotoDto[];
      let patchesBefore: number;
      // An answer asked before a local change would undo that change, so ask again.
      do {
        patchesBefore = patches.current;
        ({ photos } = await apiFetch<{ photos: ListingPhotoDto[] }>(`/api/app/listings/${listingId}/photos`));
      } while (patches.current !== patchesBefore);
      failures.current = 0;
      // A slower, older answer must not replace a newer one.
      if (asked === lastAsked.current) setState({ photos, error: null });
    } catch (err) {
      failures.current += 1;
      if (asked === lastAsked.current) setState((prev) => ({ ...prev, error: err instanceof ApiError ? err.message : 'Could not load your photos.' }));
    }
  }, [listingId]);

  useEffect(() => {
    const timer = setTimeout(() => void refresh(), 0);
    return () => clearTimeout(timer);
  }, [refresh]);

  const making = (state.photos ?? []).filter((p) => IN_FLIGHT.includes(p.status)).length;
  const busy = making > 0;

  useEffect(() => {
    if (!busy) return;
    let stopped = false;
    let timer = 0;
    const schedule = () => {
      timer = window.setTimeout(async () => {
        if (!document.hidden) await refresh();
        if (!stopped) schedule();
      }, Math.min(MAX_BACKOFF_MS, POLL_MS * 2 ** failures.current));
    };
    schedule();
    return () => {
      stopped = true;
      window.clearTimeout(timer);
    };
  }, [busy, refresh]);

  /** Changes one photo at once after an action, without waiting for the next load. */
  const patchPhoto = useCallback((id: string, patch: Partial<ListingPhotoDto>) => {
    patches.current += 1;
    setState((prev) => ({ ...prev, photos: prev.photos?.map((p) => (p.id === id ? { ...p, ...patch } : p)) ?? null }));
  }, []);

  return { ...state, making, refresh, patchPhoto };
};

export type ListingPhotos = ReturnType<typeof useListingPhotos>;

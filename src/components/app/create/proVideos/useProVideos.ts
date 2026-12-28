'use client';

import { useEffect, useState } from 'react';
import { useApi } from '../../../../hooks/useApi';
import { track } from '../../../../lib/analytics';
import { ApiError, apiFetch } from '../../../../lib/apiClient';
import type { ProVideosResponse, StartProVideoBody } from '../../../../types/business/proVideos';
import { announceVideosStarted, isVideoBusy } from '../../listingVideos/presets';
import { useWorkspace } from '../../shell/WorkspaceProvider';

const POLL_MS = 5_000;
/** Coming back to this home within this time shows the list already loaded. */
const LIST_MAX_AGE_MS = 5 * 60_000;
type Problem = { message: string; noCredits: boolean };

const problemOf = (err: unknown, fallback: string): Problem => ({
  message: err instanceof ApiError ? err.message : fallback,
  noCredits: err instanceof ApiError && err.code === 'insufficient_credits',
});

/** This home's Pro Videos, refreshed while one is being made, and the call that starts one. */
export const useProVideos = (listingId: string) => {
  const path = `/api/app/listings/${listingId}/pro-videos`;
  const api = useApi<ProVideosResponse>(path, { cached: true, maxAgeMs: LIST_MAX_AGE_MS });
  const { refresh: refreshMe } = useWorkspace();
  const [starting, setStarting] = useState(false);
  const [problem, setProblem] = useState<Problem | null>(null);
  const { refresh } = api;
  const videos = api.data?.videos ?? [];
  const busy = videos.some(isVideoBusy);

  useEffect(() => {
    if (!busy) return;
    const timer = setInterval(refresh, POLL_MS);
    return () => clearInterval(timer);
  }, [busy, refresh]);

  /** True when the video started. */
  const start = async (body: StartProVideoBody): Promise<boolean> => {
    setStarting(true);
    setProblem(null);
    try {
      await apiFetch(path, { method: 'POST', json: body });
      track('pro_video_started', { listingId, duration: body.duration, aspect: body.aspect, photos: body.photoIds.length });
      announceVideosStarted();
      refresh();
      refreshMe();
      return true;
    } catch (err) {
      setProblem(problemOf(err, 'Could not start the video.'));
      return false;
    } finally {
      setStarting(false);
    }
  };

  return { videos, averageMs: api.data?.averageMs ?? null, loading: api.loading && !api.data, loadError: api.error, refresh, start, starting, problem };
};

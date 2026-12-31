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

export type FailedActions = ReturnType<typeof useProVideos>['failed'];

/** This home's Pro Videos, refreshed while one is being made, and the call that starts one. */
export const useProVideos = (listingId: string) => {
  const path = `/api/app/listings/${listingId}/pro-videos`;
  const api = useApi<ProVideosResponse>(path, { cached: true, maxAgeMs: LIST_MAX_AGE_MS });
  const { refresh: refreshMe } = useWorkspace();
  const [starting, setStarting] = useState(false);
  const [problem, setProblem] = useState<Problem | null>(null);
  const [acting, setActing] = useState<{ id: string; kind: 'retry' | 'remove' } | null>(null);
  const [failedProblem, setFailedProblem] = useState<Problem | null>(null);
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

  /** Tries a failed video again, or takes it off the list. */
  const act = async (id: string, kind: 'retry' | 'remove'): Promise<void> => {
    setActing({ id, kind });
    setFailedProblem(null);
    try {
      await apiFetch(`${path}/${id}`, { method: kind === 'retry' ? 'POST' : 'DELETE' });
      track(kind === 'retry' ? 'pro_video_retried' : 'pro_video_removed', { listingId });
      if (kind === 'retry') announceVideosStarted();
    } catch (err) {
      setFailedProblem(problemOf(err, kind === 'retry' ? 'Could not start the video.' : 'Could not remove the video.'));
    } finally {
      refresh();
      refreshMe();
      setActing(null);
    }
  };
  const failed = { acting, problem: failedProblem, retry: (id: string) => void act(id, 'retry'), remove: (id: string) => void act(id, 'remove') };

  return { failed, videos, averageMs: api.data?.averageMs ?? null, loading: api.loading && !api.data, loadError: api.error, refresh, start, starting, problem };
};

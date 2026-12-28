'use client';

import { useCallback, useEffect, useState } from 'react';
import { ApiError, apiFetch, getStoredToken, lastChangeAt } from '../lib/apiClient';

type Result<T> = { key: string; data: T | null; error: string | null };
type Options = {
  /** Show the last answer at once when this page asked before, then update it. */
  cached?: boolean;
  /** With `cached`: reuse an answer younger than this without asking again, unless this tab changed something since. */
  maxAgeMs?: number;
};

/** Last answers and first loads on their way, per session, until the page is reloaded. */
const answers = new Map<string, { data: unknown; askedAt: number }>();
const loading = new Map<string, Promise<unknown>>();
const cacheKey = (path: string): string => `${getStoredToken() ?? ''}|${path}`;

const load = <T>(path: string, fresh: boolean, maxAgeMs = 0): Promise<T> => {
  const key = cacheKey(path);
  const askedAt = Date.now();
  const known = answers.get(key);
  if (!fresh && known && askedAt - known.askedAt < maxAgeMs && known.askedAt > lastChangeAt()) return Promise.resolve(known.data as T);
  const running = loading.get(key);
  // A refresh follows a change, so it never settles for an answer asked before it.
  if (running && !fresh) return running as Promise<T>;
  const request = apiFetch<T>(path).then((data) => {
    // An older, slower answer must not replace a newer one.
    if (loading.get(key) === request) answers.set(key, { data, askedAt });
    return data;
  });
  loading.set(key, request);
  const done = () => { if (loading.get(key) === request) loading.delete(key); };
  request.then(done, done);
  return request;
};

/** Loads `path` ahead of a `useApi(path, { cached: true })` that will need it. */
export const prefetchApi = (path: string): void => {
  if (!answers.has(cacheKey(path))) load(path, false).catch(() => undefined);
};

/** GET `path` with the session token. Pass null to skip. State is keyed by path so stale data never leaks. */
export const useApi = <T>(path: string | null, { cached = false, maxAgeMs = 0 }: Options = {}) => {
  const [nonce, setNonce] = useState(0);
  const [result, setResult] = useState<Result<T> | null>(null);
  const key = path ? `${path}#${nonce}` : '';

  useEffect(() => {
    if (!path) return;
    let cancelled = false;
    (cached ? load<T>(path, nonce > 0, maxAgeMs) : apiFetch<T>(path))
      .then((data) => !cancelled && setResult({ key, data, error: null }))
      .catch((err: unknown) => !cancelled && setResult({ key, data: null, error: err instanceof ApiError ? err.message : 'Something went wrong.' }));
    return () => {
      cancelled = true;
    };
  }, [path, key, nonce, cached, maxAgeMs]);

  const current = result?.key === key ? result : null;
  const refresh = useCallback(() => setNonce((n) => n + 1), []);
  const remembered = cached && path ? ((answers.get(cacheKey(path))?.data as T | undefined) ?? null) : null;
  return {
    data: current?.data ?? (result && path && result.key.startsWith(`${path}#`) ? result.data : null) ?? remembered,
    error: current?.error ?? null,
    loading: Boolean(path) && !current,
    refresh,
  };
};

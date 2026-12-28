'use client';

import { useEffect, useState } from 'react';

/** Shown wait for a video: a 5-minute countdown, so she never waits past what we promised. */
export const VIDEO_MAKE_MS = 5 * 60_000;
/** After the countdown: 80%, then +1% every 10 s, holding at 98% until the video is ready. */
const OVERTIME_START = 80;
const OVERTIME_MAX = 98;
const OVERTIME_STEP_MS = 10_000;

export const useNow = (active: boolean) => {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [active]);
  return now;
};

const mmss = (ms: number) => {
  const s = Math.ceil(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

/** "4:12" while counting down, then "80%" … "98%" once the time is up. */
export const makingLabel = (startedAt: number, now: number, expectedMs = VIDEO_MAKE_MS): string => {
  const left = startedAt + expectedMs - now;
  if (left > 0) return mmss(left);
  return `${Math.min(OVERTIME_MAX, OVERTIME_START + Math.floor(-left / OVERTIME_STEP_MS))}%`;
};

/** "1:34 left" for the one of these videos that finishes last, or its percentage once the time is up. */
export const lastToFinishLabel = (videos: readonly { createdAt: string; expectedMs: number | null }[], now: number): string => {
  const [last] = videos
    .map((v) => ({ startedAt: Date.parse(v.createdAt), expectedMs: v.expectedMs ?? VIDEO_MAKE_MS }))
    .sort((a, b) => b.startedAt + b.expectedMs - (a.startedAt + a.expectedMs));
  if (!last) return '';
  const label = makingLabel(last.startedAt, now, last.expectedMs);
  return label.endsWith('%') ? label : `${label} left`;
};

/** Countdown from the start to the expected time (5 minutes unless given), then a slow percentage. Survives leaving and coming back. */
export const MakingTimer = ({ startedAt, expectedMs }: { startedAt: string; expectedMs?: number }) => (
  <span className="font-mono text-[13px] font-semibold tabular-nums text-app-ink" aria-live="off">
    {makingLabel(Date.parse(startedAt), useNow(true), expectedMs)}
  </span>
);

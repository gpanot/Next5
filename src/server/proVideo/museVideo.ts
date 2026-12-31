// server-only — never import from a 'use client' file.
// Muse Video "with references" on reAPI (https://reapi.ai/docs/muse-video): submit, then poll the task.
// Muse Video 2 (https://reapi.ai/docs/muse-video-2) takes over when Muse Video fails: same price, same photos and prompt.

import type { ProDuration, ProRatio } from '../../lib/proVideo';
import { reapiRequest } from '../admin/wan3Provider';

export const MUSE_VIDEO_MODEL = 'muse-video';
export const MUSE_FALLBACK_MODEL = 'muse-video-2';
export type MuseModel = typeof MUSE_VIDEO_MODEL | typeof MUSE_FALLBACK_MODEL;

/** Fields only Muse Video 2 takes. */
const EXTRA_BODY: Record<MuseModel, Record<string, unknown>> = {
  [MUSE_VIDEO_MODEL]: {},
  [MUSE_FALLBACK_MODEL]: { generation_type: 'reference', output_format: 'mp4', mute_voice: false, prompt_policy: 'preserve_intent', content_filter: true },
};

/** List price of both models when a finished task reports no credits: $0.10 per 10 s (reapi.ai, 2026-12-31). */
const USD_MICROS_PER_SECOND = 10_000;

type MuseInput = { prompt: string; imageUrls: string[]; aspect: ProRatio; duration: ProDuration; model?: MuseModel };

type MuseTask = {
  id?: string;
  status?: string;
  output?: { video_urls?: string[] } | null;
  error?: unknown;
  usage?: { credits?: number };
};

export type MuseState =
  | { state: 'generating' }
  | { state: 'done'; videoUrl: string; costMicros: number }
  | { state: 'failed'; error: string };

/** Starts one clip and returns its task id. `imageUrls` must be public or signed HTTPS links. */
export const submitMuseVideo = async ({ prompt, imageUrls, aspect, duration, model = MUSE_VIDEO_MODEL }: MuseInput): Promise<string> => {
  const task = await reapiRequest<MuseTask>('POST', '/videos/generations', {
    model, prompt, image_urls: imageUrls, aspect_ratio: aspect, duration, resolution: '720p', audio: true, n: 1, ...EXTRA_BODY[model],
  }, 60_000);
  if (!task.id) throw new Error('Muse Video returned no task id');
  return task.id;
};

const FAILED = new Set(['failed', 'cancelled', 'expired', 'error']);

/** Reads a task reply. Failed tasks are refunded by reAPI, so they carry no cost. */
export const readMuseTask = (task: MuseTask, duration: number): MuseState => {
  const status = (task.status ?? '').toLowerCase();
  if (FAILED.has(status)) return { state: 'failed', error: `Muse Video failed: ${JSON.stringify(task.error ?? status).slice(0, 500)}` };
  if (status !== 'completed') return { state: 'generating' };
  const videoUrl = task.output?.video_urls?.[0];
  if (!videoUrl) return { state: 'failed', error: 'Muse Video finished without a video' };
  const credits = task.usage?.credits;
  // 1 reAPI credit = $0.001.
  return { state: 'done', videoUrl, costMicros: credits ? credits * 1_000 : duration * USD_MICROS_PER_SECOND };
};

export const checkMuseVideo = async (taskId: string, duration: number): Promise<MuseState> =>
  readMuseTask(await reapiRequest<MuseTask>('GET', `/tasks/${taskId}`, undefined, 20_000), duration);

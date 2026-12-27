// server-only — never import from a 'use client' file.
// Gemini looks at every photo of the home and suggests 2 or 3 sets for a Pro Video. She edits them before paying.

import type { PostMaterial } from '@prisma/client';
import { isWeakTag } from '../../lib/listingPhotos';
import { MIN_SECONDS_PER_PHOTO, PRO_MIN_PHOTOS, maxProPhotos, type ProDuration, type ProRatio } from '../../lib/proVideo';
import type { ProBatchDto, ProBatchesResponse } from '../../types/business/proVideos';
import { GEMINI_FLASH, openRouterChat, parseJsonObject } from '../ai/openrouter';
import { HttpError } from '../http';
import { mapLimit } from '../listings/mapLimit';
import { loadThumb } from '../storage/thumbs';

const MAX_BATCHES = 3;

const systemPrompt = (duration: ProDuration, aspect: ProRatio): string => {
  const max = maxProPhotos(duration);
  return `You pick photos of one home for a cinematic ${duration}-second real estate tour video in ${aspect}. An AI video model turns the picked photos into moving shots.
Suggest 3 different sets (2 if the gallery is small). Each set has ${Math.max(PRO_MIN_PHOTOS, max - 2)} to ${max} photos, so each photo gets at least ${MIN_SECONDS_PER_PHOTO} seconds.
Rules for each set:
- Order the photos like a real visit: outside first, then the main rooms, and end on the strongest view.
- Pick sharp, bright, wide photos with depth. ${aspect === '9:16' ? 'Prefer photos that still read well when cropped to a tall frame.' : ''}
- Never pick floor plans, maps, documents, logos, collages, blurry or dark photos.
- Never pick two photos of the same room from nearly the same angle.
- Give each set its own idea, for example the full tour, the best rooms, or outdoor living.
Titles: 2 to 4 plain words. Reasons: one short, simple sentence for the realtor about what the set shows.
Return JSON: {"batches":[{"title":"…","reason":"…","photos":[3,1,7]}]} using the photo numbers.`;
};

const text = (value: unknown, max: number): string => (typeof value === 'string' ? value.trim().slice(0, max) : '');

/** Cleans Gemini's reply: known photo numbers only, no repeats, never more than the length can hold. */
export const readBatches = (reply: Record<string, unknown> | null, ids: readonly string[], duration: ProDuration): ProBatchDto[] => {
  const raw = Array.isArray(reply?.batches) ? (reply.batches as unknown[]) : [];
  return raw.flatMap((item, i) => {
    const batch = (item ?? {}) as { title?: unknown; reason?: unknown; photos?: unknown };
    const numbers = Array.isArray(batch.photos) ? batch.photos.map(Number) : [];
    const photoIds = [...new Set(numbers.map((n) => ids[n - 1]).filter((id): id is string => Boolean(id)))].slice(0, maxProPhotos(duration));
    if (photoIds.length < PRO_MIN_PHOTOS) return [];
    return [{ title: text(batch.title, 40) || `Set ${i + 1}`, reason: text(batch.reason, 160), photoIds }];
  }).slice(0, MAX_BATCHES);
};

/** When Gemini cannot answer: the first good photos, so she can still go on by hand. */
const fallbackBatch = (rooms: readonly PostMaterial[], duration: ProDuration): ProBatchDto => {
  const good = rooms.filter((r) => !isWeakTag(r.tag));
  const pool = good.length >= PRO_MIN_PHOTOS ? good : rooms;
  return { title: 'First photos', reason: 'The first photos of this home. Change them as you like.', photoIds: pool.slice(0, maxProPhotos(duration)).map((r) => r.id) };
};

/** Gemini gets the small copies: reading every full photo first took longer than the pick itself. */
const thumbDataUrl = async (key: string): Promise<string | null> => {
  const thumb = await loadThumb(key).catch(() => null);
  return thumb ? `data:image/jpeg;base64,${thumb.toString('base64')}` : null;
};

export const suggestBatches = async (rooms: readonly PostMaterial[], duration: ProDuration, aspect: ProRatio): Promise<ProBatchesResponse> => {
  if (rooms.length < PRO_MIN_PHOTOS) throw new HttpError(400, 'listing_no_photos', `Add at least ${PRO_MIN_PHOTOS} photos of this home first.`);
  const loaded = await mapLimit(rooms, 20, async (room) => ({ room, url: await thumbDataUrl(room.r2Key) }));
  const photos = loaded.filter((p): p is { room: PostMaterial; url: string } => p.url !== null);
  const reply = await openRouterChat(
    [
      { role: 'system', content: systemPrompt(duration, aspect) },
      {
        role: 'user',
        content: photos.flatMap(({ room, url }, i) => [
          { type: 'text' as const, text: `Photo ${i + 1}${room.tag ? ` (${room.tag})` : ''}` },
          { type: 'image_url' as const, image_url: { url } },
        ]),
      },
    ],
    { model: GEMINI_FLASH, maxTokens: 3_000, reasoning: 'low', timeoutMs: 80_000 },
  );
  const batches = readBatches(parseJsonObject(reply), photos.map((p) => p.room.id), duration);
  return batches.length > 0 ? { batches, checked: true } : { batches: [fallbackBatch(rooms, duration)], checked: false };
};

// server-only — never import from a 'use client' file.
// Gemini looks at every photo of the home and suggests 2 or 3 sets per length of a Pro Video. She edits them before paying.

import type { PostMaterial } from '@prisma/client';
import { isWeakTag } from '../../lib/listingPhotos';
import { MIN_SECONDS_PER_PHOTO, PRO_DURATIONS, PRO_MIN_PHOTOS, maxProPhotos, type ProDuration, type ProRatio } from '../../lib/proVideo';
import type { ProBatchDto, ProBatchesResponse, ProSetsDto } from '../../types/business/proVideos';
import { GEMINI_FLASH, openRouterChat, parseJsonObject } from '../ai/openrouter';
import { HttpError } from '../http';
import { mapLimit } from '../listings/mapLimit';
import { loadThumb } from '../storage/thumbs';

const MAX_BATCHES = 3;

/** Top-level key of each length in Gemini's reply. */
const setsKey = (duration: ProDuration): string => `sets_${duration}s`;

const lengthRule = (duration: ProDuration): string => {
  const max = maxProPhotos(duration);
  return `- "${setsKey(duration)}": sets for the ${duration}-second video, ${Math.max(PRO_MIN_PHOTOS, max - 2)} to ${max} photos each.`;
};

const systemPrompt = (aspect: ProRatio): string => {
  const example = '[{"title":"…","reason":"…","photos":[3,1,7]}]';
  return `You pick photos of one home for a cinematic real estate tour video in ${aspect}. An AI video model turns the picked photos into moving shots.
The realtor can make a ${PRO_DURATIONS.join('-second or a ')}-second video, so suggest sets for each length:
${PRO_DURATIONS.map(lengthRule).join('\n')}
Suggest 3 different sets per length (2 if the gallery is small). Each photo gets at least ${MIN_SECONDS_PER_PHOTO} seconds. Fill the longer video with more rooms and views, not with weaker photos.
Rules for each set:
- Order the photos like a real visit: outside first, then the main rooms, and end on the strongest view.
- Pick sharp, bright, wide photos with depth. ${aspect === '9:16' ? 'Prefer photos that still read well when cropped to a tall frame.' : ''}
- Never pick floor plans, maps, documents, logos, collages, blurry or dark photos.
- Never pick two photos of the same room from nearly the same angle.
- Give each set its own idea, for example the full tour, the best rooms, or outdoor living.
Titles: 2 to 4 plain words. Reasons: one short, simple sentence for the realtor about what the set shows.
Return JSON: {${PRO_DURATIONS.map((d) => `"${setsKey(d)}":${example}`).join(',')}} using the photo numbers.`;
};

const text = (value: unknown, max: number): string => (typeof value === 'string' ? value.trim().slice(0, max) : '');

/** Cleans Gemini's reply: known photo numbers only, no repeats, never more than the length can hold. */
export const readBatches = (reply: Record<string, unknown> | null, ids: readonly string[], duration: ProDuration): ProBatchDto[] => {
  const raw = reply?.[setsKey(duration)];
  return (Array.isArray(raw) ? (raw as unknown[]) : []).flatMap((item, i) => {
    const batch = (item ?? {}) as { title?: unknown; reason?: unknown; photos?: unknown };
    const numbers = Array.isArray(batch.photos) ? batch.photos.map(Number) : [];
    const photoIds = [...new Set(numbers.map((n) => ids[n - 1]).filter((id): id is string => Boolean(id)))].slice(0, maxProPhotos(duration));
    if (photoIds.length < PRO_MIN_PHOTOS) return [];
    return [{ title: text(batch.title, 40) || `Set ${i + 1}`, reason: text(batch.reason, 160), photoIds }];
  }).slice(0, MAX_BATCHES);
};

/** Tells Gemini which sets she already has, by photo number. Empty when there are none. Unknown ids are ignored. */
export const seenNote = (seen: unknown, ids: readonly string[]): string => {
  const sets = (Array.isArray(seen) ? seen : []).slice(0, MAX_BATCHES * PRO_DURATIONS.length).flatMap((set: unknown) => {
    const numbers = Array.isArray(set) ? [...new Set(set.map((id) => ids.indexOf(id) + 1))].filter((n) => n > 0) : [];
    return numbers.length > 0 ? [`[${numbers.join(', ')}]`] : [];
  });
  if (sets.length === 0) return '';
  return `She already has these sets and wants new ones: ${sets.join(', ')}. Suggest different sets with new ideas. Use photos outside these sets as much as the rules above allow, and never return one of these sets again.`;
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

/** One call for every length: the photos are the slow and costly part, and she can change the length without a new wait. */
export const suggestBatches = async (rooms: readonly PostMaterial[], aspect: ProRatio, seen?: unknown): Promise<ProBatchesResponse> => {
  if (rooms.length < PRO_MIN_PHOTOS) throw new HttpError(400, 'listing_no_photos', `Add at least ${PRO_MIN_PHOTOS} photos of this home first.`);
  const loaded = await mapLimit(rooms, 20, async (room) => ({ room, url: await thumbDataUrl(room.r2Key) }));
  const photos = loaded.filter((p): p is { room: PostMaterial; url: string } => p.url !== null);
  const ids = photos.map((p) => p.room.id);
  const reply = await openRouterChat(
    [
      { role: 'system', content: [systemPrompt(aspect), seenNote(seen, ids)].filter(Boolean).join('\n') },
      {
        role: 'user',
        content: photos.flatMap(({ room, url }, i) => [
          { type: 'text' as const, text: `Photo ${i + 1}${room.tag ? ` (${room.tag})` : ''}` },
          { type: 'image_url' as const, image_url: { url } },
        ]),
      },
    ],
    { model: GEMINI_FLASH, maxTokens: 5_000, reasoning: 'low', timeoutMs: 80_000 },
  );
  const parsed = parseJsonObject(reply);
  const setsFor = (duration: ProDuration): ProSetsDto => {
    const batches = readBatches(parsed, ids, duration);
    return batches.length > 0 ? { batches, checked: true } : { batches: [fallbackBatch(rooms, duration)], checked: false };
  };
  return { sets: Object.fromEntries(PRO_DURATIONS.map((d) => [d, setsFor(d)])) as ProBatchesResponse['sets'] };
};

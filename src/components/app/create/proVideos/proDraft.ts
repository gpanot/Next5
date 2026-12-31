import { isProDuration, isProRatio, maxProPhotos, type ProDuration, type ProRatio } from '../../../../lib/proVideo';
import type { ProBatchDto, ProBatchesResponse, ProSetsDto, SavedProSets } from '../../../../types/business/proVideos';

/** The suggested photo sets for one length, and which one she picked. */
export type ProChoice = ProSetsDto & { picked: number };

/** What she chose for one home's next Pro Video. Kept in this browser, so leaving the page loses nothing.
 * `at`: when its sets were suggested, null before the first ones. */
export type ProDraft = { aspect: ProRatio; duration: ProDuration; choices: Record<ProDuration, ProChoice>; at: string | null };

const EMPTY_CHOICE: ProChoice = { batches: [], picked: 0, checked: true };
export const EMPTY_DRAFT: ProDraft = { aspect: '9:16', duration: 10, choices: { 10: EMPTY_CHOICE, 20: EMPTY_CHOICE }, at: null };

/** New sets, with the first one of each length picked. */
export const choicesFrom = ({ sets }: ProBatchesResponse): ProDraft['choices'] => ({ 10: { ...sets[10], picked: 0 }, 20: { ...sets[20], picked: 0 } });

/** The draft with the sets kept on the server, when they are newer than hers: suggested in chat, or on another device. Null when hers stay. */
export const adoptSaved = (draft: ProDraft, saved: SavedProSets | null): ProDraft | null => {
  if (!saved || (draft.at && draft.at >= saved.at)) return null;
  if (saved.fromVideo && Object.values(draft.choices).some((c) => c.batches.length > 0)) return null;
  return { aspect: saved.aspect, duration: saved.duration ?? draft.duration, choices: choicesFrom(saved), at: saved.at };
};

const readBatch = (value: unknown): ProBatchDto[] => {
  const { title, reason, photoIds } = (value ?? {}) as Partial<Record<keyof ProBatchDto, unknown>>;
  if (typeof title !== 'string' || !Array.isArray(photoIds)) return [];
  return [{ title, reason: typeof reason === 'string' ? reason : '', photoIds: photoIds.filter((id): id is string => typeof id === 'string') }];
};

const readChoice = (value: unknown): ProChoice => {
  const raw = (value ?? {}) as Partial<Record<keyof ProChoice, unknown>>;
  const batches = Array.isArray(raw.batches) ? raw.batches.flatMap(readBatch) : [];
  return { batches, picked: typeof raw.picked === 'number' && batches[raw.picked] ? raw.picked : 0, checked: raw.checked !== false };
};

/** Drafts from 2026-12-28 hold sets for one length only, without saying which: the number of photos tells. */
const readOldChoices = (raw: unknown): ProDraft['choices'] => {
  const choice = readChoice(raw);
  const long = choice.batches.some((b) => b.photoIds.length > maxProPhotos(10));
  return { ...EMPTY_DRAFT.choices, [long ? 20 : 10]: choice };
};

/** Reads a stored draft. Anything odd falls back to the empty one instead of breaking the page. */
export const parseDraft = (stored: string | null): ProDraft => {
  if (!stored) return EMPTY_DRAFT;
  try {
    const raw = (JSON.parse(stored) ?? {}) as Partial<Record<keyof ProDraft, unknown>>;
    const choices = raw.choices as Partial<Record<ProDuration, unknown>> | undefined;
    return {
      aspect: isProRatio(raw.aspect) ? raw.aspect : EMPTY_DRAFT.aspect,
      duration: isProDuration(raw.duration) ? raw.duration : EMPTY_DRAFT.duration,
      choices: choices ? { 10: readChoice(choices[10]), 20: readChoice(choices[20]) } : readOldChoices(raw),
      at: typeof raw.at === 'string' ? raw.at : null,
    };
  } catch {
    return EMPTY_DRAFT;
  }
};

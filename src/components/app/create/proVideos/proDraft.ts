import { isProDuration, isProRatio, maxProPhotos, type ProDuration, type ProRatio } from '../../../../lib/proVideo';
import type { ProBatchDto, ProSetsDto } from '../../../../types/business/proVideos';

/** The suggested photo sets for one length, and which one she picked. */
export type ProChoice = ProSetsDto & { picked: number };

/** What she chose for one home's next Pro Video. Kept in this browser, so leaving the page loses nothing. */
export type ProDraft = { aspect: ProRatio; duration: ProDuration; choices: Record<ProDuration, ProChoice> };

const EMPTY_CHOICE: ProChoice = { batches: [], picked: 0, checked: true };
export const EMPTY_DRAFT: ProDraft = { aspect: '9:16', duration: 10, choices: { 10: EMPTY_CHOICE, 20: EMPTY_CHOICE } };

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
    };
  } catch {
    return EMPTY_DRAFT;
  }
};

import { isProDuration, isProRatio, type ProDuration, type ProRatio } from '../../../../lib/proVideo';
import type { ProBatchDto } from '../../../../types/business/proVideos';

/** What she chose for one home's next Pro Video. Kept in this browser, so leaving the page loses nothing. */
export type ProDraft = { aspect: ProRatio; duration: ProDuration; batches: ProBatchDto[]; picked: number; checked: boolean };

export const EMPTY_DRAFT: ProDraft = { aspect: '9:16', duration: 10, batches: [], picked: 0, checked: true };

const readBatch = (value: unknown): ProBatchDto[] => {
  const { title, reason, photoIds } = (value ?? {}) as Partial<Record<keyof ProBatchDto, unknown>>;
  if (typeof title !== 'string' || !Array.isArray(photoIds)) return [];
  return [{ title, reason: typeof reason === 'string' ? reason : '', photoIds: photoIds.filter((id): id is string => typeof id === 'string') }];
};

/** Reads a stored draft. Anything odd falls back to the empty one instead of breaking the page. */
export const parseDraft = (stored: string | null): ProDraft => {
  if (!stored) return EMPTY_DRAFT;
  try {
    const raw = (JSON.parse(stored) ?? {}) as Partial<Record<keyof ProDraft, unknown>>;
    const batches = Array.isArray(raw.batches) ? raw.batches.flatMap(readBatch) : [];
    return {
      aspect: isProRatio(raw.aspect) ? raw.aspect : EMPTY_DRAFT.aspect,
      duration: isProDuration(raw.duration) ? raw.duration : EMPTY_DRAFT.duration,
      batches,
      picked: typeof raw.picked === 'number' && batches[raw.picked] ? raw.picked : 0,
      checked: raw.checked !== false,
    };
  } catch {
    return EMPTY_DRAFT;
  }
};

import { PRO_MIN_PHOTOS } from '../../../lib/proVideo';
import type { ListingDto, RoomDto } from '../../../types/business/listings';

/** The server holds this many photos per home. */
export const BOX_MAX_PHOTOS = 60;
export const UNTITLED_HOME = 'Untitled home';

/** What a refresh must not lose. The photos themselves are already on the server. */
export type BoxDraft = {
  url: string;
  /** They checked "I represent this property" for the home in the box. Nothing is imported or uploaded before. */
  attested: boolean;
  /** The home behind the Zillow link. */
  linkId: string | null;
  /** The home that holds her own photos, until they move onto the Zillow one. */
  ownId: string | null;
  address: string;
  /** Every photo in the order shown: room ids, and upload keys while they are on their way. */
  order: string[];
  /** She moved a photo herself: her order wins over the AI's pick. */
  sorted: boolean;
};

export type BoxUpload = { key: string; file: File; preview: string; status: 'waiting' | 'sending' | 'failed'; error: string | null };

export type BoxTile = { id: string; url: string | null; label: string; status: 'ready' | BoxUpload['status']; error: string | null };

export const EMPTY_DRAFT: BoxDraft = { url: '', attested: false, linkId: null, ownId: null, address: '', order: [], sorted: false };

const text = (value: unknown): string => (typeof value === 'string' ? value : '');

/** Reads a stored draft. Anything odd falls back to the empty one. */
export const parseBoxDraft = (stored: string | null): BoxDraft => {
  if (!stored) return EMPTY_DRAFT;
  try {
    const raw = (JSON.parse(stored) ?? {}) as Partial<Record<keyof BoxDraft, unknown>>;
    const linkId = text(raw.linkId) || null;
    const ownId = text(raw.ownId) || null;
    return {
      // A draft from before the box was asked each time: its home was already confirmed.
      url: text(raw.url), attested: raw.attested === true || (raw.attested === undefined && (linkId ?? ownId) !== null), linkId, ownId, address: text(raw.address),
      order: Array.isArray(raw.order) ? raw.order.filter((id): id is string => typeof id === 'string') : [],
      sorted: raw.sorted === true,
    };
  } catch {
    return EMPTY_DRAFT;
  }
};

/** Rooms of both homes, hers first. */
export const roomsOf = (link: ListingDto | null, own: ListingDto | null): RoomDto[] => {
  const all = [...(own?.rooms ?? []), ...(link?.importStatus === 'ready' ? link.rooms : [])];
  return [...all.filter((r) => !r.fromZillow), ...all.filter((r) => r.fromZillow)];
};

/** The order to show: known photos keep their place, new ones of hers go after her last one, new Zillow ones at the end. */
export const arrange = (order: readonly string[], own: readonly string[], zillow: readonly string[]): string[] => {
  const live = new Set([...own, ...zillow]);
  const known = [...new Set(order)].filter((id) => live.has(id));
  const has = new Set(known);
  const mine = new Set(own);
  const at = known.findLastIndex((id) => mine.has(id)) + 1;
  return [...known.slice(0, at), ...own.filter((id) => !has.has(id)), ...known.slice(at), ...zillow.filter((id) => !has.has(id))];
};

/** Moves one photo to the place of another. */
export const moveTo = (ids: readonly string[], id: string, overId: string): string[] => {
  const [from, to] = [ids.indexOf(id), ids.indexOf(overId)];
  if (from < 0 || to < 0 || from === to) return [...ids];
  const next = ids.filter((other) => other !== id);
  next.splice(to, 0, id);
  return next;
};

/** Too many photos for the video, and she did not sort them: the AI picks. */
export const needsPick = (count: number, max: number, sorted: boolean): boolean => count > max && !sorted;

/**
 * The photos of the video. Hers always go in before Zillow's; `suggested` (the AI's pick, in tour order) fills the rest.
 * With more of hers than fit, the AI picks among hers.
 */
export const photosForVideo = (ids: readonly string[], own: readonly string[], suggested: readonly string[], max: number): string[] => {
  const mine = new Set(own);
  const hers = ids.filter((id) => mine.has(id));
  const known = suggested.filter((id) => ids.includes(id));
  const first = hers.length > max ? known.filter((id) => mine.has(id)) : hers;
  return [...new Set([...first, ...hers, ...known, ...ids])].slice(0, max);
};

/** "Add 1 more photo." Null when there are enough, or none yet. */
export const missingLine = (count: number): string | null => {
  const missing = PRO_MIN_PHOTOS - count;
  return count > 0 && missing > 0 ? `Add ${missing} more photo${missing === 1 ? '' : 's'}. A video needs at least ${PRO_MIN_PHOTOS}.` : null;
};

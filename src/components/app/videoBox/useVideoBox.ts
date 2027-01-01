'use client';

import { useEffect, useRef } from 'react';
import { isImportBusy, useListingImport } from '../../../hooks/useListingImport';
import { PRO_MIN_PHOTOS } from '../../../lib/proVideo';
import type { ListingDto } from '../../../types/business/listings';
import { prepareSets } from '../create/proVideos/useProDraft';
import { failLink, joinHomes, linkSettled, resumeLink, takeLandingLink } from './boxActions';
import { arrange, roomsOf, type BoxTile } from './boxModel';
import { photoIds, restoreBox, useBoxState, type BoxState } from './boxStore';

const tilesOf = (box: BoxState): BoxTile[] => {
  const ids = photoIds(box);
  const tiles = new Map<string, BoxTile>();
  roomsOf(box.link, box.own).forEach((r) => tiles.set(r.id, { id: r.id, url: r.url, label: r.label ?? 'Photo', status: 'ready', error: null }));
  box.uploads.forEach((u) => tiles.set(u.key, { id: u.key, url: u.preview, label: u.file.name, status: u.status, error: u.error }));
  return arrange(box.draft.order, ids.own, ids.zillow).flatMap((id) => tiles.get(id) ?? []);
};

/** Everything the box shows, and what is still in the way of a video. */
export const useVideoBox = (ws: string, listings: readonly ListingDto[], onChanged: () => void) => {
  const box = useBoxState(ws);
  useEffect(() => restoreBox(ws, listings), [ws, listings]);
  // After the restore, so a link from the homepage wins over an old draft.
  useEffect(() => takeLandingLink(ws), [ws]);
  useEffect(() => resumeLink(ws), [ws]);

  const loading = box.link && isImportBusy(box.link) && box.link.importStatus === 'fetching' ? box.link : null;
  useListingImport(loading, (result) => (result.error !== null ? failLink(ws, result.error) : linkSettled(ws, result.listing)));

  // The list beside the box follows what happens in it. The first value is only where it stood on arrival.
  const changed = useRef(onChanged);
  const seen = useRef(box.changes);
  useEffect(() => { changed.current = onChanged; });
  useEffect(() => {
    if (seen.current === box.changes) return;
    seen.current = box.changes;
    changed.current();
  }, [box.changes]);

  /** Her photos are not on the Zillow home yet. */
  const apart = box.link?.importStatus === 'ready' && box.own !== null;
  const tiles = tilesOf(box);
  const ready = tiles.filter((t) => t.status === 'ready').length;
  const sending = tiles.filter((t) => t.status === 'sending' || t.status === 'waiting').length;
  // A refresh can land between the upload and the move: pick it up again. A failed move waits for her "Try again".
  const joinNow = apart && sending === 0 && !box.merging && box.photoError === null;
  useEffect(() => { if (joinNow) void joinHomes(ws); }, [joinNow, ws]);

  // The home is complete: the AI picks its photos now, while she answers the questions or chooses a format.
  const complete = box.link?.importStatus === 'ready' && !apart && sending === 0 && !box.merging ? box.link : null;
  useEffect(() => { if (complete) void prepareSets(complete); }, [complete]);

  // Photos still on their way are lost when the page closes.
  useEffect(() => {
    if (sending === 0) return;
    const ask = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener('beforeunload', ask);
    return () => window.removeEventListener('beforeunload', ask);
  }, [sending]);

  const linkBusy = box.linking || loading !== null;
  return {
    ...box, tiles, ready, sending, linkBusy, apart,
    hasOwn: photoIds(box).own.length > 0,
    canMake: ready >= PRO_MIN_PHOTOS && sending === 0 && !linkBusy && !box.merging && !apart,
  };
};

export type VideoBoxView = ReturnType<typeof useVideoBox>;

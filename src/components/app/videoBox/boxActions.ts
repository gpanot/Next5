'use client';

// What the box asks the server: get a home from its link, upload and remove photos, join both, start the video.

import { ApiError, apiFetch } from '../../../lib/apiClient';
import { compressImage } from '../../../lib/imageCompress';
import { parseZillowUrl } from '../../../lib/listingPhotos';
import { landingLinkStore } from '../../../lib/localStore';
import { maxProPhotos, type ProDuration, type ProRatio } from '../../../lib/proVideo';
import type { ListingDto } from '../../../types/business/listings';
import type { SavedProSetsResponse, StartProVideoBody, SuggestedProSets } from '../../../types/business/proVideos';
import { setsPrepared } from '../create/proVideos/useProDraft';
import { BOX_MAX_PHOTOS, UNTITLED_HOME, arrange, moveTo, needsPick, photosForVideo, type BoxUpload } from './boxModel';
import { clearBox, listChanged, patchDraft, photoIds, readBox, writeBox } from './boxStore';

const AT_ONCE = 3;
const HOMES = '/api/app/listings';
const messageOf = (err: unknown, fallback: string): string => (err instanceof ApiError ? err.message : fallback);

// ---------- The link ----------

export const failLink = (ws: string, message: string): void => {
  const { link, draft } = readBox(ws);
  writeBox(ws, { link: null, linking: false, linkError: message, draft: { ...draft, linkId: null } });
  // The link stays in the box, so the failed home would only be noise in her list. Trying again brings it back.
  if (link && link.importStatus !== 'ready') void apiFetch(`${HOMES}/${link.id}`, { method: 'DELETE' }).catch(() => undefined).then(() => listChanged(ws));
};

export const linkSettled = (ws: string, listing: ListingDto): void => {
  // She took the link out, or pasted another one, while Zillow was still answering.
  if (readBox(ws).draft.linkId !== listing.id) return;
  writeBox(ws, { link: listing, linking: false });
  if (listing.importStatus === 'failed') return failLink(ws, listing.importError ?? 'We can’t read this link.');
  listChanged(ws);
  if (listing.importStatus === 'ready') void joinHomes(ws);
};

/** Gets the home from Zillow, unless they unchecked "I represent this property". */
export const importLink = async (ws: string, url: string): Promise<void> => {
  if (!readBox(ws).draft.represents || !parseZillowUrl(url) || readBox(ws).linking) return;
  writeBox(ws, { linking: true, linkError: null });
  try {
    const { listing } = await apiFetch<{ listing: ListingDto }>(`${HOMES}/import`, { method: 'POST', json: { url, attest: true } });
    if (readBox(ws).draft.url !== url) return writeBox(ws, { linking: false });
    patchDraft(ws, { linkId: listing.id });
    linkSettled(ws, listing);
  } catch (err) {
    failLink(ws, messageOf(err, 'We could not reach Zillow. Try again.'));
  }
};

/** The link she typed on the homepage before signing up: puts it in the box and gets the home. Used once. */
export const takeLandingLink = (ws: string): void => {
  const url = landingLinkStore.get()?.trim();
  if (!url) return;
  landingLinkStore.set(null);
  // A home left in the box from another day must not mix with this one.
  clearBox(ws);
  patchDraft(ws, { url });
  if (parseZillowUrl(url)) void importLink(ws, url);
  else writeBox(ws, { linkError: 'Open the home on Zillow, then copy that link.' });
};

/**
 * A refresh, or a second tab (the sign-in email opens one), while the link was being sent keeps the link but loses
 * its home. Asking again returns the same home.
 */
export const resumeLink = (ws: string): void => {
  const { draft, link, linkError } = readBox(ws);
  if (draft.url && !draft.linkId && !link && !linkError) void importLink(ws, draft.url);
};

/** Takes the link out of the box. Photos she already moved onto that home go with it. */
export const removeLink = (ws: string): void => {
  writeBox(ws, { link: null, linking: false, linkError: null, draft: { ...readBox(ws).draft, url: '', linkId: null, sorted: false } });
};

// ---------- Her photos ----------

const setUpload = (ws: string, key: string, patch: Partial<BoxUpload>): void =>
  writeBox(ws, { uploads: readBox(ws).uploads.map((u) => (u.key === key ? { ...u, ...patch } : u)) });

const dropUpload = (ws: string, key: string): void => {
  const { uploads } = readBox(ws);
  uploads.filter((u) => u.key === key).forEach((u) => URL.revokeObjectURL(u.preview));
  writeBox(ws, { uploads: uploads.filter((u) => u.key !== key) });
};

const creating = new Map<string, Promise<string>>();

/** The home that holds her photos, made on the first upload. */
const ownHome = (ws: string): Promise<string> => {
  const { ownId, address } = readBox(ws).draft;
  if (ownId) return Promise.resolve(ownId);
  const running = creating.get(ws);
  if (running) return running;
  const json = { label: address.trim() || UNTITLED_HOME, attest: true, visibleAiTag: false };
  const made = apiFetch<{ createdId: string }>(HOMES, { method: 'POST', json }).then(({ createdId }) => {
    patchDraft(ws, { ownId: createdId });
    return createdId;
  });
  creating.set(ws, made);
  const done = () => creating.delete(ws);
  made.then(done, done);
  return made;
};

const saved = (ws: string, key: string, listing: ListingDto, roomId: string): void => {
  const { own, draft, uploads } = readBox(ws);
  if (draft.ownId !== listing.id) return;
  // She took it out while it was on its way.
  if (!uploads.some((u) => u.key === key)) return void apiFetch(`${HOMES}/${listing.id}/rooms/${roomId}`, { method: 'DELETE' }).catch(() => undefined);
  const room = listing.rooms.find((r) => r.id === roomId);
  // Answers can land out of order, so only this photo is taken from each one.
  const rooms = [...(own?.rooms ?? []), ...(room ? [room] : [])];
  writeBox(ws, { own: { ...listing, rooms }, draft: { ...draft, order: draft.order.map((id) => (id === key ? roomId : id)) } });
  dropUpload(ws, key);
};

const send = async (ws: string, { key, file }: BoxUpload): Promise<void> => {
  setUpload(ws, key, { status: 'sending', error: null });
  try {
    const [homeId, photo] = await Promise.all([ownHome(ws), compressImage(file)]);
    const form = new FormData();
    form.append('files', photo);
    form.append('labels', file.name.replace(/\.[^.]+$/, '').slice(0, 120));
    const { listing, added } = await apiFetch<{ listing: ListingDto; added: string[] }>(`${HOMES}/${homeId}/rooms?tags=later`, { method: 'POST', body: form });
    saved(ws, key, listing, added[0]!);
  } catch (err) {
    // The home was removed from her properties meanwhile: a retry makes a new one.
    if (err instanceof ApiError && err.code === 'listing_not_found') writeBox(ws, { own: null, draft: { ...readBox(ws).draft, ownId: null } });
    setUpload(ws, key, { status: 'failed', error: messageOf(err, 'This photo did not arrive.') });
  }
};

/** Sends waiting photos, a few at a time. When none is left, joins them to the Zillow home. */
const pump = (ws: string): void => {
  const { uploads, own, merging } = readBox(ws);
  if (merging) return;
  const free = AT_ONCE - uploads.filter((u) => u.status === 'sending').length;
  uploads.filter((u) => u.status === 'waiting').slice(0, free).forEach((u) => void send(ws, u).then(() => pump(ws)));
  if (!own || readBox(ws).uploads.some((u) => u.status !== 'failed')) return;
  if (readBox(ws).link?.importStatus === 'ready') return void joinHomes(ws);
  listChanged(ws);
  void apiFetch(`${HOMES}/${own.id}/rooms/tags`, { method: 'POST' }).catch(() => undefined);
};

export const addPhotos = (ws: string, files: readonly File[]): void => {
  const box = readBox(ws);
  const ids = photoIds(box);
  // Zillow photos make room for hers, so only hers count.
  const space = Math.max(0, BOX_MAX_PHOTOS - ids.own.length);
  const images = files.filter((f) => f.type.startsWith('image/') || /\.(heic|heif)$/i.test(f.name));
  const added = images.slice(0, space).map((file): BoxUpload => ({ key: `up-${crypto.randomUUID()}`, file, preview: URL.createObjectURL(file), status: 'waiting', error: null }));
  const photoError = images.length > space ? `A home holds up to ${BOX_MAX_PHOTOS} photos. The first ${space} were added.` : images.length < files.length ? 'Only photos can be added here. Other files were left out.' : null;
  const uploads = [...box.uploads, ...added];
  writeBox(ws, { uploads, photoError, draft: { ...box.draft, order: arrange(box.draft.order, [...ids.own, ...added.map((u) => u.key)], ids.zillow) } });
  pump(ws);
};

export const retryPhoto = (ws: string, key: string): void => {
  setUpload(ws, key, { status: 'waiting', error: null });
  pump(ws);
};

export const removePhoto = async (ws: string, id: string): Promise<void> => {
  if (readBox(ws).uploads.some((u) => u.key === id)) {
    dropUpload(ws, id);
    return pump(ws);
  }
  const { link, own } = readBox(ws);
  const home = [link, own].find((l) => l?.rooms.some((r) => r.id === id));
  if (!home) return;
  const without = (l: ListingDto | null) => l && { ...l, rooms: l.rooms.filter((r) => r.id !== id) };
  writeBox(ws, { link: without(link), own: without(own), photoError: null });
  try {
    await apiFetch(`${HOMES}/${home.id}/rooms/${id}`, { method: 'DELETE' });
    listChanged(ws);
  } catch (err) {
    const now = readBox(ws);
    const back = (l: ListingDto | null) => (l?.id === home.id ? { ...l, rooms: home.rooms.filter((r) => r.id === id || l.rooms.some((x) => x.id === r.id)) } : l);
    writeBox(ws, { link: back(now.link), own: back(now.own), photoError: messageOf(err, 'Could not remove that photo.') });
  }
};

export const movePhoto = (ws: string, id: string, overId: string): void => {
  const box = readBox(ws);
  const ids = photoIds(box);
  patchDraft(ws, { order: moveTo(arrange(box.draft.order, ids.own, ids.zillow), id, overId), sorted: true });
};

// ---------- Both together ----------

/** Link and photos: moves her photos onto the Zillow home once both are there. */
export const joinHomes = async (ws: string): Promise<void> => {
  const { link, own, uploads, merging } = readBox(ws);
  if (merging || link?.importStatus !== 'ready' || !own || uploads.some((u) => u.status === 'sending' || u.status === 'waiting')) return;
  writeBox(ws, { merging: true, photoError: null });
  try {
    const { listing } = await apiFetch<{ listing: ListingDto }>(`${HOMES}/${link.id}/merge`, { method: 'POST', json: { fromId: own.id } });
    // Photos she added meanwhile wait for a new home of their own.
    writeBox(ws, { merging: false, link: readBox(ws).draft.linkId === listing.id ? listing : null, own: null, draft: { ...readBox(ws).draft, ownId: null } });
    listChanged(ws);
  } catch (err) {
    writeBox(ws, { merging: false, photoError: messageOf(err, 'Could not put your photos with this home. Try again.') });
    if (!readBox(ws).uploads.some((u) => u.status === 'waiting')) return;
  }
  pump(ws);
};

// ---------- The video ----------

const saveAddress = async (ws: string): Promise<void> => {
  const { own, link, draft } = readBox(ws);
  const label = draft.address.trim();
  if (link || !own || !label || label === own.label) return;
  await apiFetch(`${HOMES}/${own.id}`, { method: 'PATCH', json: { label } });
};

export type VideoChoice = { duration: ProDuration; aspect: ProRatio; prompt: string };

/** The photos the AI suggested as soon as the home came in. Null when there are none to use, so it has to look now. */
const preparedPick = async (homeId: string, { duration, aspect }: VideoChoice): Promise<string[] | null> => {
  await setsPrepared(homeId);
  const reply = await apiFetch<SavedProSetsResponse>(`${HOMES}/${homeId}/pro-videos/suggest`).catch(() => null);
  const saved = reply?.saved;
  // Photos picked for a tall frame work in a wide one too, not the other way round.
  if (!saved || saved.fromVideo || (saved.aspect !== aspect && saved.aspect !== '9:16')) return null;
  const { checked, batches } = saved.sets[duration];
  return checked ? batches[0]?.photoIds ?? null : null;
};

const pickNow = async (homeId: string, { duration, aspect }: VideoChoice): Promise<string[]> => {
  const { sets } = await apiFetch<SuggestedProSets>(`${HOMES}/${homeId}/pro-videos/suggest`, { method: 'POST', json: { aspect, seen: [] } });
  return sets[duration].batches[0]?.photoIds ?? [];
};

/** Picks the photos (the AI helps when there are too many), then starts the video. Answers the home's id. */
export const startVideo = async (ws: string, choice: VideoChoice): Promise<string> => {
  const { duration, aspect, prompt } = choice;
  const box = readBox(ws);
  const home = box.link ?? box.own;
  if (!home) throw new ApiError(400, 'no_home', 'Add a link or photos first.');
  await saveAddress(ws);
  const ids = photoIds({ ...box, uploads: [] });
  const order = arrange(box.draft.order, ids.own, ids.zillow);
  const max = maxProPhotos(duration);
  let chosen = order.slice(0, max);
  if (needsPick(order.length, max, box.draft.sorted)) {
    // The early suggestion may not have seen photos she added herself.
    const early = ids.own.length === 0 ? await preparedPick(home.id, choice) : null;
    chosen = photosForVideo(order, ids.own, early ?? await pickNow(home.id, choice), max);
  }
  const json: StartProVideoBody = { photoIds: chosen, duration, aspect, prompt };
  await apiFetch(`${HOMES}/${home.id}/pro-videos`, { method: 'POST', json });
  return home.id;
};

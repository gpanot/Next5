// The photo step of the card: pick or drop photos, see them arrive, then go on.

import type { CardPhotos } from '../lib/videoCard';
import { uploadPhotos, type Failed, type Photo, type SendByTool } from './photoUpload';
import { showPhotos, type PhotoScreen } from './photoView';

export type PhotoStepActions = {
  sendByTool: SendByTool;
  /** Opens the step again: a fresh upload pass, and how many photos the home has now. */
  reopen: () => Promise<CardPhotos | null>;
  openLink: (url: string) => void;
  onDone: () => void;
};

const isPhoto = (file: File) => file.type.startsWith('image/') || /\.(jpe?g|png|webp|hei[cf])$/i.test(file.name);

/** Files dropped anywhere on the card. Null when no photo is wanted, so the page never opens a dropped file. */
let onFiles: ((files: File[]) => void) | null = null;
export const closePhotoStep = () => { onFiles = null; };

const hover = (on: boolean) => document.getElementById('card')?.classList.toggle('over', on && onFiles !== null);
document.addEventListener('dragover', (e) => { e.preventDefault(); hover(true); });
document.addEventListener('dragleave', (e) => { if (!e.relatedTarget) hover(false); });
document.addEventListener('drop', (e) => {
  e.preventDefault();
  hover(false);
  onFiles?.([...(e.dataTransfer?.files ?? [])]);
});

export const runPhotoStep = (first: CardPhotos, actions: PhotoStepActions): void => {
  let step = first;
  let position = 0;
  let failed: Failed[] = [];
  let progress: { done: number; total: number } | null = null;
  let note = '';
  /** They went to Next5 to add photos there, so we cannot count them until they come back. */
  let wentToNext5 = false;
  let screen: PhotoScreen | null = null;

  const draw = () => screen?.update({
    saved: step.have, min: step.min, progress, failed: failed.length, note: note || (failed[0]?.message ?? ''),
    canContinue: !progress && (step.have >= step.min || wentToNext5),
  });

  const send = async (photos: Photo[]) => {
    failed = [];
    progress = { done: 0, total: photos.length };
    draw();
    await uploadPhotos(step, photos, actions.sendByTool, (problem) => {
      progress!.done += 1;
      if (problem) failed.push(problem);
      draw();
    });
    // The server counts, so a photo sent twice counts once.
    step = (await actions.reopen()) ?? { ...step, have: step.have + photos.length - failed.length };
    progress = null;
    draw();
  };

  const add = (files: File[]) => {
    if (progress || files.length === 0) return;
    const photos = files.filter(isPhoto);
    const taken = photos.slice(0, Math.max(0, step.max - step.have));
    note = photos.length === 0 ? 'Only photos can be added here.' : taken.length < photos.length ? `A home can hold up to ${step.max} photos.` : '';
    // Earlier failures stay in the list, so new photos do not make them disappear.
    const again = failed.map((f) => f.photo);
    if (taken.length === 0) return draw();
    void send([...again, ...taken.map((file) => ({ file, position: position++ }))].slice(0, step.max - step.have));
  };

  const goOn = async () => {
    if (progress) return;
    const now = await actions.reopen();
    if (now) step = now;
    if (step.have >= step.min) {
      closePhotoStep();
      return actions.onDone();
    }
    note = `Add at least ${step.min} photos.`;
    draw();
  };

  screen = showPhotos(step.home, {
    onFiles: add,
    onContinue: () => void goOn(),
    onRetry: () => { note = ''; void send(failed.map((f) => f.photo)); },
    onNext5: () => { wentToNext5 = true; actions.openLink(step.home_url); draw(); },
  });
  onFiles = add;
  draw();
};

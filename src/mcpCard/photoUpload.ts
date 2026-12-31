// Sends the user's photos from the card to Next5: shrinks each one, then uploads it.
// Direct upload first. When the chat app blocks it, photos go through a tool call of the chat app instead.

import type { CardPhotos } from '../lib/videoCard';

const LONGEST_SIDE = 2048;
const MAX_BYTES = 3_000_000;
const AT_ONCE = 4;
const UPLOAD_TIMEOUT_MS = 60_000;

/** A message written for the user. */
export class PhotoError extends Error {}
/** Answers null when the photo was saved, or what went wrong. */
export type SendByTool = (args: { upload_token: string; photo: string; position: number }) => Promise<string | null>;

/** Set once the chat app blocked a direct upload, so the next photos do not try again. */
let blocked = false;

const toJpeg = (canvas: HTMLCanvasElement, quality: number) =>
  new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', quality));

const shrink = async (file: File): Promise<Blob> => {
  const image = await createImageBitmap(file, { imageOrientation: 'from-image' }).catch(() => null);
  if (!image) throw new PhotoError('This photo type can’t be read here. Use JPG or PNG.');
  const scale = Math.min(1, LONGEST_SIDE / Math.max(image.width, image.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(image.width * scale);
  canvas.height = Math.round(image.height * scale);
  canvas.getContext('2d')?.drawImage(image, 0, 0, canvas.width, canvas.height);
  image.close();
  for (const quality of [0.9, 0.75, 0.5]) {
    const jpeg = await toJpeg(canvas, quality);
    if (jpeg && jpeg.size <= MAX_BYTES) return jpeg;
  }
  throw new PhotoError('This photo is too large.');
};

const toBase64 = (blob: Blob) => new Promise<string>((resolve, reject) => {
  const reader = new FileReader();
  reader.onload = () => resolve(String(reader.result).split(',')[1] ?? '');
  reader.onerror = () => reject(new PhotoError('This photo can’t be read.'));
  reader.readAsDataURL(blob);
});

/** False when the request never got through. Throws when Next5 refused the photo. */
const sendDirect = async (step: CardPhotos, jpeg: Blob, position: number): Promise<boolean> => {
  if (blocked || !step.upload_url) return false;
  let res: Response;
  try {
    res = await fetch(`${step.upload_url}?n=${position}`, {
      method: 'POST', body: jpeg, signal: AbortSignal.timeout(UPLOAD_TIMEOUT_MS),
      headers: { Authorization: `Bearer ${step.upload_token}`, 'Content-Type': 'image/jpeg' },
    });
  } catch (err) {
    // A slow network is not a block: only a request refused at once is.
    if (!(err instanceof DOMException && err.name === 'TimeoutError')) blocked = true;
    return false;
  }
  if (res.ok) return true;
  const { message } = (await res.json().catch(() => ({}))) as { message?: string };
  throw new PhotoError(message ?? 'Next5 could not save this photo.');
};

const sendOne = async (step: CardPhotos, file: File, position: number, byTool: SendByTool): Promise<void> => {
  const jpeg = await shrink(file);
  if (await sendDirect(step, jpeg, position)) return;
  const problem = await byTool({ upload_token: step.upload_token, photo: await toBase64(jpeg), position });
  if (problem) throw new PhotoError(problem);
};

export type Photo = { file: File; position: number };
export type Failed = { photo: Photo; message: string };

/** Uploads a few at a time. `onEach` runs after every photo. The same photo sent again is saved once. */
export const uploadPhotos = async (step: CardPhotos, photos: readonly Photo[], byTool: SendByTool, onEach: (failed: Failed | null) => void): Promise<void> => {
  let next = 0;
  const worker = async () => {
    for (let photo = photos[next++]; photo; photo = photos[next++]) {
      try {
        await sendOne(step, photo.file, photo.position, byTool);
        onEach(null);
      } catch (err) {
        onEach({ photo, message: err instanceof PhotoError ? err.message : 'This photo did not arrive.' });
      }
    }
  };
  await Promise.all(Array.from({ length: AT_ONCE }, worker));
};

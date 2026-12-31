// What the photo step looks like. Drawn once, then updated in place, so the focus stays where it is.

import { button, el, show, small, title } from './view';

export type PhotoState = {
  saved: number;
  min: number;
  progress: { done: number; total: number } | null;
  failed: number;
  note: string;
  canContinue: boolean;
};
export type PhotoScreen = { update: (state: PhotoState) => void };
type Handlers = { onFiles: (files: File[]) => void; onContinue: () => void; onRetry: () => void; onNext5: () => void };

const photos = (n: number) => `${n} photo${n === 1 ? '' : 's'}`;

const statusText = ({ saved, progress, failed }: PhotoState): string => {
  if (progress) return `Adding photos: ${progress.done} of ${progress.total}`;
  const added = saved > 0 ? `${photos(saved)} added` : '';
  return [added, failed > 0 ? `${photos(failed)} did not arrive` : ''].filter(Boolean).join(', ');
};

const picker = (onFiles: Handlers['onFiles']) => {
  const input = el('input');
  Object.assign(input, { type: 'file', accept: 'image/*', multiple: true, hidden: true });
  input.addEventListener('change', () => {
    onFiles([...(input.files ?? [])]);
    input.value = '';
  });
  return input;
};

export const showPhotos = (home: string, on: Handlers): PhotoScreen => {
  const input = picker(on.onFiles);
  const pick = button('main', () => input.click(), 'Choose photos');
  const bar = el('progress', 'bar');
  bar.setAttribute('aria-label', 'Photos added');
  const status = el('p', 'status');
  const note = el('p', 'small');
  const next = button('main', on.onContinue, 'Continue');
  const retry = button('second', on.onRetry, 'Try again');
  const next5 = button('second', on.onNext5, 'Add photos in Next5');
  show(
    small(home), title('Add photos of this home'),
    el('p', 'text', 'Next5 saves them all and picks the best ones for the video.'),
    el('div', 'zone', el('p', 'small drop', 'Drop photos here, or'), pick, input),
    bar, status, note, el('div', 'actions', next, retry, next5),
  );
  return {
    update: (state) => {
      const busy = state.progress !== null;
      bar.hidden = !busy;
      if (state.progress) Object.assign(bar, { max: state.progress.total, value: state.progress.done });
      status.textContent = statusText(state);
      // Read once at the end, not after every photo.
      status.setAttribute('aria-live', busy ? 'off' : 'polite');
      note.textContent = state.note;
      note.hidden = !state.note;
      pick.disabled = busy;
      pick.textContent = state.saved > 0 ? 'Add more photos' : 'Choose photos';
      pick.className = state.saved > 0 ? 'second' : 'main';
      next.hidden = !busy && !state.canContinue;
      next.disabled = !state.canContinue;
      retry.hidden = busy || state.failed === 0;
      next5.hidden = busy || state.failed === 0;
    },
  };
};

'use client';

import { ImagePlus, Plus } from 'lucide-react';
import { useRef } from 'react';
import { TextInput } from '../../ui/TextInput';
import { missingLine } from './boxModel';
import { PhotoStrip } from './PhotoStrip';
import type { VideoBoxView } from './useVideoBox';

type Props = {
  box: VideoBoxView;
  disabled: boolean;
  onAdd: (files: File[]) => void;
  onRemove: (id: string) => void;
  onRetry: (id: string) => void;
  onMove: (id: string, overId: string) => void;
  onAddress: (address: string) => void;
  onJoin: () => void;
};

const countLine = ({ tiles, ready, sending, merging }: VideoBoxView): string => {
  if (sending > 0) return `Uploading: ${ready} of ${tiles.length} ready`;
  if (merging) return 'Putting your photos first…';
  return `${ready} photo${ready === 1 ? '' : 's'}`;
};

/** The photo half of the box: the add button, always there, then every photo in one row. */
export const PhotosRow = ({ box, disabled, onAdd, onRemove, onRetry, onMove, onAddress, onJoin }: Props) => {
  const input = useRef<HTMLInputElement>(null);
  const { tiles } = box;
  const empty = tiles.length === 0;
  const missing = box.sending === 0 && !box.linkBusy ? missingLine(box.ready) : null;
  const failed = tiles.find((t) => t.status === 'failed');

  return (
    <div className="flex flex-col gap-2 p-2 sm:p-3">
      <input
        ref={input}
        type="file"
        accept="image/*,.heic,.heif"
        multiple
        hidden
        aria-label="Photos of the home"
        onChange={(e) => {
          onAdd([...(e.target.files ?? [])]);
          e.target.value = '';
        }}
      />
      {!empty && <PhotoStrip tiles={tiles} onRemove={onRemove} onRetry={onRetry} onMove={onMove} />}
      <div className="flex flex-wrap items-center justify-between gap-x-3">
        <button
          type="button"
          disabled={disabled}
          onClick={() => input.current?.click()}
          className={`flex min-h-11 items-center gap-3 rounded-xl px-3 text-left text-[15px] font-medium text-app-ink transition-colors duration-200 hover:bg-app-sunken focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-app-accent disabled:cursor-not-allowed disabled:opacity-50 ${empty ? 'w-full' : ''}`}
        >
          {empty ? <ImagePlus aria-hidden className="h-5 w-5 shrink-0 text-app-accent" /> : <Plus aria-hidden className="h-4 w-4 shrink-0 text-app-accent" />}
          {empty ? (box.link || box.linkBusy ? 'Add your own photos' : 'Add photos') : 'Add more'}
          {empty && <span className="hidden text-[13px] font-normal text-app-muted sm:inline">Drop them here, or browse</span>}
        </button>
        {!empty && <p role="status" className="px-3 text-[13px] text-app-muted">
          {countLine(box)}
          {box.ready > 1 && box.sending === 0 && !box.merging && <><span className="pointer-coarse:hidden">. Drag to reorder.</span><span className="hidden pointer-coarse:inline">. Hold one to move it.</span></>}
        </p>}
      </div>
      {missing && <p className="px-3 text-[13px] text-app-ink">{missing}</p>}
      {failed && <p role="alert" className="px-3 text-[13px] text-app-danger">{failed.error} Your other photos are safe.</p>}
      {box.photoError && (
        <p role="alert" className="px-3 text-[13px] text-app-danger">
          {box.photoError}
          {box.apart && !box.merging && <> <button type="button" onClick={onJoin} className="min-h-11 font-medium underline">Try again</button></>}
        </p>
      )}
      {box.hasOwn && !box.link && !box.linkBusy && (
        <label className="flex flex-col gap-1 px-3 pb-2">
          <span className="text-[13px] text-app-muted">Address (optional)</span>
          <TextInput value={box.draft.address} maxLength={120} autoComplete="off" placeholder="2720 Ashford Dr" onChange={(e) => onAddress(e.target.value)} />
        </label>
      )}
    </div>
  );
};

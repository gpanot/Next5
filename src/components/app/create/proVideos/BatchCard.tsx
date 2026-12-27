'use client';

import { Plus, X } from 'lucide-react';
import type { RoomDto } from '../../../../types/business/listings';
import type { ProBatchDto } from '../../../../types/business/proVideos';

type Props = {
  batch: ProBatchDto;
  rooms: RoomDto[];
  max: number;
  picked: boolean;
  /** Radio group name, unique per panel. */
  group: string;
  onPick: () => void;
  onRemove: (photoId: string) => void;
  onAdd: () => void;
};

const BatchPhoto = ({ room, index, onRemove }: { room: RoomDto; index: number; onRemove: () => void }) => (
  <li className="relative">
    <div className="relative aspect-[4/3] overflow-hidden rounded-lg bg-app-sunken">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {room.url && <img src={room.url} alt={room.label ?? `Photo ${index + 1}`} loading="lazy" className="h-full w-full object-cover" />}
      <span className="absolute bottom-1 left-1 rounded-md bg-black/60 px-1.5 text-[11px] font-medium tabular-nums text-white">{index + 1}</span>
    </div>
    <button
      type="button"
      onClick={onRemove}
      aria-label={`Remove ${room.label ?? `photo ${index + 1}`} from this set`}
      className="absolute -right-1.5 -top-1.5 flex h-7 w-7 items-center justify-center rounded-full bg-app-ink text-app-bg shadow-sm transition-transform duration-200 before:absolute before:-inset-2 before:content-[''] hover:scale-105"
    >
      <X aria-hidden className="h-4 w-4" />
    </button>
  </li>
);

/** One suggested set of photos: pick it, take photos out, or add others. The numbers show the order. */
export const BatchCard = ({ batch, rooms, max, picked, group, onPick, onRemove, onAdd }: Props) => {
  const photos = batch.photoIds.flatMap((id) => rooms.find((r) => r.id === id) ?? []);
  const over = photos.length - max;
  return (
    <div className={`flex flex-col gap-3 rounded-2xl border p-4 transition-colors duration-200 ${picked ? 'border-app-accent bg-app-accent-soft' : 'border-app-line bg-app-panel'}`}>
      <label className="flex cursor-pointer items-start gap-3">
        <input type="radio" name={group} checked={picked} onChange={onPick} className="mt-1 h-4 w-4 shrink-0 accent-app-accent" />
        <span className="min-w-0 flex-1">
          <span className="block text-[14px] font-semibold text-app-ink">{batch.title}</span>
          {batch.reason && <span className="block text-[12px] leading-snug text-app-muted">{batch.reason}</span>}
        </span>
        <span className={`shrink-0 text-[12px] tabular-nums ${over > 0 ? 'font-semibold text-app-danger' : 'text-app-muted'}`}>{photos.length} of {max}</span>
      </label>
      <ul className="grid grid-cols-3 gap-2 sm:grid-cols-5">
        {photos.map((room, i) => <BatchPhoto key={room.id} room={room} index={i} onRemove={() => onRemove(room.id)} />)}
        {over < 0 && (
          <li>
            <button
              type="button"
              onClick={onAdd}
              className="flex aspect-[4/3] w-full flex-col items-center justify-center gap-1 rounded-lg border border-dashed border-app-line text-[12px] font-medium text-app-muted transition-colors duration-200 hover:bg-app-sunken hover:text-app-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-app-accent"
            >
              <Plus aria-hidden className="h-4 w-4" />
              Add
            </button>
          </li>
        )}
      </ul>
      {over > 0 && <p className="text-[12px] text-app-danger">Remove {over} photo{over === 1 ? '' : 's'} to fit this length.</p>}
    </div>
  );
};

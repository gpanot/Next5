'use client';

import { Check, ChevronDown } from 'lucide-react';
import { useState } from 'react';
import { MAX_PICKED_ROOMS } from '../../../lib/listingPhotos';
import type { RoomDto } from '../../../types/business/listings';

type Props = { rooms: RoomDto[]; value: string[]; onChange: (photoIds: string[]) => void };

/** Two rows on a computer, four on a phone. The rest opens on demand. */
const FIRST = 12;

type TileProps = { room: RoomDto; index: number; on: boolean; full: boolean; onToggle: () => void };

const Tile = ({ room, index, on, full, onToggle }: TileProps) => (
  <li>
    <button
      type="button"
      aria-pressed={on}
      aria-label={`${room.label ?? 'Photo'} ${index + 1}`}
      disabled={full && !on}
      onClick={onToggle}
      className={`relative block aspect-[4/3] w-full overflow-hidden rounded-xl bg-app-sunken ring-app-accent ring-offset-2 ring-offset-app-panel transition-opacity duration-150 focus-visible:outline-none focus-visible:ring-2 disabled:opacity-40 ${on ? 'ring-2' : ''}`}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {room.url && <img src={room.url} alt="" loading="lazy" decoding="async" className="h-full w-full object-cover" />}
      <span className={`absolute right-1.5 top-1.5 flex h-6 w-6 items-center justify-center rounded-full border ${on ? 'border-app-accent bg-app-accent text-white' : 'border-white/80 bg-black/30 text-transparent'}`}>
        <Check aria-hidden className="h-4 w-4" />
      </span>
    </button>
  </li>
);

/** The home's photos, to pick the few she wants to be in. */
export const RoomPicker = ({ rooms, value, onChange }: Props) => {
  const [open, setOpen] = useState(false);
  const full = value.length >= MAX_PICKED_ROOMS;
  const shown = open ? rooms : rooms.slice(0, FIRST);
  const toggle = (id: string) => onChange(value.includes(id) ? value.filter((v) => v !== id) : full ? value : [...value, id]);

  if (rooms.length === 0) return <p className="text-[13px] text-app-muted">Add photos of this home above first.</p>;
  return (
    <div className="flex flex-col gap-3">
      <p className="text-[13px] tabular-nums text-app-muted" aria-live="polite">
        {value.length} of {MAX_PICKED_ROOMS} picked{full ? '. Tap one to remove it.' : ''}
      </p>
      <ul className="grid grid-cols-3 gap-3 sm:grid-cols-4 lg:grid-cols-6">
        {shown.map((room, i) => <Tile key={room.id} room={room} index={i} on={value.includes(room.id)} full={full} onToggle={() => toggle(room.id)} />)}
      </ul>
      {rooms.length > FIRST && (
        <button
          type="button"
          aria-expanded={open}
          onClick={() => setOpen((v) => !v)}
          className="flex min-h-11 items-center gap-1 self-start text-[13px] font-medium text-app-ink underline-offset-2 transition-colors duration-200 hover:underline"
        >
          {open ? 'Show fewer photos' : `Show all ${rooms.length} photos`}
          <ChevronDown aria-hidden className={`h-4 w-4 transition-transform duration-200 ${open ? 'rotate-180' : ''}`} />
        </button>
      )}
    </div>
  );
};

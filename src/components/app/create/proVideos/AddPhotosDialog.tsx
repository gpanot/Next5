'use client';

import { Check } from 'lucide-react';
import { useState } from 'react';
import type { RoomDto } from '../../../../types/business/listings';
import { AppButton } from '../../../ui/AppButton';
import { Dialog } from '../../../ui/Dialog';

type Props = {
  /** Photos of the home that are not in the set yet. */
  rooms: RoomDto[];
  /** How many more the set can hold. */
  space: number;
  onAdd: (photoIds: string[]) => void;
  onClose: () => void;
};

/** Every other photo of the home, to add to a set. Mounted only while open, so its picks start empty. */
export const AddPhotosDialog = ({ rooms, space, onAdd, onClose }: Props) => {
  const [picked, setPicked] = useState<string[]>([]);
  const toggle = (id: string) => setPicked((prev) => (prev.includes(id) ? prev.filter((p) => p !== id) : [...prev, id]));

  return (
    <Dialog open onClose={onClose} title="Add photos" description={`You can add ${space} more.`} className="max-w-2xl">
      <div className="flex flex-col gap-4">
        {rooms.length === 0 && <p className="py-8 text-center text-[14px] text-app-muted">Every photo of this home is already in the set.</p>}
        <ul className="-mx-1 grid max-h-[55dvh] grid-cols-3 gap-2 overflow-y-auto px-1 py-1 sm:grid-cols-4">
          {rooms.map((room, i) => {
            const on = picked.includes(room.id);
            return (
              <li key={room.id}>
                <button
                  type="button"
                  aria-pressed={on}
                  aria-label={room.label ?? `Photo ${i + 1}`}
                  disabled={!on && picked.length >= space}
                  onClick={() => toggle(room.id)}
                  className={`relative block aspect-[4/3] w-full overflow-hidden rounded-lg bg-app-sunken ring-app-accent transition-opacity duration-200 focus-visible:outline-none focus-visible:ring-2 disabled:opacity-40 ${on ? 'ring-2' : ''}`}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {room.url && <img src={room.url} alt="" loading="lazy" className="h-full w-full object-cover" />}
                  {on && <span className="absolute right-1 top-1 flex h-6 w-6 items-center justify-center rounded-full bg-app-accent text-white"><Check aria-hidden className="h-4 w-4" /></span>}
                </button>
              </li>
            );
          })}
        </ul>
        <AppButton fullWidth size="lg" disabled={picked.length === 0} onClick={() => onAdd(picked)}>
          {picked.length === 0 ? 'Pick photos' : `Add ${picked.length} photo${picked.length === 1 ? '' : 's'}`}
        </AppButton>
      </div>
    </Dialog>
  );
};

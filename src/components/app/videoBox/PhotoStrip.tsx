'use client';

import { DndContext, DragOverlay, MouseSensor, TouchSensor, closestCenter, useDraggable, useDroppable, useSensor, useSensors, type DragEndEvent } from '@dnd-kit/core';
import { ImageIcon, Loader2, RotateCw, X } from 'lucide-react';
import { useState, type KeyboardEvent } from 'react';
import type { BoxTile } from './boxModel';

const HOLD_MS = 250;
const SIZE = 'h-20 w-20 sm:h-24 sm:w-24';

/** The picture. A photo this browser can't show (some HEIC files) gets an icon; it still uploads. */
const Picture = ({ tile }: { tile: BoxTile }) => {
  const [broken, setBroken] = useState(false);
  if (!tile.url || broken) return <span className="flex h-full w-full items-center justify-center text-app-muted"><ImageIcon aria-hidden className="h-5 w-5" /></span>;
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={tile.url} alt="" loading="lazy" draggable={false} onError={() => setBroken(true)} className="h-full w-full object-cover" />;
};

const Sending = () => (
  <span className="absolute inset-0 flex items-center justify-center bg-black/35 text-white">
    <Loader2 aria-hidden className="h-5 w-5 animate-spin" />
    <span className="sr-only">Uploading</span>
  </span>
);

type TileProps = {
  tile: BoxTile;
  index: number;
  count: number;
  onRemove: () => void;
  onRetry: () => void;
  onStep: (step: -1 | 1) => void;
};

const Tile = ({ tile, index, count, onRemove, onRetry, onStep }: TileProps) => {
  const { setNodeRef: setHandle, listeners, isDragging } = useDraggable({ id: tile.id });
  const { setNodeRef: setSpot, isOver } = useDroppable({ id: tile.id });
  const failed = tile.status === 'failed';
  const target = isOver && !isDragging;

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    onStep(event.key === 'ArrowLeft' ? -1 : 1);
  };

  return (
    <li ref={setSpot} className="relative shrink-0">
      <div
        ref={setHandle}
        {...listeners}
        role="group"
        tabIndex={0}
        aria-label={`Photo ${index + 1} of ${count}${failed ? ', not uploaded' : ''}. Left and right arrows move it.`}
        onKeyDown={onKeyDown}
        className={`relative ${SIZE} cursor-grab select-none overflow-hidden rounded-xl bg-app-sunken transition-opacity duration-200 [-webkit-touch-callout:none] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-app-accent ${isDragging ? 'opacity-30' : ''} ${target ? 'ring-2 ring-app-accent' : failed ? 'ring-2 ring-app-danger' : ''}`}
      >
        <Picture tile={tile} />
        {(tile.status === 'sending' || tile.status === 'waiting') && <Sending />}
      </div>
      {failed && (
        <button type="button" onClick={onRetry} title={tile.error ?? undefined} className="absolute inset-0 flex flex-col items-center justify-center gap-1 rounded-xl bg-black/60 text-[12px] font-medium text-white transition-colors duration-200 hover:bg-black/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-app-accent">
          <RotateCw aria-hidden className="h-4 w-4" /> Retry
        </button>
      )}
      <button
        type="button"
        onClick={onRemove}
        aria-label={`Remove photo ${index + 1}`}
        className="absolute -right-1.5 -top-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-app-ink text-app-bg shadow-sm transition-transform duration-200 before:absolute before:-inset-2.5 before:content-[''] hover:scale-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-app-accent"
      >
        <X aria-hidden className="h-3.5 w-3.5" />
      </button>
    </li>
  );
};

type Props = {
  tiles: BoxTile[];
  onRemove: (id: string) => void;
  onRetry: (id: string) => void;
  onMove: (id: string, overId: string) => void;
};

/** Every photo in one row. A mouse drags at once; a finger holds first, so a swipe still scrolls the row. */
export const PhotoStrip = ({ tiles, onRemove, onRetry, onMove }: Props) => {
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: HOLD_MS, tolerance: 8 } }),
  );
  const [activeId, setActiveId] = useState<string | null>(null);
  const active = tiles.find((t) => t.id === activeId);

  const onDragEnd = ({ active: held, over }: DragEndEvent) => {
    setActiveId(null);
    if (over && over.id !== held.id) onMove(String(held.id), String(over.id));
  };

  return (
    <DndContext id="video-box-photos" sensors={sensors} collisionDetection={closestCenter} onDragStart={(e) => setActiveId(String(e.active.id))} onDragEnd={onDragEnd} onDragCancel={() => setActiveId(null)}>
      <ul aria-label="Photos" className="flex gap-3 overflow-x-auto pb-2 pr-2 pt-2">
        {tiles.map((tile, i) => (
          <Tile
            key={tile.id}
            tile={tile}
            index={i}
            count={tiles.length}
            onRemove={() => onRemove(tile.id)}
            onRetry={() => onRetry(tile.id)}
            onStep={(step) => { const next = tiles[i + step]; if (next) onMove(tile.id, next.id); }}
          />
        ))}
      </ul>
      <DragOverlay dropAnimation={null}>
        {active && <div className={`${SIZE} rotate-2 overflow-hidden rounded-xl bg-app-sunken shadow-lg ring-2 ring-app-accent`}><Picture tile={active} /></div>}
      </DragOverlay>
    </DndContext>
  );
};

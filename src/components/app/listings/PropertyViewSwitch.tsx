'use client';

import { LayoutGrid, LayoutList } from 'lucide-react';

export type PropertyView = 'list' | 'thumbnails';

const OPTIONS = [
  { view: 'list', label: 'List view', Icon: LayoutList },
  { view: 'thumbnails', label: 'Thumbnails view', Icon: LayoutGrid },
] as const;

type Props = { value: PropertyView; onChange: (view: PropertyView) => void; className?: string };

/** Desktop: the list beside an open property, or every property as a photo card. */
export const PropertyViewSwitch = ({ value, onChange, className = '' }: Props) => (
  <div role="group" aria-label="View" className={`flex h-11 shrink-0 items-center rounded-xl border border-app-line bg-app-sunken p-1 ${className}`}>
    {OPTIONS.map(({ view, label, Icon }) => (
      <button
        key={view}
        type="button"
        aria-pressed={value === view}
        aria-label={label}
        title={label}
        onClick={() => value !== view && onChange(view)}
        className={`flex h-full w-8 items-center justify-center rounded-lg transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-app-accent ${value === view ? 'bg-app-panel text-app-ink shadow-sm' : 'text-app-muted hover:text-app-ink'}`}
      >
        <Icon aria-hidden className="h-4 w-4" />
      </button>
    ))}
  </div>
);

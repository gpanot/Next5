'use client';

import { Search } from 'lucide-react';

type Props = { value: string; onChange: (query: string) => void; className?: string };

export const PropertySearch = ({ value, onChange, className = '' }: Props) => (
  <label className={`relative block shrink-0 ${className}`}>
    <Search aria-hidden className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-app-muted" />
    <input
      type="search"
      aria-label="Find a property"
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder="Find a property"
      className="h-11 w-full rounded-xl border border-app-line bg-app-panel pl-9 pr-3 text-[16px] text-app-ink placeholder:text-app-muted transition-colors duration-200 focus:border-app-accent focus:outline-none lg:text-[14px]"
    />
  </label>
);

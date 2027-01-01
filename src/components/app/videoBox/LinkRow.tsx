'use client';

import { ClipboardPaste, Home, Link2, X } from 'lucide-react';
import { useRef, useState } from 'react';
import { factsLine, listingName, parseZillowUrl } from '../../../lib/listingPhotos';
import type { ListingDto } from '../../../types/business/listings';
import { AppButton } from '../../ui/AppButton';

const RemoveButton = ({ onClick }: { onClick: () => void }) => (
  <button type="button" onClick={onClick} aria-label="Remove this link" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-app-muted transition-colors duration-200 hover:bg-app-sunken hover:text-app-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-app-accent">
    <X aria-hidden className="h-4 w-4" />
  </button>
);

/** The home Zillow answered with. */
const HomePreview = ({ link, onRemove }: { link: ListingDto; onRemove: () => void }) => {
  const cover = link.rooms.find((r) => r.fromZillow)?.url ?? link.rooms[0]?.url;
  const facts = link.facts ?? factsLine({ priceCents: link.priceUsd === null ? null : link.priceUsd * 100, beds: link.beds, baths: link.baths, sqft: link.sqft });
  return (
    <div className="flex items-center gap-3 p-2 sm:p-3">
      <span className="flex h-14 w-20 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-app-sunken text-app-muted">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {cover ? <img src={cover} alt="" className="h-full w-full object-cover" /> : <Home aria-hidden className="h-5 w-5" />}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[15px] font-semibold text-app-ink">{listingName(link.label)}</span>
        <span className="block truncate text-[13px] text-app-muted">{[link.statusLabel, facts].filter(Boolean).join(' · ')}</span>
      </span>
      <RemoveButton onClick={onRemove} />
    </div>
  );
};

const LoadingHome = ({ onRemove }: { onRemove: () => void }) => (
  <div className="flex items-center gap-3 p-2 sm:p-3" role="status">
    <span aria-hidden className="h-14 w-20 shrink-0 animate-pulse rounded-xl bg-app-sunken" />
    <span className="min-w-0 flex-1">
      <span className="block text-[15px] font-medium text-app-ink">Getting this home from Zillow…</span>
      <span className="block text-[13px] text-app-muted">About 20 seconds. You can add photos now.</span>
    </span>
    <RemoveButton onClick={onRemove} />
  </div>
);

type Props = {
  url: string;
  link: ListingDto | null;
  busy: boolean;
  error: string | null;
  /** "I represent this property" is not checked yet. */
  disabled: boolean;
  onUrl: (url: string) => void;
  onRetry: () => void;
  onRemove: () => void;
};

/** Inside the link box: the field, then the home it leads to. A good link starts by itself. */
export const LinkRow = ({ url, link, busy, error, disabled, onUrl, onRetry, onRemove }: Props) => {
  const input = useRef<HTMLInputElement>(null);
  const [touched, setTouched] = useState(false);
  if (busy) return <LoadingHome onRemove={onRemove} />;
  if (link) return <HomePreview link={link} onRemove={onRemove} />;

  const valid = parseZillowUrl(url) !== null;
  const hint = touched && url.trim() && !valid ? 'Open the home on Zillow, then copy that link.' : null;
  // A good link waits for the checkbox below: without this line it looks like nothing happens.
  const waiting = valid && disabled && !error;
  const paste = async () => {
    try {
      const text = (await navigator.clipboard.readText()).trim();
      setTouched(true);
      onUrl(text);
    } catch {
      input.current?.focus();
    }
  };

  return (
    <div className="flex flex-col gap-1 p-2 sm:p-3">
      <div className="flex items-center gap-2">
        <Link2 aria-hidden className="ml-3 h-5 w-5 shrink-0 text-app-accent" />
        <input
          ref={input}
          type="url"
          inputMode="url"
          autoComplete="off"
          aria-label="Zillow link"
          aria-invalid={Boolean(hint ?? error) || undefined}
          value={url}
          onChange={(e) => onUrl(e.target.value)}
          onBlur={() => setTouched(true)}
          placeholder="Paste your Zillow link…"
          className="h-11 min-w-0 flex-1 rounded-lg bg-transparent px-1 text-[16px] text-app-ink outline-none placeholder:text-app-muted focus-visible:ring-2 focus-visible:ring-app-accent"
        />
        {valid
          ? <AppButton variant="secondary" className="h-11 shrink-0" disabled={disabled} onClick={onRetry}>{error ? 'Try again' : 'Get this home'}</AppButton>
          : <AppButton variant="secondary" className="h-11 shrink-0" iconLeft={<ClipboardPaste className="h-4 w-4" />} onClick={() => void paste()}>Paste</AppButton>}
      </div>
      {waiting && <p role="status" className="px-3 text-[13px] text-app-ink">Check “I represent this property” below to get this home.</p>}
      {(hint ?? error) && <p role="alert" className="px-3 text-[13px] text-app-danger">{hint ?? `${error} You can also add photos below.`}</p>}
    </div>
  );
};

'use client';

import { ExternalLink, EllipsisVertical, Trash2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { ApiError, apiFetch } from '../../../lib/apiClient';
import { listingName } from '../../../lib/listingPhotos';
import type { ListingDto } from '../../../types/business/listings';
import { AppButton } from '../../ui/AppButton';
import { Dialog } from '../../ui/Dialog';
import { useWorkspace } from '../shell/WorkspaceProvider';
import { forgetHome } from '../videoBox/boxStore';

type Props = { listing: ListingDto; onRemoved: () => void };

const ITEM = 'flex min-h-11 w-full items-center gap-2.5 rounded-lg px-3 text-left text-[14px] transition-colors duration-200 hover:bg-app-sunken focus-visible:bg-app-sunken focus-visible:outline-none';

const RemoveDialog = ({ listing, onRemoved, onClose }: Props & { onClose: () => void }) => {
  const workspaceId = useWorkspace().me?.workspace?.id;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const remove = async () => {
    setBusy(true);
    setError(null);
    try {
      await apiFetch(`/api/app/listings/${listing.id}`, { method: 'DELETE' });
      if (workspaceId) forgetHome(workspaceId, listing.id);
      onClose();
      onRemoved();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not remove this property. Try again.');
      setBusy(false);
    }
  };
  return (
    <Dialog open onClose={busy ? () => undefined : onClose} title="Remove this property?" description={`${listingName(listing.label)} will leave your list.`}>
      <div className="flex flex-col gap-4">
        {error && <p role="alert" className="text-[13px] text-app-danger">{error}</p>}
        <div className="flex justify-end gap-2">
          <AppButton variant="secondary" className="h-11" disabled={busy} onClick={onClose}>Keep it</AppButton>
          <AppButton variant="danger" className="h-11" loading={busy} onClick={() => void remove()}>Remove</AppButton>
        </div>
      </div>
    </Dialog>
  );
};

/** The three dots on a property card. */
export const PropertyCardMenu = ({ listing, onRemoved }: Props) => {
  const [open, setOpen] = useState(false);
  const [removing, setRemoving] = useState(false);
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => !root.current?.contains(e.target as Node) && setOpen(false);
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('pointerdown', away);
    document.addEventListener('keydown', esc);
    return () => {
      document.removeEventListener('pointerdown', away);
      document.removeEventListener('keydown', esc);
    };
  }, [open]);

  return (
    <div ref={root} className="relative shrink-0">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label={`Options for ${listingName(listing.label)}`}
        aria-expanded={open}
        className="flex h-11 w-9 items-center justify-center rounded-lg text-app-muted transition-colors duration-200 hover:bg-app-sunken hover:text-app-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-app-accent"
      >
        <EllipsisVertical aria-hidden className="h-4 w-4" />
      </button>
      {open && (
        <div className="absolute bottom-full right-0 z-10 mb-1 w-44 rounded-xl border border-app-line bg-app-panel p-1 shadow-lg animate-fade-in">
          {listing.sourceUrl && (
            <a href={listing.sourceUrl} target="_blank" rel="noopener noreferrer" onClick={() => setOpen(false)} className={`${ITEM} text-app-ink`}>
              <ExternalLink aria-hidden className="h-4 w-4 text-app-muted" /> See on Zillow
            </a>
          )}
          <button type="button" onClick={() => { setOpen(false); setRemoving(true); }} className={`${ITEM} text-app-danger`}>
            <Trash2 aria-hidden className="h-4 w-4" /> Remove
          </button>
        </div>
      )}
      {removing && <RemoveDialog listing={listing} onRemoved={onRemoved} onClose={() => setRemoving(false)} />}
    </div>
  );
};

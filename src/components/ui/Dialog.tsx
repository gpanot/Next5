'use client';

import { useEffect, useRef } from 'react';
import { X } from 'lucide-react';
import { useFocusTrap } from '../../hooks/useFocusTrap';
import { useLockBodyScroll } from '../../hooks/useLockBodyScroll';

type DialogProps = {
  open: boolean;
  /** Leave out for a dialog that must be answered: no close button, Escape or click outside. */
  onClose?: () => void;
  title?: string;
  description?: string;
  /** Above the title, for example the progress of a wizard. */
  top?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
};

export const Dialog = ({
  open,
  onClose,
  title,
  description,
  top,
  className = '',
  children,
}: DialogProps) => {
  const panelRef = useRef<HTMLDivElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  useFocusTrap(panelRef, open);
  useLockBodyScroll(open);

  useEffect(() => {
    if (!open || !onClose) return;
    const onKeyDown = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  // Closing gives the focus back to what opened it.
  useEffect(() => {
    if (!open) return;
    const opener = document.activeElement;
    return () => { if (opener instanceof HTMLElement && opener.isConnected && document.activeElement === document.body) opener.focus({ preventScroll: true }); };
  }, [open]);

  // On open, and when the title changes (the next question), unless a field inside already took the focus.
  useEffect(() => {
    if (!open || panelRef.current?.contains(document.activeElement)) return;
    (titleRef.current ?? panelRef.current)?.focus({ preventScroll: true });
  }, [open, title]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      aria-describedby={description ? 'dialog-desc' : undefined}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 animate-fade-in"
    >
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-black/50"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Panel */}
      <div
        ref={panelRef}
        tabIndex={-1}
        className={[
          'relative z-10 w-full max-w-lg rounded-2xl bg-app-panel shadow-lg outline-none',
          'animate-sheet-in',
          className,
        ].join(' ')}
      >
        {top && <div className="px-6 pt-6">{top}</div>}
        <div className="flex items-start justify-between p-6 pb-0">
          <div>
            {title && <h2 ref={titleRef} tabIndex={-1} className="text-[18px] font-semibold text-app-ink outline-none">{title}</h2>}
            {description && <p id="dialog-desc" className="mt-1 text-[13px] text-app-muted">{description}</p>}
          </div>
          {onClose && <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="-mr-2 -mt-2 ml-4 flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-app-muted transition-colors hover:bg-app-sunken hover:text-app-ink focus-visible:ring-2 focus-visible:ring-app-accent focus-visible:outline-none"
          >
            <X className="h-4 w-4" />
          </button>}
        </div>
        <div className="p-6">{children}</div>
      </div>
    </div>
  );
};

'use client';

import { AppLink as Link } from './AppLink';
import { useEffect, useRef, useState } from 'react';
import { LOW_CREDITS } from '../../../config/plans';
import { formatShortDate } from '../../../lib/dates';
import { ProgressMeter } from '../../ui/ProgressMeter';
import { useWorkspace } from './WorkspaceProvider';

/** What is left to spend, as text, and whether the low-credit limit is reached. */
const useCreditsLeft = () => {
  const { me } = useWorkspace();
  if (!me) return null;
  const { balance, subscription } = me;
  const left = balance.total + balance.trial;
  const label = balance.trial > 0 && balance.total === 0 ? `${balance.trial} free` : `${left} credit${left === 1 ? '' : 's'}`;
  return { label, dotClass: subscription && left <= LOW_CREDITS ? 'bg-app-warning' : 'bg-app-success' };
};

/** The count beside Billing in the desktop sidebar. */
export const CreditsBadge = () => {
  const credits = useCreditsLeft();
  if (!credits) return null;
  return (
    <span className="ml-auto flex shrink-0 items-center gap-1.5 text-[12px] font-medium tabular-nums text-app-ink">
      <span className={`h-1.5 w-1.5 rounded-full ${credits.dotClass}`} aria-hidden />
      {credits.label}
    </span>
  );
};

/** Phones and tablets: the count in the top bar, where there is no sidebar. */
export const CreditsPill = () => {
  const { me } = useWorkspace();
  const credits = useCreditsLeft();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  if (!me || !credits) return null;
  const { balance, subscription } = me;
  const monthly = subscription?.monthlyCredits ?? 0;

  return (
    <div ref={ref} className="relative lg:hidden">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="flex h-9 items-center gap-2 rounded-full border border-app-line bg-app-panel px-3 text-[13px] font-medium tabular-nums text-app-ink transition-colors duration-200 hover:bg-app-sunken"
      >
        <span className={`h-2 w-2 rounded-full ${credits.dotClass}`} aria-hidden />
        {credits.label}
      </button>
      {open && (
        <div className="absolute right-0 top-11 z-40 w-72 rounded-2xl border border-app-line bg-app-panel p-4 shadow-lg animate-fade-in">
          {monthly > 0 && <ProgressMeter used={Math.max(0, monthly - balance.plan)} total={monthly} label="This month" />}
          <dl className="mt-3 space-y-1.5 text-[13px]">
            <div className="flex justify-between"><dt className="text-app-muted">Plan credits</dt><dd className="tabular-nums">{balance.plan}</dd></div>
            <div className="flex justify-between"><dt className="text-app-muted">Top-up credits</dt><dd className="tabular-nums">{balance.topup + balance.bonus}</dd></div>
            {balance.trial > 0 && <div className="flex justify-between"><dt className="text-app-muted">Free credits</dt><dd className="tabular-nums">{balance.trial}</dd></div>}
          </dl>
          {balance.nextExpiry && <p className="mt-3 text-[12px] text-app-muted">{balance.nextExpiry.credits} expire on {formatShortDate(balance.nextExpiry.at)}</p>}
          <Link href="/app/billing" onClick={() => setOpen(false)} className="mt-3 flex h-9 items-center justify-center rounded-xl bg-app-cta text-[13px] font-medium text-app-cta-ink hover:opacity-90">Top up</Link>
        </div>
      )}
    </div>
  );
};

'use client';

import { AlertTriangle } from 'lucide-react';
import { useState } from 'react';
import { ApiError, apiFetch } from '../../../lib/apiClient';
import { sessionTokenStore } from '../../../lib/localStore';
import { REAL_ESTATE_HOME } from '../../marketing/shared/sitePaths';
import { AppButton } from '../../ui/AppButton';

// ─── Confirmation dialog ──────────────────────────────────────────────────────

type ConfirmDialogProps = {
  title: string;
  body: string;
  confirmLabel: string;
  /** The user must type this exact string to enable the confirm button. */
  confirmPhrase: string;
  onCancel: () => void;
  onConfirm: () => void;
  busy: boolean;
};

const ConfirmDialog = ({ title, body, confirmLabel, confirmPhrase, onCancel, onConfirm, busy }: ConfirmDialogProps) => {
  const [typed, setTyped] = useState('');
  const ready = typed.trim().toLowerCase() === confirmPhrase.toLowerCase();

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="w-full max-w-md rounded-2xl border border-app-line bg-app-panel shadow-xl">
        {/* Header */}
        <div className="flex items-center gap-3 border-b border-app-line px-5 py-4">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-red-100">
            <AlertTriangle className="h-5 w-5 text-red-600" />
          </span>
          <p className="text-[15px] font-semibold text-app-ink">{title}</p>
        </div>

        {/* Body */}
        <div className="px-5 py-4 flex flex-col gap-4">
          <p className="text-[13px] text-app-muted leading-relaxed">{body}</p>
          <div className="flex flex-col gap-1.5">
            <label className="text-[12px] font-medium text-app-ink">
              Type <span className="font-mono text-red-600">{confirmPhrase}</span> to confirm
            </label>
            <input
              type="text"
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              autoFocus
              placeholder={confirmPhrase}
              className="h-10 rounded-xl border border-app-line bg-app-sunken px-3 text-[13px] text-app-ink placeholder:text-app-muted focus:outline-none focus:ring-2 focus:ring-app-accent"
            />
          </div>
        </div>

        {/* Footer */}
        <div className="flex justify-end gap-2 border-t border-app-line px-5 py-4">
          <AppButton variant="secondary" size="md" onClick={onCancel} disabled={busy}>
            Cancel
          </AppButton>
          <AppButton variant="danger" size="md" onClick={onConfirm} disabled={!ready} loading={busy}>
            {confirmLabel}
          </AppButton>
        </div>
      </div>
    </div>
  );
};

// ─── Danger zone ─────────────────────────────────────────────────────────

type Dialog = 'account' | null;

export const DangerZoneCard = () => {
  const [dialog, setDialog] = useState<Dialog>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const close = () => { setDialog(null); setError(null); };

  const handleDeleteAccount = async () => {
    setBusy(true);
    setError(null);
    try {
      await apiFetch('/api/app/me', { method: 'DELETE' });
      // Clear the session token and redirect to home.
      sessionTokenStore.set(null);
      window.location.href = REAL_ESTATE_HOME;
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Something went wrong. Please try again.');
      setBusy(false);
    }
  };

  return (
    <>
      <section aria-label="Danger zone" className="flex flex-col gap-1 px-5">
        <div className="flex items-center justify-between gap-3">
          <p className="text-[12px] text-app-muted">
            <span className="font-medium text-app-ink">Danger zone</span> · Deletes your account and all your data for good.
          </p>
          <button
            type="button"
            onClick={() => { setError(null); setDialog('account'); }}
            className="min-h-11 shrink-0 rounded-lg px-2 text-[12px] font-medium text-app-danger transition-colors duration-200 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-app-danger"
          >
            Delete account
          </button>
        </div>
        {error && <p className="text-[12px] text-app-danger">{error}</p>}
      </section>

      {/* Confirmation dialogs */}
      {dialog === 'account' && (
        <ConfirmDialog
          title="Delete your account?"
          body="This will permanently delete all your data AND your Next5 account. You will be logged out immediately and will not be able to recover your account or data. This action cannot be undone."
          confirmLabel="Yes, delete my account"
          confirmPhrase="delete my account"
          onCancel={close}
          onConfirm={handleDeleteAccount}
          busy={busy}
        />
      )}
    </>
  );
};

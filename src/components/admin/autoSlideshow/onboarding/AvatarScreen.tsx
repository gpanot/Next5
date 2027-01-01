'use client';

import { Plus } from 'lucide-react';
import { useState } from 'react';
import { AVATAR_CHOICES, type BrandCastMemberDto } from '../../../../types/admin/brandCast';
import { CreateAvatarDialog } from '../brand/CreateAvatarDialog';
import type { NewFaceRequest } from '../brand/NewFaceDialog';
import { AvatarCandidates, AvatarLoading } from './AvatarCandidates';
import { Screen } from './OnboardingChrome';

type Props = {
  /** The candidates made so far (at most AVATAR_CHOICES); null while the list loads. */
  members: BrandCastMemberDto[] | null;
  chosenId: string | null;
  /** An action is running (its member id, or 'build' for a new candidate). */
  busy: string | null;
  saving: boolean;
  error: string | null;
  onChoose: (id: string) => void;
  onCreate: (request: NewFaceRequest) => void;
  onRetry: (id: string) => void;
  onConfirm: () => void;
  /** The person "Surprise me" would make, for the dialog's "Use your own prompt". */
  onDraft: () => Promise<string | null>;
};

/**
 * The second onboarding gate: the owner validates the brand avatar read from their website before any slideshow is
 * made. They keep the first one or make up to AVATAR_CHOICES candidates with the same "Create avatar" dialog as the
 * Brand page, then pick one. The pick starts the avatar's first slideshow (src/server/brandCast/gate.ts).
 */
export function AvatarScreen({ members, chosenId, busy, saving, error, onChoose, onCreate, onRetry, onConfirm, onDraft }: Props) {
  const [creating, setCreating] = useState(0);
  const [shownId, setShownId] = useState<string | null>(null);
  const made = members ?? [];
  const shown = made.find((m) => m.id === shownId) ?? made.find((m) => m.id === chosenId) ?? made[0];
  const left = AVATAR_CHOICES - made.length;
  const making = made.some((m) => m.status === 'pending');
  // Nothing made yet: still a way on if the first photo never comes.
  const createLabel = left === 0 ? 'That’s all 3' : shown ? `Make another (${left} left)` : 'Describe your own avatar';
  const canCreate = left > 0 && !making && busy === null && !saving;
  // The button takes the photo on show, never another one.
  const ready = chosenId !== null && shown?.id === chosenId && !saving && busy === null;
  return (
    <Screen
      kicker="Your brand avatar"
      title="Meet the face of your posts"
      subtitle="This person shows up in your photos. Keep them, or make another and pick the one you like."
      cta={{ label: saving ? 'Starting your slideshow…' : 'Use this avatar', onClick: onConfirm, disabled: !ready }}
      ctaNote="You can change the face later on your Brand page."
    >
      {shown ? (
        <AvatarCandidates
          members={made}
          shown={shown}
          busy={busy}
          onShow={(m) => {
            setShownId(m.id);
            if (m.status === 'ready' && m.imageUrl) onChoose(m.id);
          }}
          onRetry={onRetry}
        />
      ) : (
        <AvatarLoading />
      )}
      <button
        type="button"
        onClick={() => setCreating((n) => n + 1)}
        disabled={!canCreate}
        className="mt-4 inline-flex min-h-11 w-full items-center justify-center gap-1.5 rounded-full border border-app-line px-4 text-sm font-semibold text-app-ink transition hover:bg-app-sunken active:scale-95 disabled:opacity-40"
      >
        <Plus aria-hidden className="h-4 w-4" /> {createLabel}
      </button>
      {error && (
        <p role="alert" className="mt-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700 dark:border-red-900 dark:bg-red-950 dark:text-red-300">
          {error}
        </p>
      )}
      {creating > 0 && (
        <CreateAvatarDialog
          key={creating}
          open
          busy={busy === 'build'}
          error={null}
          onClose={() => setCreating(0)}
          onSubmit={(request) => {
            setCreating(0);
            onCreate(request);
          }}
          onDraft={onDraft}
        />
      )}
    </Screen>
  );
}

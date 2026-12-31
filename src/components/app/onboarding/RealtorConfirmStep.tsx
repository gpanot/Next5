'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import type { ConsentType } from '../../../config/consents';
import { apiFetch } from '../../../lib/apiClient';
import { studioHref } from '../../../lib/studioPaths';
import { AppButton } from '../../ui/AppButton';
import { ConsentChecks } from './ConsentChecks';
import { LandingHome } from './LandingHome';
import { StepCard } from './StepCard';
import { stepError, type StepProps } from './types';

const NEEDED: readonly ConsentType[] = ['terms', 'ai_labeling'];

/**
 * Realtors: the only screen after the account. Two consents, then straight to the video box.
 * The questions we used to ask here come while the video is being made (WaitQuestions).
 */
export const RealtorConfirmStep = ({ product, me, advance }: StepProps) => {
  const router = useRouter();
  const given = NEEDED.every((type) => me.user.consents.includes(type));
  const [terms, setTerms] = useState(false);
  const [labels, setLabels] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    setBusy(true);
    setError(null);
    try {
      if (!given) await apiFetch('/api/app/consents', { method: 'POST', json: { types: NEEDED } });
      await advance(9, { completed: true, data: { industry: 'realtor', audienceType: 'b2c' } });
      router.push(studioHref(product));
    } catch (err) {
      setError(stepError(err, 'Could not save. Try again.'));
      setBusy(false);
    }
  };

  return (
    <StepCard
      title="Your video is next"
      sub={given ? 'Everything is set.' : 'Check two boxes and you’re in.'}
      footer={<AppButton size="lg" disabled={!given && !(terms && labels)} loading={busy} onClick={() => void submit()}>{given ? 'Continue' : 'Agree and continue'}</AppButton>}
    >
      {me.workspace && <LandingHome ws={me.workspace.id} />}
      {!given && <ConsentChecks labels={labels} terms={terms} onLabels={setLabels} onTerms={setTerms} />}
      {error && <p role="alert" className="text-[14px] text-app-danger">{error}</p>}
    </StepCard>
  );
};

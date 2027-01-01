'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { SIGN_UP_CONSENTS } from '../../../../config/consents';
import { track } from '../../../../lib/analytics';
import { storeToken } from '../../../../lib/apiClient';
import { AgreementNotice } from '../../../app/onboarding/AgreementNotice';
import { AppButton } from '../../../ui/AppButton';
import { Field } from '../../../ui/Field';
import { TextInput } from '../../../ui/TextInput';
import { getConnectInfo, postConnect, type ApiAnswer, type ConnectInfo } from './connectApi';
import { ConnectCode } from './ConnectCode';
import { ConnectError, ConnectFrame, ConnectScopes, ConnectSkeleton } from './ConnectFrame';

type Answer = { status: 'connected'; token: string; redirectTo: string } | { status: 'code_sent'; challenge: string };

const FIELD_ERRORS = ['invalid_email', 'temporary_email'];

/** Signed out: one email box. A new email is connected at once; an existing account gets a code to type here. */
export const ConnectEntry = () => {
  const [info, setInfo] = useState<ApiAnswer<ConnectInfo> | null>(null);
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<{ field: boolean; message: string } | null>(null);
  const [challenge, setChallenge] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    void getConnectInfo(null).then((res) => !cancelled && setInfo(res));
    return () => {
      cancelled = true;
    };
  }, []);

  /** Null when it worked. */
  const send = async (): Promise<{ field: boolean; message: string } | null> => {
    const res = await postConnect<Answer>('/api/oauth/connect', { email, consents: SIGN_UP_CONSENTS });
    if (!res.ok) return { field: FIELD_ERRORS.includes(res.code), message: res.message };
    if (res.data.status === 'code_sent') {
      setChallenge(res.data.challenge);
      return null;
    }
    track('onboarding_step_completed', { product: 'brand', step: 9, completed: true });
    // Kept for their next visit. Not through the store: that would show the signed-in screen before the page leaves.
    storeToken(res.data.token);
    window.location.assign(res.data.redirectTo);
    return null;
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const failed = await send();
    setError(failed);
    if (failed) setBusy(false);
  };
  const changeEmail = () => {
    setChallenge(null);
    setBusy(false);
  };

  if (!info) return <ConnectSkeleton />;
  if (!info.ok) return <ConnectError message={info.message} />;
  if (challenge) {
    return (
      <ConnectFrame>
        <ConnectCode email={email.trim().toLowerCase()} challenge={challenge} onResend={async () => (await send())?.message ?? null} onChangeEmail={changeEmail} />
      </ConnectFrame>
    );
  }
  const { clientName, redirectHost } = info.data;
  return (
    <ConnectFrame>
      <form onSubmit={submit} className="flex flex-col gap-5">
        <div>
          <h1 className="text-[22px] font-semibold text-app-ink">Connect {clientName} to Next5</h1>
          <p className="mt-1 text-[14px] text-app-muted">New here? Your email is all we need. You’ll go back to {redirectHost}.</p>
        </div>
        <Field label="Email" htmlFor="connect-email" error={error?.field ? error.message : undefined}>
          <TextInput id="connect-email" type="email" autoComplete="email" required maxLength={160} value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" />
        </Field>
        {error && !error.field && <p role="alert" className="text-[14px] text-app-danger">{error.message}</p>}
        <AgreementNotice action="clicking Connect" />
        <AppButton type="submit" size="lg" fullWidth loading={busy}>Connect</AppButton>
        <div className="flex flex-col gap-3 border-t border-app-line pt-5">
          <h2 className="text-[13px] font-medium text-app-ink">What {clientName} can do</h2>
          <ConnectScopes />
        </div>
      </form>
    </ConnectFrame>
  );
};

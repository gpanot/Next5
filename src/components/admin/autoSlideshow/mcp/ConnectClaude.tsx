'use client';

import { useEffect, useState } from 'react';
import { SIGN_UP_CONSENTS } from '../../../../config/consents';
import { track } from '../../../../lib/analytics';
import { sessionTokenStore } from '../../../../lib/localStore';
import { AgreementNotice } from '../../../app/onboarding/AgreementNotice';
import { AppButton } from '../../../ui/AppButton';
import { getConnectInfo, postConnect, type ApiAnswer, type ConnectInfo } from './connectApi';
import { ConnectError, ConnectFrame, ConnectScopes, ConnectSkeleton } from './ConnectFrame';
import { WorkspacePicker } from './WorkspacePicker';

/** An expired session is forgotten, which brings back the email box instead of a dead end. */
const signedOut = (res: ApiAnswer<unknown>): boolean => {
  if (res.ok || res.status !== 401) return false;
  sessionTokenStore.set(null);
  return true;
};

/** Signed in: what the chat app can do, which workspace when there are several, Allow or Cancel. A user with no workspace
 *  yet accepts the terms with Allow, which creates their Real Estate workspace. */
export const ConnectClaude = ({ token }: { token: string }) => {
  const [info, setInfo] = useState<ApiAnswer<ConnectInfo> | null>(null);
  const [workspaceId, setWorkspaceId] = useState<string | null>(null);
  const [sending, setSending] = useState<'allow' | 'deny' | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    void getConnectInfo(token).then((res) => {
      if (cancelled || signedOut(res)) return;
      setInfo(res);
      if (res.ok) setWorkspaceId(res.data.workspaces?.[0]?.id ?? null);
    });
    return () => {
      cancelled = true;
    };
  }, [token]);

  if (!info) return <ConnectSkeleton />;
  if (!info.ok) return <ConnectError message={info.message} />;
  const { clientName, redirectHost, email, workspaces = [] } = info.data;
  const isNew = workspaces.length === 0;

  const answer = async (approve: boolean) => {
    setSending(approve ? 'allow' : 'deny');
    setError(null);
    const res = await postConnect<{ redirectTo: string }>('/api/oauth/authorize', { workspaceId, approve, ...(isNew && approve ? { consents: SIGN_UP_CONSENTS } : {}) }, token);
    if (signedOut(res)) return;
    if (!res.ok) {
      setSending(null);
      return setError(res.message);
    }
    if (isNew && approve) track('onboarding_step_completed', { product: 'brand', step: 9, completed: true });
    window.location.assign(res.data.redirectTo);
  };

  return (
    <ConnectFrame>
      <div className="flex flex-col gap-5">
        <div>
          <h1 className="text-[22px] font-semibold text-app-ink">Connect {clientName} to Next5</h1>
          <p className="mt-1 text-[14px] text-app-muted">
            Signed in as <span className="font-medium text-app-ink">{email}</span>. You’ll go back to {redirectHost}.{' '}
            <button type="button" className="font-medium text-app-accent underline transition-colors duration-200 hover:text-app-ink" onClick={() => sessionTokenStore.set(null)}>Not you?</button>
          </p>
        </div>
        {workspaces.length > 1 && <WorkspacePicker workspaces={workspaces} value={workspaceId} onChange={setWorkspaceId} />}
        <ConnectScopes />
        {isNew && <AgreementNotice action="clicking Allow" />}
        {error && <p role="alert" className="text-[13px] text-app-danger">{error}</p>}
        <div className="flex flex-col gap-2">
          <AppButton size="lg" fullWidth disabled={sending !== null} loading={sending === 'allow'} onClick={() => void answer(true)}>Allow</AppButton>
          <AppButton size="lg" variant="ghost" fullWidth disabled={sending !== null} loading={sending === 'deny'} onClick={() => void answer(false)}>Cancel</AppButton>
        </div>
      </div>
    </ConnectFrame>
  );
};

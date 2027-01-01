'use client';

import { useState, type FormEvent } from 'react';
import { focusOnMount } from '../../../../lib/focusOnMount';
import { sessionTokenStore } from '../../../../lib/localStore';
import { InboxActions } from '../../../app/shell/InboxActions';
import { AppButton } from '../../../ui/AppButton';
import { Field } from '../../../ui/Field';
import { TextInput } from '../../../ui/TextInput';
import { postConnect } from './connectApi';

const DIGITS = 6;

type Props = { email: string; challenge: string; /** Sends a new code. Answers what went wrong, or null. */ onResend: () => Promise<string | null>; onChangeEmail: () => void };

/** Existing account: the 6 digits we emailed, checked as soon as the last one is typed. The session then opens the next step. */
export const ConnectCode = ({ email, challenge, onResend, onChangeEmail }: Props) => {
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const check = async (digits: string) => {
    setBusy(true);
    setError(null);
    const res = await postConnect<{ token: string }>('/api/oauth/connect/code', { challenge, code: digits });
    if (res.ok) return sessionTokenStore.set(res.data.token);
    setBusy(false);
    setError(res.message);
    // A full box would ignore the next try. Kept when we never got an answer: Continue sends it again.
    if (res.status > 0) setCode('');
  };
  const type = (value: string) => {
    const digits = value.replace(/\D/g, '').slice(0, DIGITS);
    setCode(digits);
    if (digits.length === DIGITS && digits !== code && !busy) void check(digits);
  };
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (code.length === DIGITS && !busy) void check(code);
  };
  const resend = async () => {
    const failed = await onResend();
    if (!failed) {
      setCode('');
      setError(null);
    }
    return failed;
  };

  return (
    <form onSubmit={submit} className="flex flex-col gap-5">
      <div>
        <h1 className="text-[22px] font-semibold text-app-ink">Type your code</h1>
        <p className="mt-1 text-[14px] text-app-muted">You already have a Next5 account. We emailed a 6-digit code to <span className="font-medium text-app-ink">{email}</span>.</p>
      </div>
      <Field label="6-digit code" htmlFor="connect-code" error={error ?? undefined}>
        <TextInput ref={focusOnMount} id="connect-code" inputMode="numeric" autoComplete="one-time-code" required value={code} onChange={(e) => type(e.target.value)} className="text-center font-semibold tracking-[0.4em] tabular-nums" />
      </Field>
      <AppButton type="submit" size="lg" fullWidth loading={busy} disabled={code.length < DIGITS}>Continue</AppButton>
      <InboxActions sends="code" onResend={resend} onChangeEmail={onChangeEmail} />
    </form>
  );
};

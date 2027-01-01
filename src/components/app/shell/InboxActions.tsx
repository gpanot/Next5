'use client';

import { useEffect, useState } from 'react';
import { AppButton } from '../../ui/AppButton';

/** Long enough for the first email to arrive, so nobody asks for three. */
const WAIT_SECONDS = 30;

type Props = {
  /** What the email holds. */
  sends?: 'link' | 'code';
  /** Sends it again. Answers what went wrong, or null when it is sent. */
  onResend: () => Promise<string | null>;
  onChangeEmail: () => void;
};

/** Under "Check your inbox": send the link again (after a short wait), or go back and fix the email. */
export const InboxActions = ({ sends = 'link', onResend, onChangeEmail }: Props) => {
  const [left, setLeft] = useState(WAIT_SECONDS);
  const [sending, setSending] = useState(false);
  const [result, setResult] = useState<{ error: boolean; text: string } | null>(null);

  useEffect(() => {
    if (left === 0) return;
    const timer = setTimeout(() => setLeft(left - 1), 1000);
    return () => clearTimeout(timer);
  }, [left]);

  const resend = async () => {
    setSending(true);
    setResult(null);
    const error = await onResend();
    setSending(false);
    setResult(error ? { error: true, text: error } : { error: false, text: 'Sent again. Check your spam folder too.' });
    if (!error) setLeft(WAIT_SECONDS);
  };

  return (
    <div className="flex w-full flex-col gap-1">
      <AppButton variant="secondary" size="lg" fullWidth loading={sending} disabled={left > 0} onClick={() => void resend()}>
        {left > 0 ? <span className="tabular-nums">Send again in {left}s</span> : `Send the ${sends} again`}
      </AppButton>
      <button type="button" onClick={onChangeEmail} className="min-h-11 rounded-xl text-[14px] font-medium text-app-accent transition-colors duration-200 hover:text-app-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-app-accent">
        Use a different email
      </button>
      {result && <p role={result.error ? 'alert' : 'status'} className={`text-center text-[13px] ${result.error ? 'text-app-danger' : 'text-app-muted'}`}>{result.text}</p>}
    </div>
  );
};

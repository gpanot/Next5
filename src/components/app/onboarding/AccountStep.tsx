'use client';

import { MailCheck } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { SIGN_UP_CONSENTS, hasSignUpConsents, type ConsentType } from '../../../config/consents';
import { track } from '../../../lib/analytics';
import { ApiError, apiFetch } from '../../../lib/apiClient';
import { WORK_EMAIL_HINT } from '../../../lib/emailDomain';
import { onboardingDraftStore, sessionTokenStore } from '../../../lib/localStore';
import type { ProductLineDto } from '../../../types/business/me';
import { AppButton } from '../../ui/AppButton';
import { Field } from '../../ui/Field';
import { SkeletonText } from '../../ui/Skeleton';
import { TextInput } from '../../ui/TextInput';
import { InboxActions } from '../shell/InboxActions';
import { StepCard } from './StepCard';

type AccountResponse = { status: 'session'; token: string } | { status: 'check_email' };
type Draft = { product: ProductLineDto; firstName: string; /** The agreement was shown before the email link was sent. */ agreed?: boolean };

export type SignedInUser = { email: string; displayName: string | null };

type AccountStepProps = {
  product: ProductLineDto;
  /** Set when the visitor already has a session (e.g. back from a magic link) but no workspace for this product. */
  signedIn: SignedInUser | null;
  /** The magic link in the URL was expired or already used. */
  linkFailed: boolean;
  /** Signed in with another studio already: create this one from that profile, no form. */
  hasOtherStudio: boolean;
  /** Consents this account already gave. */
  consents: readonly string[];
  onSession: () => void;
};

const readDraft = (raw: string | null | undefined, product: ProductLineDto): Draft | null => {
  try {
    const draft = raw ? (JSON.parse(raw) as Draft) : null;
    return draft?.product === product && draft.firstName ? draft : null;
  } catch {
    return null;
  }
};

/** Derives a display name from an email address (e.g. "john.doe@example.com" → "John"). */
const deriveFirstName = (email: string): string => {
  const local = (email.split('@')[0] ?? '').split(/[._\-+]/)[0] ?? '';
  return ((local.charAt(0).toUpperCase() + local.slice(1)).slice(0, 60)) || 'User';
};

const consentsOf = (agreed: boolean | undefined): readonly ConsentType[] => (agreed ? SIGN_UP_CONSENTS : []);

/** Creates this product's studio for someone signed in. With another studio already, it reuses that profile. */
const createStudio = (product: ProductLineDto, firstName: string | null, agreed: boolean | undefined) =>
  apiFetch('/api/app/onboarding/workspace', {
    method: 'POST',
    json: { product, consents: consentsOf(agreed), ...(firstName ? { firstName } : { fromExisting: true }) },
  });

/** Brand is set up as soon as the account exists: nothing else to fill in. */
const trackDone = (product: ProductLineDto): void => {
  if (product === 'brand') track('onboarding_step_completed', { product, step: 9, completed: true });
};

/** Problems with the email itself: shown under the field, not above the button. */
const FIELD_ERRORS = ['invalid_email', 'business_email_only'];

const messageOf = (err: unknown): string => (err instanceof ApiError ? err.message : 'Something went wrong. Try again.');

const LegalLink = ({ to, children }: { to: string; children: string }) => (
  <Link href={`/legal/${to}`} target="_blank" className="underline transition-colors duration-200 hover:text-app-ink">{children}</Link>
);

/** What the "Continue" button agrees to (SIGN_UP_CONSENTS). No boxes to check. */
const AgreementNotice = () => (
  <p className="text-[12px] leading-relaxed text-app-muted">
    By continuing, you agree to our <LegalLink to="terms">Terms</LegalLink>, <LegalLink to="privacy">Privacy Policy</LegalLink> and <LegalLink to="ai-and-face-data">AI & face data</LegalLink> notice. Your videos are made with AI and carry an AI label.
  </p>
);

export const AccountStep = ({ product, signedIn, linkFailed, hasOtherStudio, consents, onSession }: AccountStepProps) => {
  const draft = readDraft(onboardingDraftStore.useValue(), product);
  const [form, setForm] = useState({ email: '' });
  const [error, setError] = useState<{ field?: string; message: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [checkEmail, setCheckEmail] = useState(false);
  const [autoFailed, setAutoFailed] = useState(false);
  const isBrand = product === 'brand';
  const needsConsent = isBrand && !hasSignUpConsents(consents);
  // Continuing is agreeing: the button sits right under the notice.
  const agreed = needsConsent;
  const autoStarted = useRef(false);
  const set = (key: keyof typeof form) => (value: string) => setForm((f) => ({ ...f, [key]: value }));

  // Back from the email link with the details already typed, or adding a second studio: finish setup without asking again.
  const canFinish = !needsConsent || Boolean(draft?.agreed);
  const autoCreate = Boolean(signedIn && (draft || hasOtherStudio)) && canFinish && !autoFailed;
  useEffect(() => {
    if (!autoCreate || autoStarted.current) return;
    autoStarted.current = true;
    createStudio(product, draft?.firstName ?? null, draft?.agreed)
      .then(() => {
        trackDone(product);
        onSession();
      })
      .catch(() => setAutoFailed(true));
  }, [autoCreate, draft, product, onSession]);

  /** Opens the account, or emails a link when the address already has one. */
  const openAccount = async (firstName: string): Promise<void> => {
    const res = await apiFetch<AccountResponse>('/api/app/onboarding/account', { method: 'POST', json: { product, firstName, email: form.email, consents: consentsOf(agreed) } });
    if (res.status !== 'session') return setCheckEmail(true);
    trackDone(product);
    sessionTokenStore.set(res.token);
    onSession();
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const firstName = signedIn?.displayName ?? deriveFirstName(signedIn?.email ?? form.email);
      if (signedIn) {
        await createStudio(product, hasOtherStudio ? null : firstName, agreed);
        trackDone(product);
        onSession();
        return;
      }
      const newDraft: Draft = { product, firstName, agreed };
      onboardingDraftStore.set(JSON.stringify(newDraft satisfies Draft));
      await openAccount(firstName);
    } catch (err) {
      setError({ field: err instanceof ApiError ? err.code : undefined, message: messageOf(err) });
    } finally {
      setBusy(false);
    }
  };
  const resend = () => openAccount(deriveFirstName(form.email)).then(() => null, messageOf);

  if (autoCreate) {
    return (
      <StepCard title={hasOtherStudio ? `Adding ${product === 'brand' ? 'Brand' : 'Shop'} Studio\u2026` : 'Setting up your studio\u2026'} sub="Welcome back. This takes a second.">
        <SkeletonText lines={3} />
      </StepCard>
    );
  }

  if (checkEmail) {
    return (
      <StepCard focusTitle title="Check your inbox" sub={`This email already has a Next5 account. We sent a secure link to ${form.email}. It expires in 15 minutes. Open it on this device to finish setup.`}>
        <MailCheck aria-hidden className="h-10 w-10 text-app-accent" />
        <InboxActions onResend={resend} onChangeEmail={() => setCheckEmail(false)} />
      </StepCard>
    );
  }

  return (
    <form onSubmit={submit}>
      <StepCard
        title={isBrand ? "Let\u2019s make your first home video" : "Let\u2019s set up your Shop Studio"}
        sub={isBrand ? 'Takes a few seconds. No card needed.' : 'Takes about 3 minutes. No card needed.'}
        footer={<AppButton type="submit" size="lg" loading={busy}>Continue</AppButton>}
      >
        {linkFailed && !signedIn && <p role="alert" className="rounded-xl bg-app-sunken px-4 py-3 text-[14px] text-app-ink">That link has expired or was already used. Enter your email again and we’ll send a new one.</p>}
        {signedIn && (
          <p className="text-[14px] text-app-muted">
            Signed in as <span className="font-medium text-app-ink">{signedIn.email}</span>.{' '}
            <button type="button" className="font-medium text-app-accent underline" onClick={() => sessionTokenStore.set(null)}>Not you?</button>
          </p>
        )}
        <div className="flex flex-col gap-5">
          {!signedIn && (
            <Field label={product === 'brand' ? 'Work email' : 'Email'} htmlFor="ob-email" required helper={product === 'brand' ? WORK_EMAIL_HINT : undefined} error={error && FIELD_ERRORS.includes(error.field ?? '') ? error.message : undefined}>
              <TextInput id="ob-email" type="email" autoComplete="email" required value={form.email} onChange={(e) => set('email')(e.target.value)} />
            </Field>
          )}
        </div>
        {needsConsent && <AgreementNotice />}
        {error && !FIELD_ERRORS.includes(error.field ?? '') && <p role="alert" className="text-[14px] text-app-danger">{error.message}</p>}
      </StepCard>
    </form>
  );
};

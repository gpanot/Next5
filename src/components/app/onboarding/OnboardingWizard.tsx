'use client';

import { track } from '../../../lib/analytics';
import { ArrowLeft } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { useApi } from '../../../hooks/useApi';
import { useMagicToken } from '../../../hooks/useMagicToken';
import { UNAUTHORIZED_EVENT, apiFetch } from '../../../lib/apiClient';
import { onboardingDraftStore, sessionTokenStore } from '../../../lib/localStore';
import { studioHref } from '../../../lib/studioPaths';
import type { MeDto, ProductLineDto } from '../../../types/business/me';
import { BusinessLogo } from '../../marketing/shared/MarketingHeader';
import { ErrorState } from '../../ui/ErrorState';
import { SkeletonText } from '../../ui/Skeleton';
import { Stepper } from '../../ui/Stepper';
import { AccountStep } from './AccountStep';
import { AttributionStep } from './AttributionStep';
import { ConsentStep } from './ConsentStep';
import { IntentGoalsStep } from './IntentGoalsStep';
import { ProductIntroStep } from './ProductIntroStep';
import { RoleStep } from './RoleStep';
import { SocialProofStep } from './SocialProofStep';
import { TeamRevenueStep } from './TeamRevenueStep';
import { BRAND_STEP_LABELS, SERVER_TO_DISPLAY_STEP, STEP_LABELS, type StepProps } from './types';

// Server steps 2–8 (step 1 = AccountStep, rendered separately).
// Index 0 here = server step 2, index 6 = server step 8.
const STEPS: readonly ((props: StepProps) => React.ReactNode)[] = [
  ConsentStep,      // server step 2
  TeamRevenueStep,  // server step 3
  RoleStep,         // server step 4
  IntentGoalsStep,  // server step 5
  AttributionStep,  // server step 6
  SocialProofStep,  // server step 7 — displayed but not counted in stepper
  ProductIntroStep, // server step 8
];

// Total server steps (unchanged — the back-end flow is identical).
const TOTAL_SERVER_STEPS = 8;

export const OnboardingWizard = ({ product }: { product: ProductLineDto }) => {
  const token = sessionTokenStore.useValue();
  const { verifying, failed: linkFailed } = useMagicToken();
  const me = useApi<MeDto>(token && !verifying ? `/api/app/me?product=${product}&s=${token.slice(-10)}` : null);
  // An old session on this device must not block a sign-up: forget it, and the email form shows.
  // While a magic link is being checked nothing is asked with the old session, so this never drops the new one.
  useEffect(() => {
    const forget = () => sessionTokenStore.set(null);
    window.addEventListener(UNAUTHORIZED_EVENT, forget);
    return () => window.removeEventListener(UNAUTHORIZED_EVENT, forget);
  }, []);
  const [viewStep, setViewStep] = useState<number | null>(null);
  const router = useRouter();

  const workspace = me.data?.workspace?.product === product ? me.data.workspace : null;
  // Brand has one screen: an unfinished studio (consents missing) lands on it again.
  const isBrand = product === 'brand';
  const serverStep = workspace && !isBrand ? Math.min(TOTAL_SERVER_STEPS, workspace.onboardingStep + 1) : 1;
  const current = viewStep !== null && viewStep < serverStep ? viewStep : serverStep;

  // Display step for the stepper (null = Reviews screen, no stepper highlight)
  const stepLabels = isBrand ? BRAND_STEP_LABELS : STEP_LABELS;
  const displayStep = SERVER_TO_DISPLAY_STEP[current] ?? null;

  useEffect(() => {
    if (workspace?.onboardingCompleted) router.replace(studioHref(product));
  }, [workspace?.onboardingCompleted, router, product]);

  // The typed step-1 details are only needed until this product's workspace exists (Brand: until it is set up).
  const draftDone = Boolean(isBrand ? workspace?.onboardingCompleted : workspace);
  useEffect(() => {
    if (draftDone) onboardingDraftStore.set(null);
  }, [draftDone]);

  const advance = useCallback(async (
    step: number,
    options?: { completed?: boolean; data?: Record<string, unknown> },
  ) => {
    await apiFetch('/api/app/onboarding/step', {
      method: 'PATCH',
      json: { product, step, completed: options?.completed, ...options?.data },
    });
    track('onboarding_step_completed', { product, step, completed: Boolean(options?.completed) });
    setViewStep(null);
    me.refresh();
  }, [product, me]);

  const hasOtherStudio = Boolean(me.data && me.data.workspaces.length > 0);
  // A finished studio is on its way to Home: no setup screen in between.
  const loading = token === undefined || verifying || Boolean(workspace?.onboardingCompleted) || (Boolean(token) && me.loading && !me.data);
  const StepComponent = current > 1 && me.data ? STEPS[current - 2] : null;

  // Back button: hide on first step, last step, and the Reviews screen (step 7)
  // which has no dedicated stepper slot and flows directly forward.
  const showBack = current > 1 && current < TOTAL_SERVER_STEPS && current !== 7;

  return (
    <div className="mx-auto flex min-h-screen max-w-3xl flex-col gap-6 px-5 pb-16 pt-6 sm:px-8">
      <header className="flex items-center justify-between gap-4">
        <BusinessLogo />
        <Link href="/app" className="text-[14px] text-app-muted hover:text-app-ink">{hasOtherStudio ? 'Back to my studio' : 'Log in'}</Link>
      </header>
      <div className="flex items-center gap-3">
        {showBack && (
          <button type="button" onClick={() => setViewStep(current - 1)} aria-label="Back" className="flex h-9 w-9 items-center justify-center rounded-full border border-app-line text-app-ink transition-colors duration-200 hover:bg-app-sunken">
            <ArrowLeft aria-hidden className="h-4 w-4" />
          </button>
        )}
        {/* When displayStep is null (Reviews screen), show step 4 "Start" as next-up */}
        <Stepper steps={stepLabels} current={displayStep ?? stepLabels.length} />
      </div>
      {loading && <SkeletonText lines={6} />}
      {!loading && me.error && <ErrorState message={me.error} onRetry={me.refresh} />}
      {!loading && !me.error && current === 1 && (
        <AccountStep
          product={product}
          signedIn={token && me.data?.user ? { email: me.data.user.email, displayName: me.data.user.displayName } : null}
          linkFailed={linkFailed}
          hasOtherStudio={hasOtherStudio}
          consents={me.data?.user.consents ?? []}
          onSession={me.refresh}
        />
      )}
      {!loading && !me.error && StepComponent && me.data && <StepComponent product={product} me={me.data} advance={advance} />}
    </div>
  );
};

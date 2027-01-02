'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { studioHref } from '../../../lib/studioPaths';
import { CheckoutSheet, type CheckoutRequest } from '../../checkout/CheckoutSheet';
import { AppButton } from '../../ui/AppButton';
import { LifetimeOffer } from '../billing/LifetimeOffer';
import { StepCard } from './StepCard';
import type { StepProps } from './types';

export const PlanStep = ({ product, advance }: StepProps) => {
  const router = useRouter();
  const [request, setRequest] = useState<CheckoutRequest | null>(null);
  const [leaving, setLeaving] = useState(false);
  const [paid, setPaid] = useState(false);
  const [requested, setRequested] = useState(false);

  const finish = async (welcome: boolean) => {
    setLeaving(true);
    await advance(6, { completed: true });
    router.push(`${studioHref(product)}${welcome ? '?welcome=1' : ''}`);
  };

  return (
    <StepCard
      title="Keep creating"
      sub="One card payment. Nothing renews."
      footer={<AppButton variant="ghost" loading={leaving} onClick={() => finish(false)}>Not now, go to my workspace</AppButton>}
    >
      {product === 'brand' && <LifetimeOffer onBuy={() => setRequest({ purpose: 'subscription', planId: 'brand_lifetime' })} />}
      <CheckoutSheet
        request={request}
        onClose={() => {
          setRequest(null);
          if (paid) void finish(true);
          else if (requested) void finish(false);
        }}
        onPaid={() => setPaid(true)}
        onRequested={() => setRequested(true)}
      />
    </StepCard>
  );
};

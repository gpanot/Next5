'use client';

import { useCallback, useState } from 'react';
import { topupList } from '../../../config/plans';
import { useApi } from '../../../hooks/useApi';
import { formatShortDate } from '../../../lib/dates';
import { formatUsd } from '../../../lib/money';
import type { PaymentDto } from '../../../types/business/payments';
import { CheckoutSheet, type CheckoutRequest } from '../../checkout/CheckoutSheet';
import { Card, CardBody } from '../../ui/Card';
import { EmptyState } from '../../ui/EmptyState';
import { ErrorState } from '../../ui/ErrorState';
import { SkeletonText } from '../../ui/Skeleton';
import { useWorkspace } from '../shell/WorkspaceProvider';
import { ActivityPanel } from './ActivityPanel';
import { CurrentPlanCard } from './CurrentPlanCard';
import { PaymentsTable } from './PaymentsTable';

/** Activity (our API cost per generation) is for testing on localhost only; production builds never show it. */
const SHOW_ACTIVITY = process.env.NODE_ENV !== 'production';

const creditCount = (n: number): string => `${n} credit${n === 1 ? '' : 's'}`;

const TabTitle = ({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) => (
  <button
    type="button"
    role="tab"
    aria-selected={active}
    onClick={onClick}
    className={`min-h-11 border-b-2 text-[17px] font-semibold transition-colors duration-200 ${active ? 'border-app-ink text-app-ink' : 'border-transparent text-app-muted hover:text-app-ink'}`}
  >
    {children}
  </button>
);

export const BillingView = () => {
  const { me, product, refresh } = useWorkspace();
  const [tab, setTab] = useState<'payments' | 'activity'>('payments');
  const payments = useApi<{ payments: PaymentDto[] }>(product ? `/api/app/payments?product=${product}` : null);
  const [request, setRequest] = useState<CheckoutRequest | null>(null);
  const [resume, setResume] = useState<PaymentDto | null>(null);

  const onPaid = useCallback(() => {
    refresh();
    payments.refresh();
  }, [refresh, payments]);

  if (!me?.workspace || !product) return null;
  const canBuyPlan = product === 'brand' && !me.subscription && !me.queuedRenewal;

  return (
    <>
      <CurrentPlanCard me={me} product={product} canBuyPlan={canBuyPlan} onBuy={() => setRequest({ purpose: 'subscription', planId: 'brand_lifetime' })} />

      <Card>
        <CardBody className="flex flex-col gap-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <p className="text-[17px] font-semibold text-app-ink">{creditCount(me.balance.total + me.balance.trial)} left</p>
            <p className="text-[13px] text-app-muted">Plan {me.balance.plan} · Top-up {me.balance.topup + me.balance.bonus}{me.balance.trial ? ` · Free ${me.balance.trial}` : ''}</p>
          </div>
          {me.balance.nextExpiry && <p className="text-[13px] text-app-muted">{creditCount(me.balance.nextExpiry.credits)} expire on {formatShortDate(me.balance.nextExpiry.at)}.</p>}
          <p className="text-[14px] text-app-muted">Need more? Top-up credits last 12 months.</p>
          <div className="grid gap-3 sm:grid-cols-3">
            {topupList().map((t) => (
              <button key={t.id} type="button" onClick={() => setRequest({ purpose: 'topup', topupId: t.id, product })} className="flex items-center justify-between rounded-xl border border-app-line p-4 text-left transition-colors duration-200 hover:border-app-accent hover:bg-app-sunken">
                <span className="text-[14px] font-medium text-app-ink">{t.credits} credits</span>
                <span className="text-[15px] font-semibold tabular-nums text-app-ink">{formatUsd(t.usdCents)}</span>
              </button>
            ))}
          </div>
        </CardBody>
      </Card>

      <section className="flex flex-col gap-3">
        <div role="tablist" aria-label="Billing history" className="flex items-baseline gap-5">
          <TabTitle active={tab === 'payments'} onClick={() => setTab('payments')}>Payments</TabTitle>
          {SHOW_ACTIVITY && <TabTitle active={tab === 'activity'} onClick={() => setTab('activity')}>Activity</TabTitle>}
        </div>
        {tab === 'activity' && SHOW_ACTIVITY ? (
          <ActivityPanel product={product} />
        ) : (
          <>
            {payments.loading && <SkeletonText lines={3} />}
            {payments.error && <ErrorState message={payments.error} onRetry={payments.refresh} />}
            {payments.data && payments.data.payments.length === 0 && <EmptyState title="No payments yet" body="Your receipts will appear here." />}
            {payments.data && payments.data.payments.length > 0 && <PaymentsTable payments={payments.data.payments} canBuyPlan={canBuyPlan} onResume={setResume} />}
          </>
        )}
      </section>

      <CheckoutSheet request={request} existingPayment={resume} onClose={() => { setRequest(null); setResume(null); payments.refresh(); }} onPaid={onPaid} />
    </>
  );
};

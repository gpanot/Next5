import { formatShortDate } from '../../../lib/dates';
import type { MeDto } from '../../../types/business/me';
import { Card, CardBody } from '../../ui/Card';
import { LifetimeOffer } from './LifetimeOffer';

/** What the plan line says: Lifetime has no end, an older plan shows its dates and next credits. */
const planDetail = ({ subscription: sub }: MeDto): string => {
  if (!sub) return 'You can buy credits any time.';
  if (!sub.endsAt) return sub.startsAt ? `Yours since ${formatShortDate(sub.startsAt)}. It never ends.` : 'It never ends.';
  const next = sub.nextGrantAt ? ` ${sub.monthlyCredits} more credits on ${formatShortDate(sub.nextGrantAt)}.` : '';
  return `Ends ${formatShortDate(sub.endsAt)}.${next}`;
};

/** Free, Lifetime or an older plan still running. Lifetime is offered only when it can be bought: on Free, for realtors. */
export const CurrentPlanCard = ({ me, product, canBuyPlan, onBuy }: { me: MeDto; product: 'brand' | 'shop'; canBuyPlan: boolean; onBuy: () => void }) => {
  const sub = me.subscription;
  return (
    <Card>
      <CardBody className="flex flex-col gap-5">
        <div>
          <p className="label-caps text-[10px] font-medium text-app-muted">Current plan</p>
          <p className="mt-1 text-[22px] font-semibold text-app-ink">{sub ? sub.planName : 'Free'}</p>
          <p className="mt-1 text-[14px] text-app-muted">{planDetail(me)}</p>
          {me.queuedRenewal?.startsAt && <p className="mt-1 text-[13px] text-app-success">{me.queuedRenewal.planName} is paid. It starts {formatShortDate(me.queuedRenewal.startsAt)}.</p>}
          {sub?.endsAt && !me.queuedRenewal && product === 'brand' && <p className="mt-1 text-[13px] text-app-muted">You can buy Lifetime when this plan ends.</p>}
        </div>
        {canBuyPlan && <LifetimeOffer onBuy={onBuy} />}
      </CardBody>
    </Card>
  );
};

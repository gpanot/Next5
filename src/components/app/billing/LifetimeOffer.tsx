import { Check } from 'lucide-react';
import { LIFETIME, PLANS } from '../../../config/plans';
import { formatUsd } from '../../../lib/money';
import { PlanFeatureLabel } from '../../marketing/shared/PlanFeatureLabel';
import { AppButton } from '../../ui/AppButton';

/** The one plan to buy: price, what it adds, one button. */
export const LifetimeOffer = ({ onBuy }: { onBuy: () => void }) => {
  const price = formatUsd(LIFETIME.usdCents);
  return (
    <div className="flex flex-col gap-4 rounded-2xl border border-app-accent p-5 ring-1 ring-app-accent">
      <div>
        <p className="text-[16px] font-semibold text-app-ink">{PLANS.brand_lifetime.name}</p>
        <p className="mt-1 text-[30px] font-semibold leading-tight tabular-nums text-app-ink">
          {price}
          <span className="ml-1.5 text-[14px] font-normal text-app-muted">one payment</span>
        </p>
      </div>
      <ul className="grid gap-2 text-[14px] text-app-ink sm:grid-cols-2">
        {PLANS.brand_lifetime.features.map((feature) => (
          <li key={feature} className="flex gap-2">
            <Check aria-hidden className="mt-0.5 h-4 w-4 shrink-0 text-app-accent" />
            <PlanFeatureLabel feature={feature} />
          </li>
        ))}
      </ul>
      <AppButton size="lg" fullWidth onClick={onBuy}>Get Lifetime for {price}</AppButton>
    </div>
  );
};

import { LIFETIME, PLANS } from '../../../config/plans';
import { FREE_CARD, LIFETIME_CARD } from '../../../content/business/pricing';
import { formatUsd } from '../../../lib/money';
import { PlanCard } from '../shared/PlanCard';
import { ComparisonTable } from './ComparisonTable';

/** The two plans for realtors, then what each one includes. */
export const PricingPlans = () => (
  <div className="flex flex-col gap-10">
    <div className="mx-auto grid w-full max-w-4xl gap-6 md:grid-cols-2">
      <PlanCard {...FREE_CARD} price={formatUsd(0)} />
      <PlanCard
        {...LIFETIME_CARD}
        name={PLANS.brand_lifetime.name}
        audience={PLANS.brand_lifetime.audience}
        tagline={PLANS.brand_lifetime.tagline}
        features={PLANS.brand_lifetime.features}
        price={formatUsd(LIFETIME.usdCents)}
        highlight
      />
    </div>
    <div className="mx-auto w-full max-w-4xl"><ComparisonTable /></div>
  </div>
);

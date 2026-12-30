import { isComingSoon } from '../../../config/plans';

/** A plan feature line, with a "Coming soon" tag when it is not built yet. */
export const PlanFeatureLabel = ({ feature }: { feature: string }) => (
  <span>
    {feature}
    {isComingSoon(feature) && (
      <>
        {' '}
        <span className="inline-block whitespace-nowrap rounded-full border border-app-line bg-app-sunken px-2 py-0.5 align-middle text-[11px] font-medium leading-4 text-app-muted">Coming soon</span>
      </>
    )}
  </span>
);

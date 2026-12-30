import { PRICING } from '../../../../content/business/marketing';
import { SplitWords } from '../../../motion/SplitWords';
import { PricingExplorer } from '../../pricing/PricingExplorer';
import { TopupsRow } from '../../pricing/TopupsRow';
import { StepsGrid } from '../../shared/StepsGrid';
import { reveal } from './reveal';

/** Plans, plan comparison, top-ups and how billing works. /real-estate/pricing redirects here. data-surface turns on the dark app tokens. */
export function PricingSection() {
  return (
    <section className="v3section v3price-sec" id="pricing" data-surface="business">
      <div className="v3wrap">
        <div className="v3section-head v3center" {...reveal()}>
          <h2 data-split=""><SplitWords text={PRICING.title} /></h2>
          <p className="v3lede">{PRICING.sub}</p>
        </div>
        <PricingExplorer />
        <div className="mx-auto mt-10 max-w-4xl" {...reveal()}><TopupsRow /></div>
        <div className="mt-16" {...reveal()}><StepsGrid steps={PRICING.billingSteps} /></div>
      </div>
    </section>
  );
}

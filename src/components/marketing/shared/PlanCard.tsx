import { Check } from 'lucide-react';
import { CtaLink } from './CtaLink';
import { PlanFeatureLabel } from './PlanFeatureLabel';

export type PlanCardProps = {
  name: string;
  audience: string;
  price: string;
  /** Small text after the price, such as "one payment". */
  priceNote: string;
  tagline: string;
  features: readonly string[];
  cta: { href: string; label: string };
  /** Under the button: what happens next. */
  ctaNote: string;
  highlight?: boolean;
};

export const PlanCard = ({ name, audience, price, priceNote, tagline, features, cta, ctaNote, highlight = false }: PlanCardProps) => (
  <article className={`flex flex-col gap-6 rounded-2xl border bg-app-panel p-6 shadow-sm sm:p-8 ${highlight ? 'border-app-accent ring-1 ring-app-accent' : 'border-app-line'}`}>
    <header>
      <h3 className="text-[18px] font-semibold text-app-ink">{name}</h3>
      <p className="mt-0.5 text-[14px] text-app-muted">{audience}</p>
      <p className="mt-4 flex items-baseline gap-2">
        <span className="text-[44px] font-semibold leading-none tabular-nums text-app-ink">{price}</span>
        <span className="text-[15px] text-app-muted">{priceNote}</span>
      </p>
      <p className="mt-3 text-[15px] text-app-ink">{tagline}</p>
    </header>
    <ul className="flex flex-1 flex-col gap-2.5">
      {features.map((feature) => (
        <li key={feature} className="flex gap-2.5 text-[14px] text-app-ink">
          <Check aria-hidden className="mt-0.5 h-4 w-4 shrink-0 text-app-accent" />
          <PlanFeatureLabel feature={feature} />
        </li>
      ))}
    </ul>
    <div className="flex flex-col gap-2">
      <CtaLink href={cta.href} variant={highlight ? 'primary' : 'secondary'} className="w-full">{cta.label}</CtaLink>
      <p className="text-center text-[13px] text-app-muted">{ctaNote}</p>
    </div>
  </article>
);

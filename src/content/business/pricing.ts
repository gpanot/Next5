/**
 * Pricing copy for the realtor homepage (US English, ~3rd-grade reading level).
 * Prices and credit counts come from src/config: change them there.
 */

import { TRIAL_CREDITS } from '../../config/business';
import { LIFETIME, TOPUPS } from '../../config/plans';
import { formatUsd } from '../../lib/money';
import { PRO_CREDITS } from '../../lib/proVideo';
import type { FaqItem } from './marketing';

const PRICE = formatUsd(LIFETIME.usdCents);
const PER_CREDIT = formatUsd(TOPUPS.topup_10.usdCents / TOPUPS.topup_10.credits, { showCents: true });
const START = '/start/brand';

export const PRICING = {
  title: 'Start free. Pay once.',
  sub: `Make your first ${TRIAL_CREDITS} videos for free. Like them? Lifetime is ${PRICE}, one time. There is no subscription.`,
  billingSteps: [
    { title: 'Try it free', body: `You get ${TRIAL_CREDITS} credits and you don’t need a card. One credit makes one video.` },
    { title: 'Pay once', body: `Lifetime is one card payment of ${PRICE}. We add ${LIFETIME.includedCredits} credits and turn on captions for every video.` },
    { title: 'Add credits when you run out', body: `Buy ${TOPUPS.topup_10.credits}, ${TOPUPS.topup_30.credits} or ${TOPUPS.topup_90.credits} at a time. They last ${TOPUPS.topup_10.validityMonths} months.` },
  ],
  faq: [
    { q: 'What does Lifetime mean?', a: `You pay ${PRICE} once and your plan has no end date. You keep captions, 2K photos and everything else in Lifetime. The ${LIFETIME.includedCredits} credits are added one time and last ${LIFETIME.validityMonths} months.` },
    { q: 'What is a credit?', a: `One credit makes one video or one slideshow. A 20-second Pro Video uses ${PRO_CREDITS[20]}. More credits cost ${PER_CREDIT} each.` },
    { q: 'What happens when I run out of credits?', a: 'You buy more when you want them. Your plan stays on, and the videos you already made stay yours.' },
    { q: 'Do I need Lifetime to buy credits?', a: 'No. You can buy credits on Free too. Lifetime is what adds the captions, 2K photos and market updates.' },
    { q: 'What if a video fails?', a: 'You get the credit back on its own.' },
  ] satisfies FaqItem[],
};

export const FREE_CARD = {
  name: 'Free',
  audience: 'To see your own home in a video',
  priceNote: 'no card needed',
  tagline: 'Try it on a real listing first.',
  features: [`${TRIAL_CREDITS} credits, added once`, 'Every video style', 'Keep every video you make', 'Buy more credits anytime'],
  cta: { href: START, label: 'Start free' },
  ctaNote: 'You only need your email to start.',
} as const;

export const LIFETIME_CARD = {
  priceNote: 'one payment',
  cta: { href: START, label: 'Get Lifetime' },
  ctaNote: 'Make your free account first, then pay in Billing.',
} as const;

/** true = included, false = not included, text = shown as is. */
export type PlanRowValue = string | boolean;
type PlanRow = { label: string; free: PlanRowValue; lifetime: PlanRowValue };

const SOON = 'Coming soon';

export const PLAN_ROWS: readonly PlanRow[] = [
  { label: 'Price', free: formatUsd(0), lifetime: `${PRICE} once` },
  { label: 'Credits included, added once', free: String(TRIAL_CREDITS), lifetime: String(LIFETIME.includedCredits) },
  { label: 'Every video style', free: true, lifetime: true },
  { label: 'Buy more credits', free: true, lifetime: true },
  { label: 'Hook, caption and hashtags for every video', free: false, lifetime: true },
  { label: 'Market update posts for your area', free: false, lifetime: true },
  { label: 'Big 2K photos', free: false, lifetime: true },
  { label: 'Your photos are made first', free: false, lifetime: true },
  { label: 'Post on TikTok automatically', free: false, lifetime: SOON },
  { label: 'Thumbnails for your videos', free: false, lifetime: SOON },
];

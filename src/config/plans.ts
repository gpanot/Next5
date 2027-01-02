/**
 * Plans, prepaid terms and top-ups for Next5 Brand + Next5 Shop.
 * On sale: Lifetime (one payment) and top-ups. The monthly plans stay here for the subscriptions already paid.
 * Spec: docs/business-studios/01-product-spec.md §4.
 *
 * Launch defaults — change prices here and every page, checkout and email follows.
 * Pure data + pure functions: safe to import from client and server.
 */

import { formatUsd } from '../lib/money';

export type ProductLineId = 'brand' | 'shop';

export type PlanId = 'brand_lifetime' | 'brand_starter' | 'brand_pro' | 'brand_agency' | 'shop_starter' | 'shop_pro' | 'shop_scale';

/** Monthly or yearly, both prepaid. Older 3- and 6-month subscriptions stay valid in the database (term_months is an int). */
export type TermMonths = 1 | 12;

export type Plan = {
  id: PlanId;
  product: ProductLineId;
  /** Display name. `*_pro` ids are sold as "Growth" (ids kept stable for stored subscriptions). */
  name: string;
  tagline: string;
  /** Who it is for, shown on plan cards. */
  audience: string;
  /** On sale today. false = kept only for the subscriptions already paid. */
  sold: boolean;
  /** Lifetime: one payment, no end date. Replaces the monthly price and the monthly credits, which are both 0. */
  oneTime?: { usdCents: number; includedCredits: number; validityMonths: number };
  monthlyUsdCents: number;
  /** The price is for one seat. Checkout sells one seat until team members ship. */
  perSeat?: boolean;
  monthlyCredits: number;
  highRes: boolean;
  /** Post Kit: hook, caption, hashtags (and a product description on Shop) for every video. */
  postKit: boolean;
  allStudioModels: boolean;
  priority: boolean;
  mostPopular: boolean;
  /** Shop: products imported from the store per sync. */
  storeProducts: number;
  /** Shop: weekly/biweekly drop schedule. */
  drops: boolean;
  features: readonly string[];
};

/** Sold on the plan cards but not built yet: shown with a "Coming soon" tag. When one ships, move its text into the plan's features. */
const COMING_SOON = {
  members: 'Add up to 10 members',
  tiktokAutoPost: 'Post on TikTok automatically',
  thumbnails: 'Thumbnails for your videos',
} as const;

export const isComingSoon = (feature: string): boolean => (Object.values(COMING_SOON) as string[]).includes(feature);

/** The Lifetime offer: one payment, credits added once. `creditsWorthUsdCents` is what the same credits cost as a top-up (TOPUPS.topup_30). */
export const LIFETIME = { usdCents: 9_900, includedCredits: 30, creditsWorthUsdCents: 4_500, validityMonths: 12 } as const;

export const PLANS: Record<PlanId, Plan> = {
  brand_lifetime: {
    id: 'brand_lifetime',
    product: 'brand',
    name: 'Lifetime',
    tagline: 'Pay once. Keep it for life.',
    audience: 'For realtors who post every week',
    sold: true,
    oneTime: LIFETIME,
    monthlyUsdCents: 0,
    monthlyCredits: 0,
    highRes: true,
    postKit: true,
    allStudioModels: false,
    priority: true,
    mostPopular: true,
    storeProducts: 0,
    drops: false,
    features: [
      `${LIFETIME.includedCredits} credits, added once. Worth ${formatUsd(LIFETIME.creditsWorthUsdCents)}.`,
      'A hook, caption and hashtags for every video',
      'YouTube, Instagram, Facebook, TikTok resolutions',
      'Feature updates for free. Worth $500/y',
      COMING_SOON.tiktokAutoPost,
      COMING_SOON.thumbnails,
    ],
  },
  brand_starter: {
    id: 'brand_starter',
    product: 'brand',
    name: 'Starter',
    tagline: 'New videos of you for your weekly posts.',
    audience: 'To get started',
    sold: false,
    monthlyUsdCents: 2_900,
    monthlyCredits: 30,
    highRes: false,
    postKit: false,
    allStudioModels: false,
    priority: false,
    mostPopular: false,
    storeProducts: 0,
    drops: false,
    features: ['30 days of content (1 post per day)', 'Your posting calendar, planned for you', 'All social sizes'],
  },
  brand_pro: {
    id: 'brand_pro',
    product: 'brand',
    name: 'Growth',
    tagline: 'Your whole month of posts, done.',
    audience: 'For solo pros who want to grow',
    sold: false,
    monthlyUsdCents: 9_900,
    monthlyCredits: 120,
    highRes: true,
    postKit: true,
    allStudioModels: false,
    priority: true,
    mostPopular: true,
    storeProducts: 0,
    drops: false,
    features: [
      '+120 videos every month',
      'Your posting calendar, planned and made for you',
      'Post Kit: a hook, caption and hashtags for every video',
      'Scroll-Stop Score and tips on every video',
      'Every trend theme',
      COMING_SOON.tiktokAutoPost,
      COMING_SOON.thumbnails,
    ],
  },
  brand_agency: {
    id: 'brand_agency',
    product: 'brand',
    name: 'Pro',
    tagline: 'Videos and posts for your whole team.',
    audience: 'For brokerages and teams',
    sold: false,
    monthlyUsdCents: 24_900,
    perSeat: true,
    monthlyCredits: 300,
    highRes: true,
    postKit: true,
    allStudioModels: false,
    priority: true,
    mostPopular: false,
    storeProducts: 0,
    drops: false,
    features: [
      '+300 videos every month',
      COMING_SOON.members,
      'Everything in Growth',
      'Setup call with our team',
      'Priority support',
    ],
  },
  shop_starter: {
    id: 'shop_starter',
    product: 'shop',
    name: 'Starter',
    tagline: 'Videos for your new stock.',
    audience: 'For small shops',
    sold: false,
    monthlyUsdCents: 4_900,
    monthlyCredits: 50,
    highRes: false,
    postKit: false,
    allStudioModels: false,
    priority: false,
    mostPopular: false,
    storeProducts: 50,
    drops: false,
    features: ['50 videos every month', 'Import up to 50 products from your store', 'TikTok listing packs', 'Scroll-Stop Score on every video', 'You or 1 Studio model'],
  },
  shop_pro: {
    id: 'shop_pro',
    product: 'shop',
    name: 'Growth',
    tagline: 'Your new drops, made every week.',
    audience: 'For shops with 100–500 products',
    sold: false,
    monthlyUsdCents: 19_900,
    monthlyCredits: 240,
    highRes: true,
    postKit: true,
    allStudioModels: true,
    priority: true,
    mostPopular: true,
    storeProducts: 500,
    drops: true,
    features: [
      '240 videos every month',
      'Weekly drops: new products picked for you',
      'Store sync every week, up to 500 products',
      'Post Kit: hook, product description and hashtags',
      'All 30 Studio models, big 2K videos',
    ],
  },
  shop_scale: {
    id: 'shop_scale',
    product: 'shop',
    name: 'Scale',
    tagline: 'For big catalogs and fast restocks.',
    audience: 'For shops with 500+ products',
    sold: false,
    monthlyUsdCents: 39_900,
    monthlyCredits: 600,
    highRes: true,
    postKit: true,
    allStudioModels: true,
    priority: true,
    mostPopular: false,
    storeProducts: 500,
    drops: true,
    features: [
      '600 videos every month',
      'Everything in Growth',
      'Videos made first',
      'First access to automatic TikTok Shop sync',
    ],
  },
};

/** Credits left at which the app shows the low-credit notice, on every plan. */
export const LOW_CREDITS = 3;

export const TERMS: readonly TermMonths[] = [1, 12];

export const TERM_DISCOUNT: Record<TermMonths, number> = { 1: 0, 12: 0.1 };

/** Term shown by default on pricing and plan pickers. */
export const DEFAULT_TERM: TermMonths = 12;

/** "Monthly" / "Yearly"; any other stored length (older 3- or 6-month plans) reads "N months". */
export const termLabel = (months: number): string => (months === 1 ? 'Monthly' : months === 12 ? 'Yearly' : `${months} months`);

export type TopupId = 'topup_10' | 'topup_30' | 'topup_90';

export type Topup = { id: TopupId; credits: number; usdCents: number; validityMonths: number };

/** $1.50 per video. */
export const TOPUPS: Record<TopupId, Topup> = {
  topup_10: { id: 'topup_10', credits: 10, usdCents: 1_500, validityMonths: 12 },
  topup_30: { id: 'topup_30', credits: 30, usdCents: 4_500, validityMonths: 12 },
  topup_90: { id: 'topup_90', credits: 90, usdCents: 13_500, validityMonths: 12 },
};

export const isPlanId = (value: string): value is PlanId => value in PLANS;

export const isTopupId = (value: string): value is TopupId => value in TOPUPS;

export const isTermMonths = (value: number): value is TermMonths =>
  (TERMS as readonly number[]).includes(value);

/** Text after a price: " once" for Lifetime, "/mo", or "/mo per seat" on plans sold by the seat. */
export const priceSuffix = (plan: Plan): string => (plan.oneTime ? ' once' : plan.perSeat ? '/mo per seat' : '/mo');

/** Full price for a prepaid term, in cents. Yearly = the discounted monthly price, rounded to a whole dollar, × 12. Lifetime costs the same whatever the term. */
export const getTermPriceUsdCents = (planId: PlanId, term: TermMonths): number => {
  const { oneTime } = PLANS[planId];
  if (oneTime) return oneTime.usdCents;
  const monthlyDollars = Math.round((PLANS[planId].monthlyUsdCents / 100) * (1 - TERM_DISCOUNT[term]));
  return monthlyDollars * term * 100;
};

/** What the customer saves versus paying month by month, in cents. Nothing to compare for Lifetime: 0. */
export const getTermSavingsUsdCents = (planId: PlanId, term: TermMonths): number =>
  PLANS[planId].oneTime ? 0 : PLANS[planId].monthlyUsdCents * term - getTermPriceUsdCents(planId, term);

/** Effective monthly price for a term, in cents (rounded to the cent). Lifetime has no monthly price: its one payment. */
export const getEffectiveMonthlyUsdCents = (planId: PlanId, term: TermMonths): number =>
  PLANS[planId].oneTime?.usdCents ?? Math.round(getTermPriceUsdCents(planId, term) / term);

/** Price per credit, in cents (rounded to the cent): at the monthly rate, or the one payment over the included credits. */
export const getPricePerVideoUsdCents = (planId: PlanId): number => {
  const { oneTime, monthlyUsdCents, monthlyCredits } = PLANS[planId];
  return Math.round(oneTime ? oneTime.usdCents / oneTime.includedCredits : monthlyUsdCents / monthlyCredits);
};

/** What to say when a feature is not in the customer's plan. Shop has no plan on sale, so there is nothing to offer. */
export const lockedFeatureText = (feature: string, product: string): string =>
  product === 'brand' ? `${feature} come with ${PLANS.brand_lifetime.name}.` : `${feature} are not in your plan.`;

/** The plans on sale for a product. Plans no longer sold stay readable through PLANS. */
export const plansForProduct = (product: ProductLineId): readonly Plan[] =>
  Object.values(PLANS).filter((plan) => plan.sold && plan.product === product);

export const topupList = (): readonly Topup[] => Object.values(TOPUPS);

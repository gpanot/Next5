import { describe, expect, it } from 'vitest';
import {
  getEffectiveMonthlyUsdCents,
  getPricePerVideoUsdCents,
  getTermPriceUsdCents,
  getTermSavingsUsdCents,
  isPlanId,
  lockedFeatureText,
  isTermMonths,
  PLANS,
  plansForProduct,
  priceSuffix,
  TERMS,
  TOPUPS,
} from '../../src/config/plans';
import { packForCategory, shotsForProduct } from '../../src/config/shots';
import { addMonths } from '../../src/lib/dates';

describe('term pricing', () => {
  it.each([
    ['brand_starter', 1, 2_900],
    ['brand_starter', 12, 31_200], // $26.10/mo rounds to $26 × 12
    ['brand_pro', 12, 106_800], // $89 × 12
    ['brand_agency', 1, 24_900],
    ['brand_agency', 12, 268_800], // $224 × 12
    ['shop_starter', 12, 52_800], // $44 × 12
    ['shop_pro', 12, 214_800], // $179 × 12
    ['shop_scale', 1, 39_900],
    ['shop_scale', 12, 430_800], // $359 × 12
  ] as const)('%s × %i months = %i cents', (planId, term, cents) => {
    expect(getTermPriceUsdCents(planId, term)).toBe(cents);
  });

  it('computes savings and effective monthly price', () => {
    expect(getTermSavingsUsdCents('brand_pro', 12)).toBe(12_000);
    expect(getEffectiveMonthlyUsdCents('brand_pro', 12)).toBe(8_900);
    expect(getTermSavingsUsdCents('brand_starter', 1)).toBe(0);
  });

  it('labels only the seat-based plan per seat', () => {
    expect(Object.values(PLANS).filter((p) => priceSuffix(p) === '/mo per seat').map((p) => p.id)).toEqual(['brand_agency']);
  });

  it('computes price per video', () => {
    expect(getPricePerVideoUsdCents('brand_starter')).toBe(97);
    expect(getPricePerVideoUsdCents('shop_starter')).toBe(98);
  });

  it('offers monthly or yearly only', () => {
    expect(TERMS).toEqual([1, 12]);
    expect(isTermMonths(3)).toBe(false);
    expect(isTermMonths(6)).toBe(false);
  });

  it('sells only Lifetime', () => {
    expect(plansForProduct('brand').map((p) => p.id)).toEqual(['brand_lifetime']);
    expect(plansForProduct('shop')).toEqual([]);
  });

  it('keeps the old plans readable for subscriptions already paid', () => {
    expect(isPlanId('brand_pro') && PLANS.brand_pro.monthlyCredits).toBe(120);
    expect(isPlanId('shop_pro') && PLANS.shop_pro.monthlyCredits).toBe(240);
  });
});

describe('Lifetime', () => {
  it('costs $99 once whatever the term, with no monthly price or savings', () => {
    for (const term of TERMS) {
      expect(getTermPriceUsdCents('brand_lifetime', term)).toBe(9_900);
      expect(getEffectiveMonthlyUsdCents('brand_lifetime', term)).toBe(9_900);
      expect(getTermSavingsUsdCents('brand_lifetime', term)).toBe(0);
    }
    expect(priceSuffix(PLANS.brand_lifetime)).toBe(' once');
  });

  it('includes 30 credits once, valid 12 months, and no monthly credits', () => {
    expect(PLANS.brand_lifetime.oneTime).toEqual({ usdCents: 9_900, includedCredits: 30, creditsWorthUsdCents: TOPUPS.topup_30.usdCents, validityMonths: 12 });
    expect(PLANS.brand_lifetime.monthlyCredits).toBe(0);
    expect(getPricePerVideoUsdCents('brand_lifetime')).toBe(330);
  });
});

describe('shop packs', () => {
  it('forces the accessory pack for accessories', () => {
    expect(packForCategory('bag', 'full')).toBe('accessory');
    expect(packForCategory('dress', 'accessory')).toBe('listing');
  });

  it('skips the back shot without a back photo', () => {
    expect(shotsForProduct('dress', 'full', false)).not.toContain('back_or_side');
    expect(shotsForProduct('dress', 'full', true)).toContain('back_or_side');
  });
});

describe('addMonths', () => {
  it('clamps to month end and preserves time', () => {
    expect(addMonths(new Date('2026-01-31T10:30:00Z'), 1).toISOString()).toBe('2026-02-28T10:30:00.000Z');
    expect(addMonths(new Date('2026-09-14T00:00:00Z'), 3).toISOString()).toBe('2026-12-14T00:00:00.000Z');
    expect(addMonths(new Date('2026-11-30T00:00:00Z'), 3).toISOString()).toBe('2027-02-28T00:00:00.000Z');
  });

  it('points realtors to Lifetime for a locked feature, and shops to nothing', () => {
    expect(lockedFeatureText('Post Kits', 'brand')).toBe('Post Kits come with Lifetime.');
    expect(lockedFeatureText('Post Kits', 'shop')).toBe('Post Kits are not in your plan.');
  });
});

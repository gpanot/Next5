import { describe, expect, it } from 'vitest';
import { formatUsd } from '../../src/lib/money';

describe('formatUsd', () => {
  it('hides cents when amount is whole dollars', () => {
    expect(formatUsd(1_900)).toBe('$19');
  });

  it('shows cents when amount has fractional dollars', () => {
    expect(formatUsd(63)).toBe('$0.63');
  });

  it('forces cents when showCents: true', () => {
    expect(formatUsd(1_900, { showCents: true })).toBe('$19.00');
  });
});

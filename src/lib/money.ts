/**
 * Money formatting helpers — pure functions, no side effects.
 * All amounts are in the smallest unit noted per function.
 */

type FormatUsdOptions = { showCents?: boolean };

/**
 * Format a USD amount given in **cents**.
 * @example formatUsd(1900)       → '$19'
 * @example formatUsd(1900, { showCents: true }) → '$19.00'
 * @example formatUsd(63)         → '$0.63'
 */
export const formatUsd = (cents: number, opts: FormatUsdOptions = {}): string => {
  const dollars = cents / 100;
  const showCents = opts.showCents ?? (cents % 100 !== 0);
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: showCents ? 2 : 0,
    maximumFractionDigits: showCents ? 2 : 0,
  }).format(dollars);
};

/** "Beat your feed" promise terms — one place for pages, app and server. */
export const PROMISE = {
  postsRequired: 12,
  windowDays: 30,
  /** What a miss is worth on Lifetime. A monthly plan already paid keeps its free month. */
  freeCredits: 30,
  freeCreditsMonths: 12,
  /** Where customers send their results. */
  email: 'hello@next5.studio',
  /** Days between two claims for the same workspace. */
  claimCooldownDays: 30,
  platforms: ['instagram', 'tiktok', 'facebook', 'other'] as const,
  metrics: ['likes', 'views', 'saves', 'clicks'] as const,
};

export type PromisePlatform = (typeof PROMISE.platforms)[number];
export type PromiseMetric = (typeof PROMISE.metrics)[number];

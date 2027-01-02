import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { prisma } from '../../../src/lib/db';
import { PLANS } from '../../../src/config/plans';
import { getBalance } from '../../../src/server/credits/ledger';
import { withSerializable } from '../../../src/server/db/transaction';
import { decideClaim, parseClaim, promiseStatus, submitClaim } from '../../../src/server/promise/promise';
import { activate, createPendingSubscription } from '../../../src/server/subscriptions/subscriptions';
import { at, createTestWorkspace, resetBusinessTables } from '../../helpers/db';

beforeEach(resetBusinessTables);
afterAll(() => prisma.$disconnect());

const claim = (before: number, after: number) => parseClaim({ platform: 'instagram', metric: 'likes', beforeAverage: before, afterAverage: after, postsCounted: 12, links: ['https://instagram.com/p/1', 'not a link'], sharePermission: true });

describe('Beat-your-feed promise', () => {
  it('needs a paid plan for 30 days, records a win, and owes a free month on a miss', async () => {
    const ws = await createTestWorkspace('shop');
    expect((await promiseStatus(ws.id, at('2026-09-20T00:00:00Z'))).reason).toBe('no_plan');

    await withSerializable(async (tx) => {
      const sub = await createPendingSubscription(tx, { workspaceId: ws.id, planId: 'shop_pro', termMonths: 12 });
      return activate(tx, sub.id, at('2026-09-01T00:00:00Z'));
    });
    await expect(submitClaim(ws.ownerUserId, ws.id, claim(40, 30), at('2026-09-20T00:00:00Z'))).rejects.toMatchObject({ status: 409 });

    const won = await submitClaim(ws.ownerUserId, ws.id, claim(40, 65), at('2026-10-02T00:00:00Z'));
    expect(won).toMatchObject({ outcome: 'won', status: 'recorded', links: ['https://instagram.com/p/1'] });
    expect((await promiseStatus(ws.id, at('2026-10-10T00:00:00Z'))).reason).toBe('cooldown');

    const missed = await submitClaim(ws.ownerUserId, ws.id, claim(40, 30), at('2026-11-02T00:00:00Z'));
    expect(missed).toMatchObject({ outcome: 'missed', status: 'pending' });
    const before = (await getBalance(ws.id, at('2026-11-03T00:00:00Z'))).total;
    await decideClaim(missed.id, 'grant', 'checked links', at('2026-11-03T00:00:00Z'));
    expect((await getBalance(ws.id, at('2026-11-03T00:00:00Z'))).total).toBe(before + PLANS.shop_pro.monthlyCredits);
    await expect(decideClaim(missed.id, 'grant', null)).rejects.toMatchObject({ status: 409 });
  });

  it('grants 30 credits for 12 months on Lifetime, which has no monthly credits', async () => {
    const ws = await createTestWorkspace('brand');
    await withSerializable(async (tx) => activate(tx, (await createPendingSubscription(tx, { workspaceId: ws.id, planId: 'brand_lifetime', termMonths: 0 })).id, at('2027-01-10T00:00:00Z')));
    const missed = await submitClaim(ws.ownerUserId, ws.id, claim(40, 30), at('2027-02-20T00:00:00Z'));
    await decideClaim(missed.id, 'grant', null, at('2027-02-21T00:00:00Z'));
    expect((await getBalance(ws.id, at('2027-02-21T00:00:00Z'))).byBucket.bonus).toBe(30);
    // The 30 credits included with Lifetime ended in January 2028; only the promise credits are left.
    expect((await getBalance(ws.id, at('2028-02-15T00:00:00Z'))).total).toBe(30);
    expect((await getBalance(ws.id, at('2028-02-22T00:00:00Z'))).total).toBe(0);
  });

  it('a monthly plan keeps its free month even when Lifetime is already paid to start later', async () => {
    const ws = await createTestWorkspace('brand');
    await withSerializable(async (tx) => {
      await activate(tx, (await createPendingSubscription(tx, { workspaceId: ws.id, planId: 'brand_pro', termMonths: 12 })).id, at('2026-09-01T00:00:00Z'));
      await activate(tx, (await createPendingSubscription(tx, { workspaceId: ws.id, planId: 'brand_lifetime', termMonths: 0 })).id, at('2026-10-20T00:00:00Z'));
    });
    const missed = await submitClaim(ws.ownerUserId, ws.id, claim(40, 30), at('2026-11-02T00:00:00Z'));
    await decideClaim(missed.id, 'grant', null, at('2026-11-03T00:00:00Z'));
    expect((await getBalance(ws.id, at('2026-11-03T00:00:00Z'))).byBucket.bonus).toBe(PLANS.brand_pro.monthlyCredits);
  });

  it('rejects claims with too few posts', () => {
    expect(() => parseClaim({ platform: 'tiktok', metric: 'views', beforeAverage: 1, afterAverage: 2, postsCounted: 5 })).toThrow(/at least 12/);
  });
});

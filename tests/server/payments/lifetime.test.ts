import { NextRequest } from 'next/server';
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { POST as createPayment } from '../../../app/api/app/payments/route';
import { POST as reopenCheckout } from '../../../app/api/app/payments/[paymentId]/checkout/route';
import type { PlanId } from '../../../src/config/plans';
import { prisma } from '../../../src/lib/db';
import { signSessionToken } from '../../../src/lib/studio-auth';
import { businessMetrics } from '../../../src/server/admin/metrics';
import { getBalance } from '../../../src/server/credits/ledger';
import { withSerializable } from '../../../src/server/db/transaction';
import { runBillingDaily } from '../../../src/server/lifecycle/billingDaily';
import { buildMe } from '../../../src/server/me';
import { toPaymentDto } from '../../../src/server/payments/dto';
import { markPaidAndFulfil } from '../../../src/server/payments/fulfill';
import { createLifetimePayment, createSubscriptionPayment, createTopupPayment, describePaymentItem } from '../../../src/server/payments/payments';
import { activate, createPendingSubscription, getActiveSubscription } from '../../../src/server/subscriptions/subscriptions';
import { at, createTestWorkspace, resetBusinessTables } from '../../helpers/db';

beforeEach(async () => {
  vi.spyOn(console, 'log').mockImplementation(() => undefined);
  vi.stubEnv('NEXT5_MOCK_PAYMENTS', 'true');
  vi.stubEnv('NEXT5_BUSINESS_ENABLED', 'true');
  await resetBusinessTables();
});
afterAll(async () => {
  vi.unstubAllEnvs();
  await prisma.$disconnect();
});

type Ws = Awaited<ReturnType<typeof createTestWorkspace>>;
/** Confirms a payment at a simulated date, whatever the real date is. */
const pay = async (payment: { id: string; amountUsdCents: number | null }, now = PAID_AT) => {
  await prisma.payment.update({ where: { id: payment.id }, data: { expiresAt: now } });
  return markPaidAndFulfil(payment.id, payment.amountUsdCents ?? 0, now);
};
const ownerOf = (ws: Ws) => ({ userId: ws.ownerUserId, workspaceId: ws.id });
const PAID_AT = at('2027-01-10T10:00:00Z');

const buyLifetime = async (ws: Ws, now = PAID_AT) => {
  const payment = await createLifetimePayment(ownerOf(ws));
  return { payment, result: await pay(payment, now) };
};

const startPlan = (ws: Ws, planId: PlanId, termMonths: 1 | 12, paidAt: Date) =>
  withSerializable(async (tx) => activate(tx, (await createPendingSubscription(tx, { workspaceId: ws.id, planId, termMonths })).id, paidAt));

const post = async (ws: Ws, body: Record<string, unknown>) => {
  const user = await prisma.user.findUniqueOrThrow({ where: { id: ws.ownerUserId } });
  const token = signSessionToken(user.id, user.email);
  const req = (url: string, json: unknown) =>
    new NextRequest(`http://localhost${url}`, { method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: JSON.stringify(json) });
  const reopen = typeof body.reopen === 'string' ? body.reopen : null;
  const res = reopen
    ? await reopenCheckout(req(`/api/app/payments/${reopen}/checkout`, {}), { params: Promise.resolve({ paymentId: reopen }) })
    : await createPayment(req('/api/app/payments', body), { params: Promise.resolve({}) });
  return { status: res.status, body: JSON.stringify(await res.json()) };
};

describe('Lifetime access and credits', () => {
  it('has no end date, adds 30 credits for 12 months, and a repeated payment event adds nothing', async () => {
    const ws = await createTestWorkspace('brand');
    const { payment } = await buyLifetime(ws);
    expect(payment.amountUsdCents).toBe(9_900);
    expect(describePaymentItem(payment)).toBe('Lifetime');
    expect((await markPaidAndFulfil(payment.id, 9_900, PAID_AT)).outcome).toBe('duplicate');

    const sub = await getActiveSubscription(ws.id, PAID_AT);
    expect(sub).toMatchObject({ planId: 'brand_lifetime', status: 'active', endsAt: null, nextGrantAt: null, grantsIssued: 1 });
    const balance = await getBalance(ws.id, PAID_AT);
    expect(balance.total).toBe(30);
    expect(balance.nextExpiry?.at).toEqual(at('2028-01-10T10:00:00Z'));
  });

  it('two payment events at the same moment add 30 credits once', async () => {
    const ws = await createTestWorkspace('brand');
    const payment = await createLifetimePayment(ownerOf(ws));
    await prisma.payment.update({ where: { id: payment.id }, data: { expiresAt: PAID_AT } });
    await Promise.allSettled([markPaidAndFulfil(payment.id, 9_900, PAID_AT), markPaidAndFulfil(payment.id, 9_900, PAID_AT)]);
    expect((await getBalance(ws.id, PAID_AT)).total).toBe(30);
  });

  it('stays active after the daily job for years, with no new credits and no plan email', async () => {
    const ws = await createTestWorkspace('brand');
    await buyLifetime(ws);
    for (const day of ['2027-01-11', '2027-02-10', '2028-01-04', '2028-01-10', '2030-06-01']) {
      const summary = await runBillingDaily(at(`${day}T12:00:00Z`));
      expect(summary).toMatchObject({ grants: 0, expiredSubscriptions: 0, renewalReminders: 0 });
    }
    expect((await getActiveSubscription(ws.id, at('2030-06-01T12:00:00Z')))?.planId).toBe('brand_lifetime');
    expect(await prisma.creditLedger.count({ where: { workspaceId: ws.id, reason: 'plan_grant', grantId: null, delta: { gt: 0 } } })).toBe(1);
    expect(await prisma.emailLog.count({ where: { template: { in: ['credits_granted', 'renewal_7d', 'renewal_1d', 'plan_ended'] } } })).toBe(0);
  });

  it('counts in admin metrics, and a pending Lifetime does not', async () => {
    const [paid, pending] = [await createTestWorkspace('brand'), await createTestWorkspace('brand')];
    await buyLifetime(paid);
    await createLifetimePayment(ownerOf(pending));
    expect((await businessMetrics(30, at('2027-01-20T00:00:00Z'))).activePlans).toEqual({ brand_lifetime: 1 });
    expect(await getActiveSubscription(pending.id, PAID_AT)).toBeNull();
  });
});

describe('Lifetime beside another plan', () => {
  it('a yearly Growth keeps its 120 credits a month', async () => {
    const ws = await createTestWorkspace('brand');
    await startPlan(ws, 'brand_pro', 12, at('2026-12-27T00:00:00Z'));
    expect((await runBillingDaily(at('2027-01-27T01:00:00Z'))).grants).toBe(1);
    expect((await getBalance(ws.id, at('2027-01-27T02:00:00Z'))).total).toBe(120);
  });

  it('a late Lifetime payment waits for the running plan, then starts with its 30 credits', async () => {
    const ws = await createTestWorkspace('brand');
    const growth = await startPlan(ws, 'brand_pro', 1, at('2027-01-01T00:00:00Z'));
    await buyLifetime(ws);
    expect((await prisma.subscription.findUniqueOrThrow({ where: { id: growth.id } })).status).toBe('active');
    expect((await getBalance(ws.id, PAID_AT)).total).toBe(120);

    await runBillingDaily(at('2027-02-01T01:00:00Z'));
    expect((await getActiveSubscription(ws.id, at('2027-02-01T02:00:00Z')))?.planId).toBe('brand_lifetime');
    expect((await getBalance(ws.id, at('2027-02-01T02:00:00Z'))).total).toBe(30);
  });

  it('an old checkout paid after Lifetime never replaces it or adds credits', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const ws = await createTestWorkspace('brand');
    await buyLifetime(ws);
    const second = await createLifetimePayment(ownerOf(ws));
    const old = await createSubscriptionPayment(ownerOf(ws), { planId: 'brand_pro', termMonths: 1 });
    await pay(second);
    await pay(old);
    expect((await getActiveSubscription(ws.id, PAID_AT))?.planId).toBe('brand_lifetime');
    expect((await getBalance(ws.id, PAID_AT)).total).toBe(30);
    expect(error).toHaveBeenCalledTimes(2);
    error.mockRestore();
  });
});

describe('checkout route', () => {
  it('sells Lifetime at $99 whatever the client sends, and top-ups on Free', async () => {
    const ws = await createTestWorkspace('brand');
    const res = await post(ws, { purpose: 'subscription', planId: 'brand_lifetime', termMonths: 12 });
    expect(res.status).toBe(201);
    expect(res.body).toContain('"amountUsdCents":9900');
    expect((await post(ws, { purpose: 'topup', topupId: 'topup_10', product: 'brand' })).status).toBe(201);
  });

  it.each(['brand_starter', 'brand_pro', 'brand_agency', 'shop_pro', 'nope', ''])('refuses plan "%s"', async (planId) => {
    const ws = await createTestWorkspace('brand');
    expect(await post(ws, { purpose: 'subscription', planId, termMonths: 1 })).toMatchObject({ status: 400, body: expect.stringContaining('invalid_plan') });
    expect(await prisma.payment.count()).toBe(0);
  });

  it('refuses a second Lifetime, new or reopened, and still sells top-ups', async () => {
    const ws = await createTestWorkspace('brand');
    const pending = await createLifetimePayment(ownerOf(ws));
    await buyLifetime(ws, new Date());
    expect(await post(ws, { purpose: 'subscription', planId: 'brand_lifetime' })).toMatchObject({ status: 409, body: expect.stringContaining('already_lifetime') });
    expect(await post(ws, { reopen: pending.id })).toMatchObject({ status: 409, body: expect.stringContaining('already_lifetime') });
    expect((await post(ws, { purpose: 'topup', topupId: 'topup_30', product: 'brand' })).status).toBe(201);
  });

  it('refuses Lifetime while an older plan runs, and an old plan reopened', async () => {
    const ws = await createTestWorkspace('brand');
    const old = await createSubscriptionPayment(ownerOf(ws), { planId: 'brand_pro', termMonths: 1 });
    expect(await post(ws, { reopen: old.id })).toMatchObject({ status: 400, body: expect.stringContaining('invalid_plan') });
    await startPlan(ws, 'brand_pro', 12, new Date());
    expect(await post(ws, { purpose: 'subscription', planId: 'brand_lifetime' })).toMatchObject({ status: 409, body: expect.stringContaining('plan_active') });
  });
});

describe('unpaid payments in Billing', () => {
  it('an old plan is no longer on sale; Lifetime and top-ups are', async () => {
    const ws = await createTestWorkspace('brand');
    const old = await createSubscriptionPayment(ownerOf(ws), { planId: 'brand_pro', termMonths: 1 });
    expect(toPaymentDto(old).onSale).toBe(false);
    expect(toPaymentDto(await createLifetimePayment(ownerOf(ws))).onSale).toBe(true);
    expect(toPaymentDto(await createTopupPayment(ownerOf(ws), 'topup_10')).onSale).toBe(true);
  });
});

describe('low-credit notice', () => {
  const banners = async (ws: Ws, now: Date) => (await buildMe(ws.ownerUserId, 'brand', now)).banners;

  it('shows at 3 credits left on Lifetime, not at 4', async () => {
    const ws = await createTestWorkspace('brand');
    await buyLifetime(ws);
    const { id: grantId } = await prisma.creditLedger.findFirstOrThrow({ where: { workspaceId: ws.id, reason: 'plan_grant' } });
    const spend = (delta: number) => prisma.creditLedger.create({ data: { workspaceId: ws.id, delta, bucket: 'plan', reason: 'admin_adjust', grantId, refType: 'test', refId: `spend${delta}` } });
    await spend(-26);
    expect(await banners(ws, PAID_AT)).toEqual([]);
    await spend(-1);
    expect(await banners(ws, PAID_AT)).toEqual([{ type: 'low_credits', remaining: 3 }]);
  });

  it('counts top-ups, and stays quiet on a new Free account', async () => {
    const ws = await createTestWorkspace('brand');
    expect(await banners(ws, PAID_AT)).toEqual([]);
    const topup = await createTopupPayment(ownerOf(ws), 'topup_10');
    await pay(topup);
    expect((await buildMe(ws.ownerUserId, 'brand', PAID_AT)).plan).toMatchObject({ id: 'none', name: 'Free', postKit: false });
  });
});

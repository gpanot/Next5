// server-only — never import from a 'use client' file.
// Spec: docs/business-studios/02-architecture.md §8.

import type { Prisma, Subscription } from '@prisma/client';
import { PLANS, isPlanId, type PlanId, type TermMonths } from '../../config/plans';
import { addMonths, formatShortDate } from '../../lib/dates';
import { prisma } from '../../lib/db';
import { grant } from '../credits/ledger';
import type { Tx } from '../db/transaction';
import { HttpError } from '../http';

/** A Lifetime subscription has no term: 0 months, and no end date once active. */
export const LIFETIME_TERM = 0;

/** Not ended at `now`. Lifetime never ends: its `endsAt` is empty. Use it with status 'active' (a pending row has no end date either). */
export const notEndedAt = (now: Date): Prisma.SubscriptionWhereInput => ({ OR: [{ endsAt: null }, { endsAt: { gt: now } }] });

const isLifetime = (sub: Pick<Subscription, 'planId'>): boolean => isPlanId(sub.planId) && Boolean(PLANS[sub.planId].oneTime);

export const createPendingSubscription = async (
  tx: Tx,
  input: { workspaceId: string; planId: PlanId; termMonths: TermMonths | typeof LIFETIME_TERM; paymentId?: string },
): Promise<Subscription> =>
  tx.subscription.create({
    data: {
      workspaceId: input.workspaceId,
      planId: input.planId,
      termMonths: input.termMonths,
      status: 'pending',
      paymentId: input.paymentId ?? null,
    },
  });

/** The subscription covering `now` (active, started, not ended), if any. */
export const getActiveSubscription = async (
  workspaceId: string,
  now: Date = new Date(),
  db: Tx = prisma,
): Promise<Subscription | null> =>
  db.subscription.findFirst({
    where: { workspaceId, status: 'active', startsAt: { lte: now }, ...notEndedAt(now) },
    orderBy: { startsAt: 'desc' },
  });

/** A paid renewal that starts after the current one ends. */
export const getQueuedRenewal = async (
  workspaceId: string,
  now: Date = new Date(),
  db: Tx = prisma,
): Promise<Subscription | null> =>
  db.subscription.findFirst({
    where: { workspaceId, status: 'active', startsAt: { gt: now } },
    orderBy: { startsAt: 'asc' },
  });

/**
 * Activates a paid subscription (idempotent).
 * - Same plan as the current one → queued renewal starting when the current one ends.
 * - Lifetime while a monthly plan runs → starts when that plan ends, so nothing already paid is lost.
 * - Different plan (upgrade/downgrade) → starts now; the current one is cancelled (no proration).
 * - Anything while Lifetime is active → not activated: Lifetime is never replaced. Checkout refuses this, so only an
 *   old checkout page paid late gets here, and that payment must be refunded by hand.
 */
export const activate = async (tx: Tx, subscriptionId: string, paidAt: Date): Promise<Subscription> => {
  const sub = await tx.subscription.findUniqueOrThrow({ where: { id: subscriptionId } });
  if (sub.status !== 'pending') return sub;

  const current = await latestActive(tx, sub.workspaceId, paidAt, sub.id);
  if (current && isLifetime(current)) {
    console.error(`[subscriptions] payment ${sub.paymentId ?? 'none'} paid while Lifetime is active: refund it`);
    return tx.subscription.update({ where: { id: sub.id }, data: { status: 'cancelled', endsAt: paidAt } });
  }
  let startsAt = paidAt;
  if (current?.endsAt && (current.planId === sub.planId || isLifetime(sub))) {
    startsAt = current.endsAt;
  } else if (current) {
    await tx.subscription.updateMany({
      where: { workspaceId: sub.workspaceId, status: 'active', id: { not: sub.id } },
      data: { status: 'cancelled', endsAt: paidAt },
    });
  }

  const activated = await tx.subscription.update({
    where: { id: sub.id },
    data: {
      status: 'active',
      startsAt,
      endsAt: isLifetime(sub) ? null : addMonths(startsAt, sub.termMonths),
      nextGrantAt: startsAt,
    },
  });
  await issueGrantsFor(tx, activated, paidAt);
  return tx.subscription.findUniqueOrThrow({ where: { id: sub.id } });
};

/** The active subscription that ends last (current or queued; Lifetime first), excluding `excludeId`. */
const latestActive = async (tx: Tx, workspaceId: string, now: Date, excludeId?: string) =>
  tx.subscription.findFirst({
    where: { workspaceId, status: 'active', ...notEndedAt(now), ...(excludeId ? { id: { not: excludeId } } : {}) },
    orderBy: { endsAt: { sort: 'desc', nulls: 'first' } },
  });

/** Lifetime: the included credits, once, when it starts. Clearing `nextGrantAt` keeps the monthly job away from it. */
const issueIncludedCredits = async (tx: Tx, sub: Subscription, now: Date): Promise<number> => {
  const included = isPlanId(sub.planId) ? PLANS[sub.planId].oneTime : undefined;
  if (!included || !sub.nextGrantAt || sub.nextGrantAt > now || sub.grantsIssued > 0) return 0;
  await grant(tx, {
    workspaceId: sub.workspaceId,
    bucket: 'plan',
    amount: included.includedCredits,
    reason: 'plan_grant',
    refType: 'subscription',
    refId: `${sub.id}:0`,
    expiresAt: addMonths(sub.nextGrantAt, included.validityMonths),
  });
  await tx.subscription.update({ where: { id: sub.id }, data: { grantsIssued: 1, nextGrantAt: null } });
  return 1;
};

/** Issues every monthly grant that is due for one subscription (catches up missed months). */
const issueGrantsFor = async (tx: Tx, sub: Subscription, now: Date): Promise<number> => {
  if (!isPlanId(sub.planId)) return 0;
  if (isLifetime(sub)) return issueIncludedCredits(tx, sub, now);
  const plan = PLANS[sub.planId];
  let issued = 0;
  let next = sub.nextGrantAt;
  let count = sub.grantsIssued;

  while (next && next <= now && count < sub.termMonths) {
    await grant(tx, {
      workspaceId: sub.workspaceId,
      bucket: 'plan',
      amount: plan.monthlyCredits,
      reason: 'plan_grant',
      refType: 'subscription',
      refId: `${sub.id}:${count}`,
      expiresAt: addMonths(next, 1),
    });
    count += 1;
    issued += 1;
    next = addMonths(next, 1);
  }

  if (issued > 0) {
    await tx.subscription.update({
      where: { id: sub.id },
      data: { grantsIssued: count, nextGrantAt: count < sub.termMonths ? next : null },
    });
  }
  return issued;
};

/** Billing cron: issue due grants for all active subscriptions (monthly plans, and a Lifetime that was queued behind one). Returns grants issued. */
export const issueDueGrants = async (tx: Tx, now: Date): Promise<number> => {
  const due = await tx.subscription.findMany({
    where: { status: 'active', nextGrantAt: { lte: now } },
  });
  let total = 0;
  for (const sub of due) total += await issueGrantsFor(tx, sub, now);
  return total;
};

/** Billing cron: mark subscriptions past their end date as expired. Returns how many. */
export const expireEnded = async (tx: Tx, now: Date): Promise<number> => {
  const result = await tx.subscription.updateMany({
    where: { status: 'active', endsAt: { lte: now } },
    data: { status: 'expired' },
  });
  return result.count;
};

/**
 * Refuses a plan checkout that must not be paid: a plan no longer sold, a second Lifetime, or Lifetime while an older
 * plan still runs. Called when a payment is created and again when a pending one is reopened.
 */
export const assertCanBuyPlan = async (workspaceId: string, planId: string, now = new Date()): Promise<void> => {
  if (!isPlanId(planId) || !PLANS[planId].sold) throw new HttpError(400, 'invalid_plan', 'This plan is no longer sold. Lifetime is the plan you can buy.');
  const current = await latestActive(prisma, workspaceId, now);
  if (!current) return;
  if (isLifetime(current)) throw new HttpError(409, 'already_lifetime', 'You already have Lifetime. Need more credits? Buy a top-up.');
  const until = current.endsAt ? ` until ${formatShortDate(current.endsAt)}` : '';
  throw new HttpError(409, 'plan_active', `Your current plan runs${until}. You can buy Lifetime after that.`);
};

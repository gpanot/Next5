// server-only — never import from a 'use client' file.
// Spec: docs/business-studios/02-architecture.md §7 (mock provider — decision D7).

import { Prisma, type Payment } from '@prisma/client';
import { LIFETIME, PLANS, TOPUPS, getTermPriceUsdCents, termLabel, type PlanId, type TermMonths, type TopupId } from '../../config/plans';
import { prisma } from '../../lib/db';
import { withSerializable } from '../db/transaction';
import { HttpError } from '../http';
import { LIFETIME_TERM, createPendingSubscription } from '../subscriptions/subscriptions';
import { CARD_TTL_MS, currentPaymentProvider, REQUEST_TTL_MS } from './mockProvider';
import { createReference } from './reference';

export const PAYMENT_TTL_MS = 30 * 60 * 1000;

type Owner = { userId: string; workspaceId: string };

const createPaymentRow = async (
  tx: Prisma.TransactionClient,
  data: Omit<Prisma.PaymentUncheckedCreateInput, 'reference' | 'expiresAt' | 'provider' | 'amountVnd'>,
): Promise<Payment> => {
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const reference = createReference();
    const taken = await tx.payment.findUnique({ where: { reference }, select: { id: true } });
    if (taken) continue;
    const provider = currentPaymentProvider();
    const ttl = provider === 'request' ? REQUEST_TTL_MS : provider === 'stripe' ? CARD_TTL_MS : PAYMENT_TTL_MS;
    // amount_vnd is a legacy NOT NULL column: payments are in USD only (amountUsdCents).
    return tx.payment.create({ data: { ...data, amountVnd: 0, reference, provider, expiresAt: new Date(Date.now() + ttl) } });
  }
  throw new Error('Could not allocate a unique payment reference');
};

/** A monthly or yearly plan. No longer sold: kept for subscriptions already paid and their tests. */
export const createSubscriptionPayment = async (
  owner: Owner,
  input: { planId: PlanId; termMonths: TermMonths },
): Promise<Payment> => createPlanPayment(owner, { ...input, itemId: `${input.planId}:${input.termMonths}`, amountUsdCents: getTermPriceUsdCents(input.planId, input.termMonths) });

/** Lifetime: one payment, no term. */
export const createLifetimePayment = async (owner: Owner): Promise<Payment> =>
  createPlanPayment(owner, { planId: 'brand_lifetime', termMonths: LIFETIME_TERM, itemId: 'brand_lifetime', amountUsdCents: LIFETIME.usdCents });

type PlanPaymentInput = { planId: PlanId; termMonths: TermMonths | typeof LIFETIME_TERM; itemId: string; amountUsdCents: number };

const createPlanPayment = async (owner: Owner, { planId, termMonths, itemId, amountUsdCents }: PlanPaymentInput): Promise<Payment> =>
  withSerializable(async (tx) => {
    const sub = await createPendingSubscription(tx, { workspaceId: owner.workspaceId, planId, termMonths });
    const payment = await createPaymentRow(tx, {
      userId: owner.userId,
      workspaceId: owner.workspaceId,
      purpose: 'subscription',
      itemId,
      amountUsdCents,
    });
    await tx.subscription.update({ where: { id: sub.id }, data: { paymentId: payment.id } });
    return payment;
  });

export const createTopupPayment = async (owner: Owner, topupId: TopupId): Promise<Payment> =>
  withSerializable((tx) =>
    createPaymentRow(tx, {
      userId: owner.userId,
      workspaceId: owner.workspaceId,
      purpose: 'topup',
      itemId: topupId,
      amountUsdCents: TOPUPS[topupId].usdCents,
    }),
  );

/** Loads a payment the user owns; marks it expired when its payment window has passed. */
export const getPaymentForUser = async (paymentId: string, userId: string, now = new Date()): Promise<Payment> => {
  const payment = await prisma.payment.findFirst({ where: { id: paymentId, userId } });
  if (!payment) throw new HttpError(404, 'payment_not_found', 'Payment not found.');
  if (payment.state === 'pending' && payment.expiresAt <= now) {
    return prisma.payment.update({ where: { id: payment.id }, data: { state: 'expired' } });
  }
  return payment;
};

export const listPaymentsForWorkspace = async (workspaceId: string, take = 50): Promise<Payment[]> =>
  prisma.payment.findMany({ where: { workspaceId }, orderBy: { createdAt: 'desc' }, take });

/** Human label for a payment line item, e.g. "Lifetime", "Brand Growth · Yearly" or "30 credits top-up". */
export const describePaymentItem = (payment: Pick<Payment, 'purpose' | 'itemId'>): string => {
  if (payment.purpose === 'topup' && payment.itemId in TOPUPS) {
    return `${TOPUPS[payment.itemId as TopupId].credits} credits top-up`;
  }
  const [planId, term] = payment.itemId.split(':');
  if (planId && planId in PLANS) {
    const plan = PLANS[planId as PlanId];
    if (plan.oneTime) return plan.name;
    const product = plan.product === 'brand' ? 'Brand' : 'Shop';
    return `${product} ${plan.name}${plan.perSeat ? ' · 1 seat' : ''} · ${termLabel(Number(term))}`;
  }
  return payment.purpose === 'consumer_booking' ? 'Next5 Photos shoot' : payment.itemId;
};

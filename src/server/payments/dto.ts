// server-only — never import from a 'use client' file.

import type { Payment } from '@prisma/client';
import { PLANS, isPlanId } from '../../config/plans';
import type { PaymentDto } from '../../types/business/payments';
import { isMockPaymentsEnabled } from './mockProvider';
import { describePaymentItem } from './payments';

const isOnSale = ({ purpose, itemId }: Payment): boolean => {
  if (purpose !== 'subscription') return true;
  const planId = itemId.split(':')[0] ?? '';
  return isPlanId(planId) && PLANS[planId].sold;
};

export const toPaymentDto = (payment: Payment): PaymentDto => ({
  id: payment.id,
  purpose: payment.purpose,
  state: payment.state,
  itemLabel: describePaymentItem(payment),
  reference: payment.reference,
  amountUsdCents: payment.amountUsdCents,
  expiresAt: payment.expiresAt.toISOString(),
  paidAt: payment.paidAt?.toISOString() ?? null,
  createdAt: payment.createdAt.toISOString(),
  isRequest: payment.provider === 'request',
  isCard: payment.provider === 'stripe',
  canSimulate: payment.provider === 'mock' && isMockPaymentsEnabled(),
  onSale: isOnSale(payment),
});

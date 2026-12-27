// server-only — never import from a 'use client' file.

import type { Payment } from '@prisma/client';
import type { PaymentDto } from '../../types/business/payments';
import { isMockPaymentsEnabled } from './mockProvider';
import { describePaymentItem } from './payments';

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
});

import { prisma } from '../../../../../../../src/lib/db';
import { adminRoute, audit, json } from '../../../../../../../src/server/admin/route';
import { HttpError } from '../../../../../../../src/server/http';
import { markPaidAndFulfil } from '../../../../../../../src/server/payments/fulfill';

type Ctx = RouteContext<'/api/admin/business/payments/[paymentId]/mark-paid'>;

/** POST — confirm a payment manually. Fulfils exactly once. */
export const POST = adminRoute<Ctx>(async (_req, ctx) => {
  const { paymentId } = await ctx.params;
  const payment = await prisma.payment.findUnique({ where: { id: paymentId } });
  if (!payment) throw new HttpError(404, 'payment_not_found', 'Payment not found.');
  // Manual confirmation ignores the expiry window — the admin checked the payment.
  // Early-access requests start the plan on the day they are activated.
  const now = payment.provider === 'request' ? new Date() : new Date(Math.min(Date.now(), payment.expiresAt.getTime()));
  const result = await markPaidAndFulfil(payment.id, payment.amountUsdCents ?? 0, now);
  await audit('mark_paid', 'payment', payment.id, { outcome: result.outcome, amountUsdCents: payment.amountUsdCents });
  return json({ outcome: result.outcome, state: result.payment.state });
});

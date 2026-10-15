import prisma from '@/lib/db';
import { getRazorpay } from '@/lib/razorpay';
import { reserveStock, SoldOutError } from '@/lib/stock-reservation';
import { ORDER_KIND, ensureVaultItems } from '@/lib/vault-items';

/**
 * Called when Razorpay reports a captured payment (from /api/payments/verify and the webhook).
 *
 *  - CONFIRMED          order confirmed (stock was already reserved when the order was created;
 *                       if the hold had lapsed we re-reserve it here)
 *  - ALREADY_CAPTURED   another request got here first — nothing to do
 *  - SOLD_OUT_REFUNDED  the customer paid after their hold expired and the item is gone, so the
 *                       order is cancelled and the payment refunded automatically
 */
export type CaptureOutcome = 'CONFIRMED' | 'ALREADY_CAPTURED' | 'SOLD_OUT_REFUNDED';

export const REFUND_PENDING = 'SOLD_OUT_REFUND_PENDING';
const REFUND_DONE = 'Item sold out — refunded automatically';

export async function confirmCapturedPayment(args: {
  paymentId: string; // our Payment.id
  orderId: string;
  razorpayPaymentId: string;
  method?: string | null;
}): Promise<CaptureOutcome> {
  const { paymentId, orderId, razorpayPaymentId, method } = args;

  try {
    const confirmed = await prisma.$transaction(async (tx) => {
      // Only an unpaid/failed payment can be captured (never re-capture a refunded one)
      const claimed = await tx.payment.updateMany({
        where: { id: paymentId, status: { in: ['UNPAID', 'FAILED'] } },
        data: {
          status: 'CAPTURED',
          razorpayPaymentId,
          method: method || 'online',
          capturedAt: new Date(),
          failedAt: null,
          failureReason: null,
        },
      });
      if (claimed.count === 0) return false;

      const order = await tx.order.findUnique({ where: { id: orderId }, include: { items: true } });
      if (!order) throw new Error(`Order ${orderId} not found while confirming payment`);

      // A vault delivery ships items that were paid for (and taken from stock) earlier: no stock to take now
      const isDelivery = order.kind === ORDER_KIND.DELIVERY;

      if (!order.stockReserved && !isDelivery) {
        // The hold lapsed (or this is a pre-reservation order) — take the stock now, or fail as sold out
        await reserveStock(
          tx,
          order.items.map((i) => ({ productId: i.productId, variantId: i.variantId, quantity: i.quantity, name: i.name }))
        );
      }

      await tx.order.update({
        where: { id: orderId },
        data: { status: 'CONFIRMED', stockReserved: !isDelivery },
      });
      // A paid vault purchase puts its items into the customer's vault
      if (order.kind === ORDER_KIND.VAULT) await ensureVaultItems(tx, orderId);
      return true;
    }, { maxWait: 10000, timeout: 30000 });

    return confirmed ? 'CONFIRMED' : 'ALREADY_CAPTURED';
  } catch (error) {
    if (!(error instanceof SoldOutError)) throw error;
    // The transaction rolled back, so the payment is still UNPAID/FAILED here
    return refundSoldOutPayment({ paymentId, orderId, razorpayPaymentId, method });
  }
}

async function refundSoldOutPayment(args: {
  paymentId: string;
  orderId: string;
  razorpayPaymentId: string;
  method?: string | null;
}): Promise<CaptureOutcome> {
  const { paymentId, orderId, razorpayPaymentId, method } = args;

  // Claim the refund so verify + webhook can't both issue one
  const claimed = await prisma.$transaction(async (tx) => {
    const payment = await tx.payment.updateMany({
      where: { id: paymentId, status: { in: ['UNPAID', 'FAILED'] } },
      data: {
        status: 'CAPTURED',
        razorpayPaymentId,
        method: method || 'online',
        capturedAt: new Date(),
        failedAt: null,
        failureReason: REFUND_PENDING,
      },
    });
    if (payment.count === 0) return false;
    await tx.order.update({ where: { id: orderId }, data: { status: 'CANCELLED', stockReserved: false } });
    return true;
  });
  if (!claimed) return 'ALREADY_CAPTURED';

  await issueRefund(paymentId);
  return 'SOLD_OUT_REFUNDED';
}

/**
 * Refund a payment in full through Razorpay and email the customer. Safe to call again for the
 * same payment: it checks Razorpay first and never refunds twice.
 */
export async function issueRefund(paymentId: string): Promise<boolean> {
  const payment = await prisma.payment.findUnique({
    where: { id: paymentId },
    include: { order: { include: { items: true } } },
  });
  if (!payment || !payment.razorpayPaymentId) return false;

  try {
    const razorpay = getRazorpay();
    const remote: any = await razorpay.payments.fetch(payment.razorpayPaymentId);
    const alreadyRefunded = Number(remote.amount_refunded || 0) >= Number(remote.amount || 0) && Number(remote.amount || 0) > 0;

    if (!alreadyRefunded) {
      await razorpay.payments.refund(payment.razorpayPaymentId, {
        amount: payment.amountPaise,
        speed: 'normal',
        notes: { reason: 'Item sold out', orderNumber: payment.order.orderNumber },
      });
    }

    // The refund.* webhook fills in the Refund record and final status; just clear the pending marker
    await prisma.payment.updateMany({
      where: { id: paymentId, failureReason: REFUND_PENDING },
      data: { failureReason: REFUND_DONE },
    });

    if (payment.order.customerEmail && !alreadyRefunded) {
      const { sendOrderRefundedEmail } = await import('@/lib/email');
      await sendOrderRefundedEmail(payment.order.customerEmail, {
        orderNumber: payment.order.orderNumber,
        customerName: payment.order.customerName,
        amount: payment.amount,
        itemNames: payment.order.items.map((i) => i.name),
      }).catch(console.error);
    }
    return true;
  } catch (error) {
    // Left as REFUND_PENDING so the scheduled job retries it
    console.error(`Automatic refund failed for payment ${paymentId} (order ${payment.order.orderNumber}):`, error);
    return false;
  }
}

/** Retry sold-out refunds that didn't go through the first time (run by the scheduled job). */
export async function retryPendingRefunds(): Promise<number> {
  const pending = await prisma.payment.findMany({
    where: {
      status: 'CAPTURED',
      failureReason: REFUND_PENDING,
      capturedAt: { lt: new Date(Date.now() - 5 * 60 * 1000) },
    },
    select: { id: true },
    take: 25,
  });
  let done = 0;
  for (const { id } of pending) {
    if (await issueRefund(id)) done++;
  }
  return done;
}

import { Prisma } from '@prisma/client';
import prisma from '@/lib/db';
import { ORDER_KIND, releaseDeliveryItems } from '@/lib/vault-items';

/**
 * Stock reservation for prepaid (online) orders.
 *
 * Stock is deducted atomically when the order is created and held for HOLD_MINUTES while the
 * customer pays. If payment doesn't happen, the hold is released and the order is cancelled.
 * `Order.stockReserved` is true while stock is deducted for that order, so every release is
 * idempotent (the flag is flipped with a conditional update before stock is given back).
 */

export const HOLD_MINUTES = 8;

type Tx = Prisma.TransactionClient;

export interface ReservableItem {
  productId: string;
  variantId?: string | null;
  quantity: number;
  name: string;
}

export class SoldOutError extends Error {
  itemName: string;
  constructor(itemName: string) {
    super('SOLD_OUT');
    this.itemName = itemName;
  }
}

// Always touch rows in the same order so two concurrent checkouts can't deadlock each other
const byProduct = <T extends { productId: string; variantId?: string | null }>(a: T, b: T) =>
  a.productId === b.productId
    ? (a.variantId || '').localeCompare(b.variantId || '')
    : a.productId.localeCompare(b.productId);

/**
 * Take stock for an order. Each decrement is conditional on enough stock remaining, so for the
 * last piece exactly one concurrent buyer succeeds. Throws SoldOutError (caller's transaction
 * rolls back, undoing any earlier items).
 */
export async function reserveStock(tx: Tx, items: ReservableItem[]) {
  for (const item of [...items].sort(byProduct)) {
    const product = await tx.product.updateMany({
      where: { id: item.productId, isActive: true, deletedAt: null, stock: { gte: item.quantity } },
      data: { stock: { decrement: item.quantity } },
    });
    if (product.count === 0) throw new SoldOutError(item.name);

    if (item.variantId) {
      const variant = await tx.productVariant.updateMany({
        where: { id: item.variantId, productId: item.productId, stock: { gte: item.quantity } },
        data: { stock: { decrement: item.quantity } },
      });
      if (variant.count === 0) throw new SoldOutError(item.name);
    }
  }
}

/** Give an order's stock back — only if it is currently reserved. Returns true if stock was released. */
export async function releaseStock(tx: Tx, orderId: string): Promise<boolean> {
  const flipped = await tx.order.updateMany({
    where: { id: orderId, stockReserved: true },
    data: { stockReserved: false },
  });
  if (flipped.count === 0) return false;

  const items = await tx.orderItem.findMany({ where: { orderId } });
  for (const item of [...items].sort(byProduct)) {
    await tx.product.updateMany({
      where: { id: item.productId },
      data: { stock: { increment: item.quantity } },
    });
    if (item.variantId) {
      await tx.productVariant.updateMany({
        where: { id: item.variantId },
        data: { stock: { increment: item.quantity } },
      });
    }
  }
  return true;
}

/**
 * Cancel an order that has not been paid: mark it cancelled, release its stock and give back the
 * coupon use. Does nothing if the payment was captured (or the order already moved on).
 * Returns true if the order was cancelled by this call.
 */
export async function cancelUnpaidOrder(orderId: string, reason: string): Promise<boolean> {
  try {
    return await prisma.$transaction(async (tx) => {
      const order = await tx.order.findUnique({ where: { id: orderId }, select: { status: true, kind: true } });
      if (!order || order.status !== 'PENDING_PAYMENT') return false;

      // Conditional on the payment not being captured: a concurrent capture wins and we back off
      const payment = await tx.payment.updateMany({
        where: { orderId, status: { in: ['UNPAID', 'FAILED'] } },
        data: { status: 'FAILED', failedAt: new Date(), failureReason: reason },
      });
      if (payment.count === 0) return false;

      const cancelled = await tx.order.updateMany({
        where: { id: orderId, status: 'PENDING_PAYMENT' },
        data: { status: 'CANCELLED' },
      });
      if (cancelled.count === 0) throw new Error('ORDER_CHANGED'); // roll back the payment update

      await releaseStock(tx, orderId);
      // A vault delivery that was not paid: its items go back into the vault
      if (order.kind === ORDER_KIND.DELIVERY) await releaseDeliveryItems(tx, orderId);

      const usage = await tx.couponUsage.findUnique({ where: { orderId } });
      if (usage) {
        await tx.couponUsage.delete({ where: { orderId } });
        await tx.coupon.updateMany({
          where: { id: usage.couponId, usedCount: { gt: 0 } },
          data: { usedCount: { decrement: 1 } },
        });
      }
      return true;
    }, { maxWait: 10000, timeout: 30000 });
  } catch (error: any) {
    if (error?.message === 'ORDER_CHANGED') return false;
    throw error;
  }
}

/** Cancel every unpaid order whose hold has run out, returning its stock to the shop. */
export async function releaseExpiredHolds(limit = 50): Promise<number> {
  const expired = await prisma.order.findMany({
    where: {
      status: 'PENDING_PAYMENT',
      stockHeldUntil: { lt: new Date() },
      // orders holding stock, and vault deliveries holding their items
      OR: [{ stockReserved: true }, { kind: ORDER_KIND.DELIVERY }],
    },
    select: { id: true },
    take: limit,
  });

  let released = 0;
  for (const { id } of expired) {
    try {
      if (await cancelUnpaidOrder(id, 'Payment window expired')) released++;
    } catch (error) {
      console.error(`Failed to release expired hold for order ${id}:`, error);
    }
  }
  return released;
}

let lastSweep = 0;

/**
 * Best-effort sweep for customer-facing reads, so a held item reappears soon after its hold
 * expires. Throttled per server instance and never throws.
 */
export async function sweepExpiredHolds() {
  const now = Date.now();
  if (now - lastSweep < 30_000) return;
  lastSweep = now;
  try {
    await releaseExpiredHolds();
  } catch (error) {
    console.error('Failed to sweep expired stock holds:', error);
  }
}

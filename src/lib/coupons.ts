import type { Coupon, Prisma } from '@prisma/client';
import prisma from '@/lib/db';

/**
 * Single source of truth for whether a coupon applies to a cart and what it is worth.
 * Used by /api/coupons/validate (checkout "Apply") and by /api/orders (when the order is placed),
 * so the discount shown at checkout is exactly what is charged.
 */

type Db = Prisma.TransactionClient | typeof prisma;

export interface CouponCartItem {
  productId: string;
  categoryId: string;
  /** selling price per unit */
  price: number;
  /** original (MRP) price per unit */
  mrp: number;
  quantity: number;
}

/** Why a coupon doesn't apply YET and what the customer can do about it (used to nudge them towards an automatic offer) */
export type CouponUnlock =
  | { kind: 'MIN_VALUE'; amount: number; categoryIds: string[] }
  | { kind: 'MIN_ITEMS'; count: number; categoryIds: string[] }
  | { kind: 'CATEGORY'; categoryIds: string[] }
  | { kind: 'LOGIN' };

export type CouponResult =
  | { ok: false; error: string; unlock?: CouponUnlock }
  | { ok: true; coupon: Coupon; discount: number; freeShipping: boolean };

const inr = (n: number) => `₹${n.toLocaleString('en-IN')}`;

const formatWhen = (d: Date) =>
  d.toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true, timeZone: 'Asia/Kolkata' });

/** How many times this customer has already used the coupon (cancelled orders don't count). */
export async function countUserCouponUses(db: Db, couponId: string, userId: string): Promise<number> {
  const usages = await db.couponUsage.findMany({ where: { couponId }, select: { orderId: true } });
  if (usages.length === 0) return 0;
  return db.order.count({
    where: { id: { in: usages.map((u) => u.orderId) }, customerId: userId, status: { not: 'CANCELLED' } },
  });
}

export async function evaluateCoupon(args: {
  code: string;
  items: CouponCartItem[];
  userId?: string | null;
  db?: Db;
  now?: Date;
}): Promise<CouponResult> {
  const db = args.db ?? prisma;
  const now = args.now ?? new Date();

  const coupon = await db.coupon.findUnique({ where: { code: args.code.trim().toUpperCase() } });
  if (!coupon) return { ok: false, error: 'Invalid coupon code' };
  if (!coupon.isActive) return { ok: false, error: 'This coupon is not active right now' };

  if (coupon.startsAt && coupon.startsAt > now) {
    return { ok: false, error: `This coupon isn't active yet. It starts on ${formatWhen(coupon.startsAt)}.` };
  }
  if (coupon.expiry && coupon.expiry < now) return { ok: false, error: 'This coupon has expired' };
  if (coupon.usageLimit && coupon.usedCount >= coupon.usageLimit) {
    return { ok: false, error: 'This coupon has reached its usage limit' };
  }

  // Items the coupon applies to (all items unless it is limited to some categories)
  const eligible = coupon.categoryIds.length > 0
    ? args.items.filter((i) => coupon.categoryIds.includes(i.categoryId))
    : args.items;
  if (eligible.length === 0) {
    return { ok: false, error: 'This coupon is not valid for the items in your cart', unlock: { kind: 'CATEGORY', categoryIds: coupon.categoryIds } };
  }

  const eligibleSubtotal = eligible.reduce((sum, i) => sum + i.price * i.quantity, 0);
  const eligibleCount = eligible.reduce((sum, i) => sum + i.quantity, 0);
  const forWhat = coupon.categoryIds.length > 0 ? ' of eligible items' : '';

  if (coupon.minOrderValue && eligibleSubtotal < coupon.minOrderValue) {
    return {
      ok: false,
      error: `Add ${inr(coupon.minOrderValue - eligibleSubtotal)} more${forWhat} to use this coupon (minimum ${inr(coupon.minOrderValue)}).`,
      unlock: { kind: 'MIN_VALUE', amount: coupon.minOrderValue - eligibleSubtotal, categoryIds: coupon.categoryIds },
    };
  }
  if (coupon.minItems && eligibleCount < coupon.minItems) {
    const more = coupon.minItems - eligibleCount;
    return {
      ok: false,
      error: `Add ${more} more item${more === 1 ? '' : 's'}${coupon.categoryIds.length > 0 ? ' from eligible categories' : ''} to use this coupon (minimum ${coupon.minItems}).`,
      unlock: { kind: 'MIN_ITEMS', count: more, categoryIds: coupon.categoryIds },
    };
  }

  if (coupon.firstOrderOnly || coupon.perUserLimit) {
    if (!args.userId) return { ok: false, error: 'Please log in to use this coupon', unlock: { kind: 'LOGIN' } };

    if (coupon.firstOrderOnly) {
      const orders = await db.order.count({ where: { customerId: args.userId, status: { not: 'CANCELLED' } } });
      if (orders > 0) return { ok: false, error: 'This coupon is only for your first order' };
    }
    if (coupon.perUserLimit) {
      const used = await countUserCouponUses(db, coupon.id, args.userId);
      if (used >= coupon.perUserLimit) {
        return {
          ok: false,
          error: coupon.perUserLimit === 1 ? 'You have already used this coupon' : `You can use this coupon only ${coupon.perUserLimit} times`,
        };
      }
    }
  }

  // Worth of the coupon
  let discount = 0;
  if (coupon.type === 'PERCENTAGE') {
    if (coupon.appliesOn === 'MRP') {
      // "x% off MRP": each item costs the LOWER of its selling price and (100 - x)% of its MRP.
      // Items already priced below that stay at their price (the coupon adds nothing), so a coupon on MRP
      // can never push an item below what the percentage of its MRP allows.
      discount = eligible.reduce((sum, i) => {
        const linePrice = i.price * i.quantity;
        const lineTarget = Math.round((i.mrp * i.quantity * (100 - coupon.discount)) / 100);
        return sum + Math.max(0, linePrice - lineTarget);
      }, 0);
    } else {
      discount = Math.round((eligibleSubtotal * coupon.discount) / 100);
    }
    if (coupon.maxDiscount) discount = Math.min(discount, coupon.maxDiscount);
  } else if (coupon.type === 'FLAT') {
    discount = coupon.discount;
  }
  discount = Math.max(0, Math.min(discount, eligibleSubtotal));

  return { ok: true, coupon, discount, freeShipping: coupon.type === 'FREE_SHIPPING' };
}

/** Where a coupon stands right now, for the admin list. */
export function couponStatus(c: Coupon, now: Date = new Date()): 'Paused' | 'Scheduled' | 'Expired' | 'Used up' | 'Active' {
  if (!c.isActive) return 'Paused';
  if (c.startsAt && c.startsAt > now) return 'Scheduled';
  if (c.expiry && c.expiry < now) return 'Expired';
  if (c.usageLimit && c.usedCount >= c.usageLimit) return 'Used up';
  return 'Active';
}

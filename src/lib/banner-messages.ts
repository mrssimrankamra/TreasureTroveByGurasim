import type { Coupon, Prisma } from '@prisma/client';
import prisma from '@/lib/db';
import { getPromoSettings } from '@/lib/promo-settings';
import { listStoreGiftOffers } from '@/lib/gifts';

/**
 * The messages for the rotating announcement bar at the top of the store.
 * Everything here is switched on/off from the admin:
 *  - first-order discount and free shipping (Coupons → Promo Banner Settings)
 *  - each coupon with "Show in the announcement bar" ticked, while it is live
 *  - each free-gift offer with "Show in the announcement bar" ticked, while it can be given
 */

type Db = Prisma.TransactionClient | typeof prisma;

const inr = (n: number) => `₹${n.toLocaleString('en-IN')}`;
const shortDate = (d: Date) => d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', timeZone: 'Asia/Kolkata' });

export function couponBannerText(c: Coupon, categoryNames: string[] = []): string {
  const offer =
    c.type === 'FREE_SHIPPING'
      ? 'free shipping'
      : c.type === 'FLAT'
      ? `${inr(c.discount)} off`
      : `${c.discount}% off${c.maxDiscount ? ` up to ${inr(c.maxDiscount)}` : ''}`;

  const where = categoryNames.length > 0 ? ` on ${categoryNames.slice(0, 2).join(' & ')}` : '';
  const conditions: string[] = [];
  if (c.minOrderValue) conditions.push(`orders of ${inr(c.minOrderValue)} or more`);
  if (c.minItems) conditions.push(`${c.minItems}+ items`);
  const when = conditions.length > 0 ? ` on ${conditions.join(' / ')}` : '';

  let text = `Use code ${c.code} for ${offer}${categoryNames.length > 0 && conditions.length === 0 ? where : when}`;
  if (c.firstOrderOnly) text += ' (new customers)';
  if (c.expiry) text += ` · ends ${shortDate(c.expiry)}`;
  return text;
}

export async function buildBannerMessages(db: Db = prisma): Promise<string[]> {
  const now = new Date();
  const settings = await getPromoSettings(db);
  const messages: string[] = [];

  if (settings.firstOrderEnabled && settings.firstOrderShowInBanner && settings.firstOrderPercent > 0) {
    messages.push(`Get ${settings.firstOrderPercent}% off on your first order!`);
  }

  if (settings.freeShippingEnabled && settings.freeShippingShowInBanner) {
    messages.push(
      settings.freeShippingThreshold === 0
        ? 'Free shipping on all orders!'
        : `Free shipping on orders above ${inr(settings.freeShippingThreshold)}`
    );
  }

  // Coupons that are switched on for the bar and can be used right now
  const coupons = await db.coupon.findMany({
    where: {
      isActive: true,
      showInBanner: true,
      AND: [{ OR: [{ startsAt: null }, { startsAt: { lte: now } }] }, { OR: [{ expiry: null }, { expiry: { gte: now } }] }],
    },
    orderBy: { createdAt: 'desc' },
  });
  const usable = coupons.filter((c) => !c.usageLimit || c.usedCount < c.usageLimit);
  if (usable.length > 0) {
    const categoryIds = Array.from(new Set(usable.flatMap((c) => c.categoryIds)));
    const categories = categoryIds.length
      ? await db.category.findMany({ where: { id: { in: categoryIds } }, select: { id: true, name: true } })
      : [];
    for (const c of usable) {
      const names = c.categoryIds.map((id) => categories.find((cat) => cat.id === id)?.name).filter((n): n is string => !!n);
      messages.push(couponBannerText(c, names));
    }
  }

  // Free-gift offers that are switched on for the bar and can be given right now
  const gifts = await listStoreGiftOffers(db, now);
  for (const g of gifts.filter((o) => o.showInBanner)) {
    messages.push(`Free ${g.giftName}${g.quantity > 1 ? ` × ${g.quantity}` : ''} on orders of ${inr(g.minOrderValue)} or more`);
  }

  return messages;
}

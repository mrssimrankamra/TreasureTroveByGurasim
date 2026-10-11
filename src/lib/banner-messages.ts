import type { Prisma } from '@prisma/client';
import prisma from '@/lib/db';
import { getPromoSettings } from '@/lib/promo-settings';
import { listStoreGiftOffers } from '@/lib/gifts';
import { couponBannerText, giftBannerText, pickBannerText } from '@/lib/banner-text';

/**
 * The messages for the rotating announcement bar at the top of the store.
 * Everything here is switched on/off from the admin:
 *  - first-order discount and free shipping (Coupons → Promo Banner Settings)
 *  - each coupon with "Show in the announcement bar" ticked, while it is live
 *  - each free-gift offer with "Show in the announcement bar" ticked, while it can be given
 */

type Db = Prisma.TransactionClient | typeof prisma;

const inr = (n: number) => `₹${n.toLocaleString('en-IN')}`;
// Re-exported for tests and callers that used to import it from here
export { couponBannerText } from '@/lib/banner-text';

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
      messages.push(pickBannerText(c.bannerText, couponBannerText(c, names, now)));
    }
  }

  // Free-gift offers that are switched on for the bar and can be given right now
  const gifts = await listStoreGiftOffers(db, now);
  for (const g of gifts.filter((o) => o.showInBanner)) {
    messages.push(pickBannerText(g.bannerText, giftBannerText(g, now)));
  }

  return messages;
}

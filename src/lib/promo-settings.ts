import type { Prisma } from '@prisma/client';
import prisma from '@/lib/db';
import { DEFAULT_FREE_SHIPPING_THRESHOLD } from '@/data/policies';

type Db = Prisma.TransactionClient | typeof prisma;

/**
 * The two built-in offers managed in Admin → Coupons → Promo Banner Settings:
 *  - the automatic first-order discount
 *  - free shipping above an order value
 * Each can be switched off ("enabled") and can be hidden from the announcement bar ("showInBanner").
 */
export interface PromoSettings {
  firstOrderEnabled: boolean;
  firstOrderShowInBanner: boolean;
  /** percentage, as saved (kept even while the offer is switched off) */
  firstOrderPercent: number;
  freeShippingEnabled: boolean;
  freeShippingShowInBanner: boolean;
  /** order value above which shipping is free, as saved (0 = free on every order) */
  freeShippingThreshold: number;
}

const KEYS = [
  'promo_first_order_discount',
  'promo_first_order_enabled',
  'promo_first_order_banner',
  'promo_free_shipping_threshold',
  'promo_free_shipping_enabled',
  'promo_free_shipping_banner',
] as const;

// Settings are saved as text; anything except "false" counts as on
const flag = (value: string | undefined) => value !== 'false';

export async function getPromoSettings(db: Db = prisma): Promise<PromoSettings> {
  const rows = await db.siteSettings.findMany({ where: { key: { in: [...KEYS] } } });
  const v: Record<string, string> = {};
  for (const r of rows) v[r.key] = r.value;

  const pct = parseInt(v.promo_first_order_discount ?? '', 10);
  const threshold = parseInt(v.promo_free_shipping_threshold ?? '', 10);

  return {
    firstOrderEnabled: flag(v.promo_first_order_enabled),
    firstOrderShowInBanner: flag(v.promo_first_order_banner),
    firstOrderPercent: !isNaN(pct) && pct >= 0 && pct <= 100 ? pct : 10,
    freeShippingEnabled: flag(v.promo_free_shipping_enabled),
    freeShippingShowInBanner: flag(v.promo_free_shipping_banner),
    freeShippingThreshold: !isNaN(threshold) && threshold >= 0 ? threshold : DEFAULT_FREE_SHIPPING_THRESHOLD,
  };
}

/** The first-order discount percentage that applies right now (0 when the offer is switched off). */
export const activeFirstOrderPercent = (s: PromoSettings) => (s.firstOrderEnabled ? s.firstOrderPercent : 0);

/** The free-shipping threshold that applies right now, or null when the offer is switched off. */
export const activeFreeShippingThreshold = (s: PromoSettings): number | null => (s.freeShippingEnabled ? s.freeShippingThreshold : null);

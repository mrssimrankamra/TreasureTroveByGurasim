import prisma from "@/lib/db";
import { DEFAULT_FREE_SHIPPING_THRESHOLD } from "@/data/policies";

/**
 * Free-shipping threshold configured by the admin (Admin → Coupons → promo settings).
 * 0 means shipping is free on every order. Falls back to the same default the checkout uses.
 */
export async function getFreeShippingThreshold(): Promise<number> {
  try {
    const row = await prisma.siteSettings.findUnique({
      where: { key: "promo_free_shipping_threshold" },
    });
    if (row) {
      const parsed = parseInt(row.value, 10);
      if (!isNaN(parsed) && parsed >= 0) return parsed;
    }
  } catch (error) {
    console.error("Failed to read free shipping threshold:", error);
  }
  return DEFAULT_FREE_SHIPPING_THRESHOLD;
}

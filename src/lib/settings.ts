import { getPromoSettings, activeFreeShippingThreshold } from "@/lib/promo-settings";
import { DEFAULT_FREE_SHIPPING_THRESHOLD } from "@/data/policies";

/**
 * Free-shipping threshold configured by the admin (Admin → Coupons → promo settings).
 * 0 means shipping is free on every order; null means the free-shipping offer is switched off.
 * Falls back to the same default the checkout uses if the settings can't be read.
 */
export async function getFreeShippingThreshold(): Promise<number | null> {
  try {
    return activeFreeShippingThreshold(await getPromoSettings());
  } catch (error) {
    console.error("Failed to read free shipping threshold:", error);
    return DEFAULT_FREE_SHIPPING_THRESHOLD;
  }
}

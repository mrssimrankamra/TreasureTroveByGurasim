// Single source of truth for store policy wording, so every page says the same thing.
// Pure data/functions only — safe to import from both server and client components.

// Shipping is a fixed fee by delivery state (orders above the free-shipping threshold ship free)
export const SHIPPING_FEE_HARYANA = 60;
export const SHIPPING_FEE_PUNJAB = 70;
export const SHIPPING_FEE_OTHER = 80;
export const DEFAULT_FREE_SHIPPING_THRESHOLD = 1499;

/**
 * The smallest order that can be placed or paid for, in rupees. It is the value of the items in the bag
 * (their selling prices, before any coupon and before shipping).
 */
export const MIN_ORDER_VALUE = 199;

/** Shown to the customer when their bag is below the minimum, e.g. "The minimum order value is ₹199. …" */
export function minOrderMessage(orderValue: number): string {
  const more = Math.max(0, MIN_ORDER_VALUE - orderValue);
  return `The minimum order value is ₹${MIN_ORDER_VALUE.toLocaleString("en-IN")}. Your order is ₹${orderValue.toLocaleString("en-IN")}. Add ₹${more.toLocaleString("en-IN")} more to place your order.`;
}

/** Time to hand the parcel to the courier after the order is confirmed. */
export const DISPATCH_TIME = "1–2 business days";
/** Typical delivery time after dispatch, anywhere in India. */
export const DELIVERY_TIME = "3–7 business days";
/** How long after delivery a problem must be reported. */
export const REPORT_WINDOW = "24 hours";
/** How long an approved replacement takes to dispatch. */
export const REPLACEMENT_DISPATCH_TIME = "7 working days";
/** Orders can be cancelled within this time, if they haven't shipped yet. */
export const CANCELLATION_WINDOW = "12 hours";

/** Fixed shipping fee for a delivery state (case/spacing-insensitive): Haryana, Punjab, everywhere else. */
export function shippingFeeForState(state?: string | null): number {
  const s = (state || "").trim().toLowerCase();
  if (s === "haryana") return SHIPPING_FEE_HARYANA;
  if (s === "punjab") return SHIPPING_FEE_PUNJAB;
  return SHIPPING_FEE_OTHER;
}

/** The one shipping calculation used by checkout and by the server when an order is placed. */
export function calculateShipping(args: { state?: string | null; subtotal: number; freeShippingThreshold: number | null }): number {
  // A null threshold means the free-shipping offer is switched off: the fee always applies
  if (args.freeShippingThreshold !== null && args.subtotal > args.freeShippingThreshold) return 0;
  return shippingFeeForState(args.state);
}

const FEE_LIST = `₹${SHIPPING_FEE_HARYANA} for Haryana, ₹${SHIPPING_FEE_PUNJAB} for Punjab and ₹${SHIPPING_FEE_OTHER} for all other states`;

/** e.g. "Shipping is free on orders above ₹1,499 within India. Below that, shipping is ₹60 for Haryana, ..." */
export function shippingFeeSentence(freeShippingThreshold: number | null): string {
  if (freeShippingThreshold === null) {
    return `Shipping is ${FEE_LIST}.`;
  }
  if (freeShippingThreshold <= 0) {
    return "Shipping is free on all orders within India.";
  }
  return `Shipping is free on orders above ₹${freeShippingThreshold.toLocaleString("en-IN")} within India. For smaller orders, shipping is ${FEE_LIST}.`;
}

export const NO_RETURNS_SUMMARY =
  "We do not accept returns, exchanges or refunds on change of mind, as every piece is hygiene-sensitive and all sales are final. A replacement is offered only if you receive a wrong, defective or transit-damaged item and report it within " +
  REPORT_WINDOW +
  " of delivery with a complete, uncut unboxing video.";

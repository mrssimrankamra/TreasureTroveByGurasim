// Single source of truth for store policy wording, so every page says the same thing.
// Pure data/functions only — safe to import from both server and client components.

export const SHIPPING_FEE = 99;
export const DEFAULT_FREE_SHIPPING_THRESHOLD = 1499;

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

/** e.g. "Free shipping on orders above ₹1,499. A flat ₹99 applies below that." */
export function shippingFeeSentence(freeShippingThreshold: number): string {
  if (freeShippingThreshold <= 0) {
    return "Shipping is free on all orders within India.";
  }
  return `Shipping is free on orders above ₹${freeShippingThreshold.toLocaleString("en-IN")} within India. A flat shipping fee of ₹${SHIPPING_FEE} applies to smaller orders.`;
}

export const NO_RETURNS_SUMMARY =
  "We do not accept returns, exchanges or refunds on change of mind, as every piece is hygiene-sensitive and all sales are final. A replacement is offered only if you receive a wrong, defective or transit-damaged item and report it within " +
  REPORT_WINDOW +
  " of delivery with a complete, uncut unboxing video.";

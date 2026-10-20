// Single source of truth for store policy wording, so every page says the same thing.
// Pure data/functions only — safe to import from both server and client components.

// Shipping is a fixed fee by delivery state (orders above the free-shipping threshold ship free)
export const SHIPPING_FEE_HARYANA = 60;
export const SHIPPING_FEE_PUNJAB = 70;
export const SHIPPING_FEE_OTHER = 80;
// Local delivery within Sirsa city (Haryana)
export const SHIPPING_FEE_SIRSA = 50;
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

/** Shown when the items picked for a vault delivery are worth less than the minimum, e.g. "The minimum value of items for a delivery is ₹199. …" */
export function deliveryMinMessage(itemsValue: number): string {
  const more = Math.max(0, MIN_ORDER_VALUE - itemsValue);
  return `The minimum value of items for a delivery is ₹${MIN_ORDER_VALUE.toLocaleString("en-IN")}. Your selection is ₹${itemsValue.toLocaleString("en-IN")}. Select ₹${more.toLocaleString("en-IN")} more to continue.`;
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

/**
 * The shipping charge of every state. `byState` holds the states that have their own charge, `other` is used
 * for any state that doesn't (or "Other"). The admin sets these on Admin → Shipping charges.
 */
export interface ShippingRates {
  byState: Record<string, number>;
  other: number;
  /** charge for deliveries inside Sirsa city, Haryana (replaces the Haryana charge there) */
  sirsa?: number;
}

/** The charges that apply until the admin saves their own. */
export const DEFAULT_SHIPPING_RATES: ShippingRates = {
  byState: { Haryana: SHIPPING_FEE_HARYANA, Punjab: SHIPPING_FEE_PUNJAB },
  other: SHIPPING_FEE_OTHER,
  sirsa: SHIPPING_FEE_SIRSA,
};

const norm = (s?: string | null) => (s || "").trim().toLowerCase().replace(/\s+/g, " ");

/** Haryana + Sirsa (also spelled "Sisra") is local delivery */
export function isSirsa(state?: string | null, city?: string | null): boolean {
  const c = norm(city);
  return norm(state) === "haryana" && (c === "sirsa" || c === "sisra");
}

/** Shipping charge for a delivery state, and city for the Sirsa local rate (case/spacing-insensitive). */
export function shippingFeeForState(state?: string | null, rates: ShippingRates = DEFAULT_SHIPPING_RATES, city?: string | null): number {
  if (isSirsa(state, city)) return rates.sirsa ?? SHIPPING_FEE_SIRSA;
  const wanted = norm(state);
  for (const [name, fee] of Object.entries(rates.byState)) {
    if (norm(name) === wanted) return fee;
  }
  return rates.other;
}

/** The one shipping calculation used by checkout and by the server when an order is placed. */
export function calculateShipping(args: {
  state?: string | null;
  city?: string | null;
  subtotal: number;
  freeShippingThreshold: number | null;
  rates?: ShippingRates;
}): number {
  // A null threshold means the free-shipping offer is switched off: the fee always applies
  if (args.freeShippingThreshold !== null && args.subtotal > args.freeShippingThreshold) return 0;
  return shippingFeeForState(args.state, args.rates, args.city);
}

/** Lowest and highest charge across all states, e.g. for "Shipping is ₹60–₹90 depending on your state". */
export function shippingRange(rates: ShippingRates, stateNames: readonly string[]): { min: number; max: number } {
  const all = [rates.other, rates.sirsa ?? SHIPPING_FEE_SIRSA, ...stateNames.map((s) => shippingFeeForState(s, rates))];
  return { min: Math.min(...all), max: Math.max(...all) };
}

/** "₹80" when every state pays the same, otherwise "₹60 to ₹90" */
export function shippingRangeLabel(rates: ShippingRates, stateNames: readonly string[]): string {
  const { min, max } = shippingRange(rates, stateNames);
  const inr = (n: number) => `₹${n.toLocaleString("en-IN")}`;
  return min === max ? inr(min) : `${inr(min)} to ${inr(max)}`;
}

/** e.g. "Shipping is free on orders above ₹1,499 within India. For smaller orders, shipping is ₹60 to ₹90 depending on your state." */
export function shippingFeeSentence(
  freeShippingThreshold: number | null,
  rates: ShippingRates = DEFAULT_SHIPPING_RATES,
  stateNames: readonly string[] = []
): string {
  const range = shippingRangeLabel(rates, stateNames);
  const { min, max } = shippingRange(rates, stateNames);
  const fees = min === max ? `a flat ${range}` : `${range} depending on your delivery state (you see the exact charge at checkout)`;
  if (freeShippingThreshold === null) {
    return `Shipping is ${fees}.`;
  }
  if (freeShippingThreshold <= 0) {
    return "Shipping is free on all orders within India.";
  }
  return `Shipping is free on orders above ₹${freeShippingThreshold.toLocaleString("en-IN")} within India. For smaller orders, shipping is ${fees}.`;
}

export const NO_RETURNS_SUMMARY =
  "We do not accept returns, exchanges or refunds on change of mind, as every piece is hygiene-sensitive and all sales are final. A replacement is offered only if you receive a wrong, defective or transit-damaged item and report it within " +
  REPORT_WINDOW +
  " of delivery with a complete, uncut unboxing video.";

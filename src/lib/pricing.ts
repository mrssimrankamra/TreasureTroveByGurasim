// Small helpers for showing prices on checkout, order pages, invoices and emails.

/** "5%" — the percentage `part` is of `whole`, to one decimal place only when needed. Empty if not applicable. */
export function percentLabel(part: number, whole: number): string {
  if (!whole || part <= 0) return '';
  const rounded = Math.round((part / whole) * 1000) / 10;
  return `${Number.isInteger(rounded) ? rounded : rounded.toFixed(1)}%`;
}

/** What a coupon gives, e.g. "20% off", "₹100 off" or "Free shipping". Saved on the order. */
export function couponLabelFor(c: { type: string; discount: number; appliesOn?: string | null; enablesCod?: boolean }): string {
  if (c.type === 'FREE_SHIPPING') return 'Free shipping';
  if (c.type === 'FLAT' && c.discount === 0 && c.enablesCod) return 'Cash on delivery';
  if (c.type === 'FLAT') return `₹${c.discount.toLocaleString('en-IN')} off`;
  return `${c.discount}% off${c.appliesOn === 'MRP' ? ' MRP' : ''}`;
}

/** The state an order ships to, read from its saved address (a JSON string or object). */
export function getShippingState(order: { shippingAddress?: unknown }): string | null {
  const raw = order.shippingAddress;
  try {
    const addr = typeof raw === 'string' ? JSON.parse(raw) : raw;
    const state = (addr as { state?: unknown } | null)?.state;
    return typeof state === 'string' && state.trim() ? state.trim() : null;
  } catch {
    return null;
  }
}

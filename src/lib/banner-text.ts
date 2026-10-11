// The wording of the announcement-bar messages. Pure functions (no database), so the admin form can use
// them to preview the automatic message while the coupon or gift is being edited.

export const BANNER_TEXT_MAX = 140;

const inr = (n: number) => `₹${n.toLocaleString('en-IN')}`;

const IST = 'Asia/Kolkata';
const dayKey = (d: Date) => d.toLocaleDateString('en-CA', { timeZone: IST }); // YYYY-MM-DD in IST

/** "today, 11:59 pm" or "12 Oct, 11:59 pm" (Indian time) */
export function endsLabel(end: Date, now: Date = new Date()): string {
  const time = end.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', hour12: true, timeZone: IST }).toLowerCase();
  const day =
    dayKey(end) === dayKey(now)
      ? 'today'
      : end.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', timeZone: IST });
  return `${day}, ${time}`;
}

export interface BannerCoupon {
  code: string;
  type: string;
  discount: number;
  appliesOn?: string | null;
  maxDiscount?: number | null;
  minOrderValue?: number | null;
  minItems?: number | null;
  firstOrderOnly?: boolean;
  expiry?: Date | null;
}

/** The automatic message for a coupon, used when the admin hasn't written their own. */
export function couponBannerText(c: BannerCoupon, categoryNames: string[] = [], now: Date = new Date()): string {
  const offer =
    c.type === 'FREE_SHIPPING'
      ? 'free shipping'
      : c.type === 'FLAT'
      ? `${inr(c.discount)} off`
      : `${c.discount}% off${c.appliesOn === 'MRP' ? ' MRP' : ''}${c.maxDiscount ? ` up to ${inr(c.maxDiscount)}` : ''}`;

  const where = categoryNames.length > 0 ? ` on ${categoryNames.slice(0, 2).join(' & ')}` : '';
  const conditions: string[] = [];
  if (c.minOrderValue) conditions.push(`orders of ${inr(c.minOrderValue)} or more`);
  if (c.minItems) conditions.push(`${c.minItems}+ items`);
  const when = conditions.length > 0 ? ` on ${conditions.join(' / ')}` : '';

  let text = `Use code ${c.code} for ${offer}${categoryNames.length > 0 && conditions.length === 0 ? where : when}`;
  if (c.firstOrderOnly) text += ' (new customers)';
  if (c.expiry) text += ` · ends ${endsLabel(c.expiry, now)}`;
  return text;
}

export interface BannerGift {
  giftName: string;
  quantity: number;
  minOrderValue: number;
  expiry?: Date | null;
}

export function giftBannerText(g: BannerGift, now: Date = new Date()): string {
  let text = `Free ${g.giftName}${g.quantity > 1 ? ` × ${g.quantity}` : ''} on orders of ${inr(g.minOrderValue)} or more`;
  if (g.expiry) text += ` · ends ${endsLabel(g.expiry, now)}`;
  return text;
}

/** What the bar shows: the admin's own words if they wrote any, otherwise the automatic message. */
export function pickBannerText(custom: string | null | undefined, auto: string): string {
  const t = (custom ?? '').replace(/\s+/g, ' ').trim();
  return t ? t.slice(0, BANNER_TEXT_MAX) : auto;
}

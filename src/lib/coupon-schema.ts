import { z } from 'zod';

// Empty strings from the admin form become null ("not set")
const optionalInt = z.preprocess(
  (v) => (v === '' || v === undefined ? null : v),
  z.number().int().positive().nullable()
);
const optionalDate = z.preprocess(
  (v) => (v === '' || v === undefined ? null : v),
  z.string().refine((s) => !Number.isNaN(new Date(s).getTime()), 'Invalid date').nullable()
);

export const couponFieldsSchema = z.object({
  code: z
    .string()
    .trim()
    .min(1, 'Enter a coupon code')
    .max(30, 'Code can be at most 30 characters')
    .transform((s) => s.toUpperCase())
    .refine((s) => /^[A-Z0-9_-]+$/.test(s), 'Use only letters, numbers, - and _ in the code'),
  type: z.enum(['PERCENTAGE', 'FLAT', 'FREE_SHIPPING']),
  discount: z.number().nonnegative(),
  appliesOn: z.enum(['CART_VALUE', 'MRP']),
  startsAt: optionalDate,
  expiry: optionalDate,
  minOrderValue: optionalInt,
  minItems: optionalInt,
  maxDiscount: optionalInt,
  usageLimit: optionalInt,
  perUserLimit: optionalInt,
  firstOrderOnly: z.boolean(),
  categoryIds: z.array(z.string()),
  description: z.preprocess((v) => (v === undefined || (typeof v === 'string' && v.trim() === '') ? null : v), z.string().max(200).nullable()),
  isActive: z.boolean(),
  showInBanner: z.boolean().default(false),
  enablesCod: z.boolean().default(false),
  autoApply: z.boolean().default(false),
  bannerText: z.preprocess((v) => (v === undefined || (typeof v === 'string' && v.trim() === '') ? null : v), z.string().trim().max(140, 'The announcement text can be at most 140 characters').nullable()),
});

export type CouponFields = z.infer<typeof couponFieldsSchema>;

/** Rules that depend on several fields. Returns an error message, or null when fine. */
export function checkCouponRules(c: CouponFields): string | null {
  if (c.type === 'PERCENTAGE' && (c.discount < 1 || c.discount > 100)) return 'A percentage discount must be between 1 and 100.';
  // A flat coupon may be ₹0 when its only job is to allow Cash on Delivery
  if (c.type === 'FLAT' && c.discount < 1 && !c.enablesCod) return 'Enter the discount amount in rupees.';
  // A coupon that unlocks Cash on Delivery must be typed in on purpose, never handed to everyone automatically
  if (c.autoApply && c.enablesCod) return "A coupon that allows Cash on Delivery can't be applied automatically. Turn one of them off.";
  if (c.startsAt && c.expiry && new Date(c.expiry) <= new Date(c.startsAt)) {
    return 'The end date and time must be after the start date and time.';
  }
  return null;
}

/** Fields as stored in the database (values that don't apply to the coupon's type are cleared). */
export function toCouponData(c: CouponFields) {
  return {
    code: c.code,
    type: c.type,
    discount: c.type === 'FREE_SHIPPING' ? 0 : Math.round(c.discount),
    appliesOn: c.type === 'PERCENTAGE' ? c.appliesOn : 'CART_VALUE',
    startsAt: c.startsAt ? new Date(c.startsAt) : null,
    expiry: c.expiry ? new Date(c.expiry) : null,
    minOrderValue: c.minOrderValue,
    minItems: c.minItems,
    maxDiscount: c.type === 'PERCENTAGE' ? c.maxDiscount : null,
    usageLimit: c.usageLimit,
    perUserLimit: c.perUserLimit,
    firstOrderOnly: c.firstOrderOnly,
    categoryIds: c.categoryIds,
    description: c.description,
    isActive: c.isActive,
    showInBanner: c.showInBanner,
    bannerText: c.bannerText,
    enablesCod: c.enablesCod,
    autoApply: c.autoApply,
  };
}

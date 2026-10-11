import { z } from 'zod';
import prisma from '@/lib/db';

const optionalDate = z.preprocess(
  (v) => (v === '' || v === undefined ? null : v),
  z.string().refine((s) => !Number.isNaN(new Date(s).getTime()), 'Invalid date').nullable()
);
// A missing or blank value means "not set"
const blankToNull = (v: unknown) => (v === undefined || (typeof v === 'string' && v.trim() === '') ? null : v);

export const giftFieldsSchema = z.object({
  name: z.string().trim().min(1, 'Give the offer a name').max(80, 'Name can be at most 80 characters'),
  minOrderValue: z.number({ message: 'Enter the order value' }).int().positive('Enter the order value'),
  // Either an existing product …
  productId: z.preprocess(blankToNull, z.string().nullable()),
  // … or a custom item
  giftName: z.preprocess(blankToNull, z.string().trim().max(80).nullable()),
  giftImage: z.preprocess(blankToNull, z.string().nullable()),
  quantity: z.number().int().min(1, 'Quantity must be at least 1').max(10, 'Quantity can be at most 10'),
  isActive: z.boolean(),
  showInBanner: z.boolean().default(false),
  bannerText: z.preprocess(blankToNull, z.string().trim().max(140, 'The announcement text can be at most 140 characters').nullable()),
  startsAt: optionalDate,
  expiry: optionalDate,
});

export type GiftFields = z.infer<typeof giftFieldsSchema>;

/** Checks that need the database / several fields. Returns an error message, or null when fine. */
export async function checkGiftRules(g: GiftFields): Promise<string | null> {
  if (g.startsAt && g.expiry && new Date(g.expiry) <= new Date(g.startsAt)) {
    return 'The end date and time must be after the start date and time.';
  }
  if (g.productId) {
    const product = await prisma.product.findFirst({
      where: { id: g.productId, deletedAt: null },
      select: { hasVariants: true },
    });
    if (!product) return 'That product no longer exists. Pick another one.';
    if (product.hasVariants) return 'Products with options (variants) can’t be a free gift. Pick a product without options, or add a custom item.';
  } else if (!g.giftName) {
    return 'Pick a product, or enter the name of the free item.';
  }
  return null;
}

export function toGiftData(g: GiftFields) {
  const isProduct = !!g.productId;
  return {
    name: g.name,
    minOrderValue: g.minOrderValue,
    productId: isProduct ? g.productId : null,
    giftName: isProduct ? null : g.giftName,
    giftImage: isProduct ? null : g.giftImage,
    quantity: g.quantity,
    isActive: g.isActive,
    showInBanner: g.showInBanner,
    bannerText: g.bannerText,
    startsAt: g.startsAt ? new Date(g.startsAt) : null,
    expiry: g.expiry ? new Date(g.expiry) : null,
  };
}

import { z } from 'zod';
import { Prisma } from '@prisma/client';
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
  // One or more photos of a custom gift (e.g. the same earrings in several colours), each with an optional label
  giftImages: z
    .array(z.object({ url: z.string().min(1), label: z.preprocess(blankToNull, z.string().trim().max(30, 'A photo label can be at most 30 characters').nullable()) }))
    .max(8, 'A gift can have at most 8 photos')
    .default([]),
  // With several photos: the customer picks the one they get (otherwise we choose)
  customerChooses: z.boolean().default(false),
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
  if (!g.productId && g.customerChooses && g.giftImages.length < 2) {
    return 'Add at least two photos to let the customer choose, or switch that option off.';
  }
  return null;
}

/** The photos of a custom gift: the list, or the single older photo */
export function giftPhotos(o: { giftImages: unknown; giftImage: string | null }): { url: string; label: string | null }[] {
  if (Array.isArray(o.giftImages)) {
    const list = (o.giftImages as any[])
      .filter((i) => i && typeof i.url === 'string' && i.url)
      .map((i) => ({ url: i.url as string, label: typeof i.label === 'string' && i.label.trim() ? (i.label as string).trim() : null }));
    if (list.length > 0) return list;
  }
  return o.giftImage ? [{ url: o.giftImage, label: null }] : [];
}

export function toGiftData(g: GiftFields) {
  const isProduct = !!g.productId;
  // A custom gift's photos: the list if given, else the single photo
  const photos = isProduct ? [] : g.giftImages.length > 0 ? g.giftImages : g.giftImage ? [{ url: g.giftImage, label: null }] : [];
  return {
    name: g.name,
    minOrderValue: g.minOrderValue,
    productId: isProduct ? g.productId : null,
    giftName: isProduct ? null : g.giftName,
    giftImage: photos[0]?.url ?? null,
    giftImages: photos.length > 0 ? photos : Prisma.DbNull,
    customerChooses: !isProduct && photos.length > 1 && g.customerChooses,
    quantity: g.quantity,
    isActive: g.isActive,
    showInBanner: g.showInBanner,
    bannerText: g.bannerText,
    startsAt: g.startsAt ? new Date(g.startsAt) : null,
    expiry: g.expiry ? new Date(g.expiry) : null,
  };
}

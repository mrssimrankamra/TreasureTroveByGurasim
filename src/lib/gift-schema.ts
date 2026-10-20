import { z } from 'zod';
import { Prisma } from '@prisma/client';
import prisma from '@/lib/db';

const optionalDate = z.preprocess(
  (v) => (v === '' || v === undefined ? null : v),
  z.string().refine((s) => !Number.isNaN(new Date(s).getTime()), 'Invalid date').nullable()
);
// A missing or blank value means "not set"
const blankToNull = (v: unknown) => (v === undefined || (typeof v === 'string' && v.trim() === '') ? null : v);

export const MAX_GIFT_OPTIONS = 8;
export const MAX_OPTION_PHOTOS = 6;

/**
 * One thing the customer can get as the free gift. An offer has one option (a fixed gift) or several (the customer picks one).
 * An option is either a product from the store or a custom item with its own name, description and photos.
 */
export const giftOptionSchema = z.object({
  productId: z.preprocess(blankToNull, z.string().nullable()),
  name: z.preprocess(blankToNull, z.string().trim().max(80, 'A gift name can be at most 80 characters').nullable()),
  description: z.preprocess(blankToNull, z.string().trim().max(400, 'A gift description can be at most 400 characters').nullable()),
  images: z
    .array(z.object({ url: z.string().min(1), label: z.preprocess(blankToNull, z.string().trim().max(30).nullable()) }))
    .max(MAX_OPTION_PHOTOS, `A gift can have at most ${MAX_OPTION_PHOTOS} photos`)
    .default([]),
});

export const giftFieldsSchema = z.object({
  name: z.string().trim().min(1, 'Give the offer a name').max(80, 'Name can be at most 80 characters'),
  minOrderValue: z.number({ message: 'Enter the order value' }).int().positive('Enter the order value'),
  options: z.array(giftOptionSchema).min(1, 'Add at least one gift').max(MAX_GIFT_OPTIONS, `An offer can have at most ${MAX_GIFT_OPTIONS} gifts`),
  quantity: z.number().int().min(1, 'Quantity must be at least 1').max(10, 'Quantity can be at most 10'),
  isActive: z.boolean(),
  showInBanner: z.boolean().default(false),
  bannerText: z.preprocess(blankToNull, z.string().trim().max(140, 'The announcement text can be at most 140 characters').nullable()),
  startsAt: optionalDate,
  expiry: optionalDate,
});

export type GiftFields = z.infer<typeof giftFieldsSchema>;
export type GiftOptionFields = z.infer<typeof giftOptionSchema>;

/** Checks that need the database / several fields. Returns an error message, or null when fine. */
export async function checkGiftRules(g: GiftFields): Promise<string | null> {
  if (g.startsAt && g.expiry && new Date(g.expiry) <= new Date(g.startsAt)) {
    return 'The end date and time must be after the start date and time.';
  }
  const productIds = g.options.map((o) => o.productId).filter((id): id is string => !!id);
  if (new Set(productIds).size !== productIds.length) return 'The same product is added twice. Remove one of them.';

  for (const [i, o] of g.options.entries()) {
    const label = g.options.length > 1 ? `Gift ${i + 1}: ` : '';
    if (!o.productId && !o.name) return `${label}pick a product, or enter the name of the free item.`;
  }
  if (productIds.length > 0) {
    const products = await prisma.product.findMany({
      where: { id: { in: productIds }, deletedAt: null },
      select: { id: true, hasVariants: true },
    });
    for (const id of productIds) {
      const product = products.find((p) => p.id === id);
      if (!product) return 'A product you picked no longer exists. Pick another one.';
      if (product.hasVariants) return 'Products with options (variants) can’t be a free gift. Pick a product without options, or add a custom item.';
    }
  }
  return null;
}

/** The offer's own columns. (The older single-gift columns are cleared: the gifts now live in GiftOption rows.) */
export function toGiftData(g: GiftFields) {
  return {
    name: g.name,
    minOrderValue: g.minOrderValue,
    productId: null,
    giftName: null,
    giftImage: null,
    giftImages: Prisma.DbNull,
    customerChooses: g.options.length > 1,
    quantity: g.quantity,
    isActive: g.isActive,
    showInBanner: g.showInBanner,
    bannerText: g.bannerText,
    startsAt: g.startsAt ? new Date(g.startsAt) : null,
    expiry: g.expiry ? new Date(g.expiry) : null,
  };
}

/** The gift rows to save for an offer, in the order they were entered. */
export function toOptionRows(offerId: string, options: GiftOptionFields[]) {
  return options.map((o, position) => ({
    offerId,
    position,
    productId: o.productId,
    name: o.productId ? null : o.name,
    description: o.productId ? null : o.description,
    images: !o.productId && o.images.length > 0 ? o.images : Prisma.DbNull,
  }));
}

/** The photos of a custom gift, from the saved JSON (or the single older-style photo) */
export function giftPhotos(o: { giftImages?: unknown; giftImage?: string | null }): { url: string; label: string | null }[] {
  if (Array.isArray(o.giftImages)) {
    const list = (o.giftImages as any[])
      .filter((i) => i && typeof i.url === 'string' && i.url)
      .map((i) => ({ url: i.url as string, label: typeof i.label === 'string' && i.label.trim() ? (i.label as string).trim() : null }));
    if (list.length > 0) return list;
  }
  return o.giftImage ? [{ url: o.giftImage, label: null }] : [];
}

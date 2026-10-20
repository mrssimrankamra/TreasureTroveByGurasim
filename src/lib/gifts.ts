import type { GiftOffer, Prisma } from '@prisma/client';
import prisma from '@/lib/db';
import { giftPhotos } from '@/lib/gift-schema';

/**
 * Free-gift offers ("spend ₹X, get a free gift"). The gift is either an existing catalogue product
 * (its stock is reduced like any item) or a custom item with just a name and image.
 * The order value used is the value of the items in the cart (selling prices, before coupons).
 */

type Db = Prisma.TransactionClient | typeof prisma;

export interface AppliedGift {
  offerId: string;
  name: string;
  image: string | null;
  quantity: number;
  /** set when the gift is a catalogue product (it becomes a free order line and reduces stock) */
  productId: string | null;
  /** the product's normal price, to show the value of the gift */
  worth: number | null;
}

export function offerIsLive(o: Pick<GiftOffer, 'isActive' | 'startsAt' | 'expiry'>, now: Date = new Date()) {
  return o.isActive && (!o.startsAt || o.startsAt <= now) && (!o.expiry || o.expiry >= now);
}

export function offerStatus(o: GiftOffer, now: Date = new Date()): 'Active' | 'Scheduled' | 'Expired' | 'Paused' {
  if (!o.isActive) return 'Paused';
  if (o.startsAt && o.startsAt > now) return 'Scheduled';
  if (o.expiry && o.expiry < now) return 'Expired';
  return 'Active';
}

/** Turns an offer into the actual gift, or null if it can't be given right now (e.g. product out of stock). */
async function giftFor(db: Db, offer: GiftOffer, choice?: number): Promise<AppliedGift | null> {
  if (offer.productId) {
    const product = await db.product.findFirst({
      where: { id: offer.productId, isActive: true, deletedAt: null, hasVariants: false, stock: { gte: offer.quantity } },
      select: { id: true, name: true, images: true, price: true },
    });
    if (!product) return null;
    return {
      offerId: offer.id,
      name: product.name.replace(/\s+/g, ' ').trim(),
      image: product.images[0] ?? null,
      quantity: offer.quantity,
      productId: product.id,
      worth: product.price,
    };
  }
  if (!offer.giftName) return null;
  // A custom gift can have several photos (e.g. colours). When the customer chooses, the order records their pick.
  const photos = giftPhotos(offer);
  if (offer.customerChooses && photos.length > 1) {
    const idx = Number.isInteger(choice) && choice! >= 0 && choice! < photos.length ? (choice as number) : 0;
    const pick = photos[idx];
    return {
      offerId: offer.id,
      name: `${offer.giftName} (${pick.label || `design ${idx + 1}`})`,
      image: pick.url,
      quantity: offer.quantity,
      productId: null,
      worth: null,
    };
  }
  return { offerId: offer.id, name: offer.giftName, image: photos[0]?.url ?? null, quantity: offer.quantity, productId: null, worth: null };
}

/** The gifts an order of this value earns right now. */
export async function resolveGifts(db: Db, orderValue: number, now: Date = new Date(), choices: Record<string, number> = {}): Promise<AppliedGift[]> {
  const offers = await db.giftOffer.findMany({
    where: {
      isActive: true,
      minOrderValue: { lte: orderValue },
      AND: [{ OR: [{ startsAt: null }, { startsAt: { lte: now } }] }, { OR: [{ expiry: null }, { expiry: { gte: now } }] }],
    },
    orderBy: { minOrderValue: 'asc' },
  });
  const gifts: AppliedGift[] = [];
  for (const offer of offers) {
    const gift = await giftFor(db, offer, choices[offer.id]);
    if (gift) gifts.push(gift);
  }
  return gifts;
}

export interface StoreGiftOffer {
  id: string;
  name: string;
  minOrderValue: number;
  giftName: string;
  image: string | null;
  /** every photo of the gift (one per colour or design); just one for most gifts */
  images: { url: string; label: string | null }[];
  /** the customer picks which photo they get */
  customerChooses: boolean;
  quantity: number;
  showInBanner: boolean;
  bannerText: string | null;
  expiry: Date | null;
}

/** Live offers that can currently be given, for the cart / checkout to show progress and unlocked gifts. */
export async function listStoreGiftOffers(db: Db = prisma, now: Date = new Date()): Promise<StoreGiftOffer[]> {
  const offers = await db.giftOffer.findMany({
    where: {
      isActive: true,
      AND: [{ OR: [{ startsAt: null }, { startsAt: { lte: now } }] }, { OR: [{ expiry: null }, { expiry: { gte: now } }] }],
    },
    orderBy: { minOrderValue: 'asc' },
  });
  const result: StoreGiftOffer[] = [];
  for (const offer of offers) {
    const gift = await giftFor(db, offer);
    if (!gift) continue; // e.g. the gift product is out of stock
    const images = offer.productId ? (gift.image ? [{ url: gift.image, label: null }] : []) : giftPhotos(offer);
    result.push({ id: offer.id, name: offer.name, minOrderValue: offer.minOrderValue, giftName: offer.productId ? gift.name : offer.giftName || gift.name, image: images[0]?.url ?? gift.image, images, customerChooses: !offer.productId && offer.customerChooses && images.length > 1, quantity: gift.quantity, showInBanner: offer.showInBanner, bannerText: offer.bannerText, expiry: offer.expiry });
  }
  return result;
}

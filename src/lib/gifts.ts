import type { GiftOffer, GiftOption, Prisma } from '@prisma/client';
import prisma from '@/lib/db';
import { giftPhotos } from '@/lib/gift-schema';

/**
 * Free-gift offers ("spend ₹X, get a free gift"). An offer has one or several gifts to choose from. Each gift is either an existing
 * catalogue product (its stock is reduced like any item) or a custom item with its own name, description and photos.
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

/** One gift of an offer, as it can be given right now */
export interface AvailableOption {
  /** the gift's id (the id of its GiftOption row, or "legacy" for an older single-gift offer) */
  id: string;
  name: string;
  description: string | null;
  images: { url: string; label: string | null }[];
  /** the store product behind it, if it is a catalogue product */
  productId: string | null;
  productSlug: string | null;
  /** the product's normal price */
  worth: number | null;
}

/** The gifts of an offer: its GiftOption rows, or (older offers) the one gift in the offer's own columns */
export function rawOptions(offer: GiftOffer, rows: GiftOption[]): { id: string; productId: string | null; name: string | null; description: string | null; images: { url: string; label: string | null }[] }[] {
  if (rows.length > 0) {
    return [...rows]
      .sort((a, b) => a.position - b.position)
      .map((r) => ({ id: r.id, productId: r.productId, name: r.name, description: r.description, images: giftPhotos({ giftImages: r.images }) }));
  }
  return [{ id: 'legacy', productId: offer.productId, name: offer.giftName, description: null, images: giftPhotos(offer) }];
}

/** Which of an offer's gifts can be given right now (a product gift needs enough stock). */
async function availableOptions(db: Db, offer: GiftOffer, rows: GiftOption[]): Promise<AvailableOption[]> {
  const raw = rawOptions(offer, rows);
  const productIds = raw.map((o) => o.productId).filter((id): id is string => !!id);
  const products = productIds.length
    ? await db.product.findMany({
        where: { id: { in: productIds }, isActive: true, deletedAt: null, hasVariants: false, stock: { gte: offer.quantity } },
        select: { id: true, name: true, slug: true, images: true, price: true, shortDescription: true },
      })
    : [];

  const result: AvailableOption[] = [];
  for (const o of raw) {
    if (o.productId) {
      const p = products.find((x) => x.id === o.productId);
      if (!p) continue; // missing, switched off, or out of stock
      result.push({
        id: o.id,
        name: p.name.replace(/\s+/g, ' ').trim(),
        description: p.shortDescription ? p.shortDescription.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim() || null : null,
        images: p.images.map((url) => ({ url, label: null })),
        productId: p.id,
        productSlug: p.slug,
        worth: p.price,
      });
    } else if (o.name) {
      result.push({ id: o.id, name: o.name, description: o.description, images: o.images, productId: null, productSlug: null, worth: null });
    }
  }
  return result;
}

const optionsByOffer = async (db: Db, offerIds: string[]) => {
  const rows = offerIds.length ? await db.giftOption.findMany({ where: { offerId: { in: offerIds } } }) : [];
  const map = new Map<string, GiftOption[]>();
  for (const r of rows) map.set(r.offerId, [...(map.get(r.offerId) ?? []), r]);
  return map;
};

/** The gifts an order of this value earns right now. `choices` maps an offer to the gift (option id) the customer picked. */
export async function resolveGifts(db: Db, orderValue: number, now: Date = new Date(), choices: Record<string, string> = {}): Promise<AppliedGift[]> {
  const offers = await db.giftOffer.findMany({
    where: {
      isActive: true,
      minOrderValue: { lte: orderValue },
      AND: [{ OR: [{ startsAt: null }, { startsAt: { lte: now } }] }, { OR: [{ expiry: null }, { expiry: { gte: now } }] }],
    },
    orderBy: { minOrderValue: 'asc' },
  });
  const rowsByOffer = await optionsByOffer(db, offers.map((o) => o.id));
  const gifts: AppliedGift[] = [];
  for (const offer of offers) {
    const options = await availableOptions(db, offer, rowsByOffer.get(offer.id) ?? []);
    if (options.length === 0) continue;
    // The customer's pick if it is still available, otherwise the first gift that is
    const pick = options.find((o) => o.id === choices[offer.id]) ?? options[0];
    gifts.push({
      offerId: offer.id,
      name: pick.name,
      image: pick.images[0]?.url ?? null,
      quantity: offer.quantity,
      productId: pick.productId,
      worth: pick.worth,
    });
  }
  return gifts;
}

export interface StoreGiftOffer {
  id: string;
  name: string;
  minOrderValue: number;
  /** what to call the gift: its name, or "gift of your choice" when there are several */
  giftName: string;
  /** a photo for the gift, the first one */
  image: string | null;
  /** the gifts the customer can get (one fixed gift, or several to choose from) */
  options: AvailableOption[];
  /** more than one gift: the customer picks one */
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
  const rowsByOffer = await optionsByOffer(db, offers.map((o) => o.id));
  const result: StoreGiftOffer[] = [];
  for (const offer of offers) {
    const options = await availableOptions(db, offer, rowsByOffer.get(offer.id) ?? []);
    if (options.length === 0) continue; // e.g. the gift product is out of stock
    result.push({
      id: offer.id,
      name: offer.name,
      minOrderValue: offer.minOrderValue,
      giftName: options.length > 1 ? 'gift of your choice' : options[0].name,
      image: options[0].images[0]?.url ?? null,
      options,
      customerChooses: options.length > 1,
      quantity: offer.quantity,
      showInBanner: offer.showInBanner,
      bannerText: offer.bannerText,
      expiry: offer.expiry,
    });
  }
  return result;
}

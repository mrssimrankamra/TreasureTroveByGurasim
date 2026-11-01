import { Prisma } from '@prisma/client';
import prisma from '@/lib/db';
import { calculateShipping, MIN_ORDER_VALUE, deliveryMinMessage } from '@/data/policies';
import { getShippingRates } from '@/lib/shipping-rates';
import { getFreeShippingThreshold } from '@/lib/settings';
import { HOLD_MINUTES } from '@/lib/stock-reservation';
import { ORDER_KIND, VAULT_STATUS } from '@/lib/vault-items';

/** A problem the customer (or admin) should be told about in plain words. */
export class VaultError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}

export interface DeliveryAddress {
  name: string;
  phone: string;
  address: string;
  city: string;
  state: string;
  pincode: string;
}

export function cleanAddress(raw: Partial<DeliveryAddress> | null | undefined): DeliveryAddress {
  const a = {
    name: String(raw?.name ?? '').trim(),
    phone: String(raw?.phone ?? '').trim(),
    address: String(raw?.address ?? '').trim(),
    city: String(raw?.city ?? '').trim(),
    state: String(raw?.state ?? '').trim(),
    pincode: String(raw?.pincode ?? '').trim(),
  };
  if (!a.name) throw new VaultError('Please enter the name for the delivery.');
  if (a.phone.replace(/\D/g, '').length < 10) throw new VaultError('Please enter a valid phone number.');
  if (!a.address) throw new VaultError('Please enter the delivery address.');
  if (!a.city) throw new VaultError('Please enter the city.');
  if (!a.state) throw new VaultError('Please select the state.');
  if (!/^\d{6}$/.test(a.pincode)) throw new VaultError('Please enter a valid 6-digit PIN code.');
  return a;
}

type VaultItemLike = { price: number; quantity: number; isGift: boolean; freeShippingEligible?: boolean };

/** Value of the paid items in a delivery (free gifts count for nothing). Free shipping is decided on this value. */
export function itemsValue(items: VaultItemLike[]): number {
  return items.reduce((sum, i) => sum + (i.isGift ? 0 : i.price * i.quantity), 0);
}

/**
 * True when one of the items was added to the vault while the free-shipping offer was off (e.g. during a sale).
 * Delivering such an item always costs the delivery charge, even if other items in the same delivery were added later
 * when free shipping was on, and even if the offer is on today.
 */
export function hasNoFreeShippingItem(items: VaultItemLike[]): boolean {
  return items.some((i) => !i.isGift && i.freeShippingEligible === false);
}

/** The shipping charge for delivering these items: same state-wise charges and free-shipping rule as orders, plus the rule above. */
export async function deliveryFee(items: VaultItemLike[], state: string, city: string): Promise<number> {
  const [rates, threshold] = await Promise.all([getShippingRates(), getFreeShippingThreshold()]);
  return calculateShipping({
    state,
    city,
    subtotal: itemsValue(items),
    freeShippingThreshold: hasNoFreeShippingItem(items) ? null : threshold,
    rates,
  });
}

export interface CreateDeliveryArgs {
  userId: string;
  itemIds: string[];
  address: DeliveryAddress;
  customerEmail: string;
  customerName: string;
  /** "WEBSITE": the customer pays the charge online. "ADMIN": the admin arranged it and settles the charge outside the site. */
  source: 'WEBSITE' | 'ADMIN';
  /** admin only: the charge in rupees (0 = no charge) */
  feeOverride?: number;
}

/**
 * Take items out of a customer's vault for delivery. Creates an order of kind VAULT_DELIVERY holding those items.
 * When there is a charge to pay online the order waits for payment (and the items stay reserved for it for a few
 * minutes); otherwise it is confirmed straight away. Stock is not touched: it was taken when the items were bought.
 */
export async function createDeliveryOrder(args: CreateDeliveryArgs) {
  const ids = Array.from(new Set(args.itemIds));
  if (ids.length === 0) throw new VaultError('Select at least one item to deliver.');

  let retries = 0;
  for (;;) {
    try {
      return await prisma.$transaction(async (tx) => {
        // One delivery request per customer at a time
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${args.userId}))`;

        const items = await tx.vaultItem.findMany({
          where: { id: { in: ids }, userId: args.userId, status: VAULT_STATUS.IN_VAULT },
        });
        if (items.length !== ids.length) {
          throw new VaultError('Some of these items are no longer in the vault. Please refresh the page and try again.', 409);
        }

        // A delivery asked for on the website needs at least the minimum order value in items (a delivery the store owner arranges does not)
        const value = itemsValue(items);
        if (args.source === 'WEBSITE' && value < MIN_ORDER_VALUE) throw new VaultError(deliveryMinMessage(value), 400);

        const computed = await deliveryFee(items, args.address.state, args.address.city);
        const fee = args.source === 'ADMIN' && args.feeOverride !== undefined ? args.feeOverride : computed;

        const onlineCharge = args.source === 'WEBSITE' && fee > 0;
        const status = onlineCharge ? 'PENDING_PAYMENT' : 'CONFIRMED';
        const method = args.source === 'ADMIN' ? 'manual' : fee > 0 ? 'online' : 'free';

        const count = await tx.order.count();
        const rand = Math.random().toString(36).substring(2, 6).toUpperCase();
        const orderNumber = `VD${String(count + 1 + retries).padStart(5, '0')}-${rand}`;

        // Order lines need a catalogue product (and a variant that still exists); custom gifts are kept on the order
        const variantIds = items.map((i) => i.variantId).filter((v): v is string => !!v);
        const liveVariants = new Set(
          (await tx.productVariant.findMany({ where: { id: { in: variantIds } }, select: { id: true } })).map((v) => v.id)
        );
        const lines = items.filter((i) => i.productId);
        const customGifts = items.filter((i) => !i.productId).map((i) => ({ name: i.name, image: i.image, quantity: i.quantity }));

        const order = await tx.order.create({
          data: {
            orderNumber,
            kind: ORDER_KIND.DELIVERY,
            customerId: args.userId,
            customerName: args.customerName || args.address.name,
            customerEmail: args.customerEmail,
            date: new Date(),
            subtotal: 0,
            discount: 0,
            shipping: fee,
            total: fee,
            status,
            stockReserved: false,
            stockHeldUntil: onlineCharge ? new Date(Date.now() + HOLD_MINUTES * 60 * 1000) : null,
            shippingAddress: JSON.stringify({ ...args.address, email: args.customerEmail }),
            ...(customGifts.length > 0 ? { gifts: customGifts } : {}),
            items: {
              create: lines.map((i) => ({
                productId: i.productId as string,
                variantId: i.variantId && liveVariants.has(i.variantId) ? i.variantId : null,
                variantName: i.variantName,
                name: i.name,
                quantity: i.quantity,
                price: 0,
                mrp: null,
                isGift: i.isGift,
                image: i.image ?? '',
              })),
            },
            payment: {
              create: {
                amount: fee,
                amountPaise: fee * 100,
                method,
                status: onlineCharge ? 'UNPAID' : 'CAPTURED',
                capturedAt: onlineCharge ? null : new Date(),
              },
            },
          },
          include: { items: true, payment: true },
        });

        await tx.vaultItem.updateMany({
          where: { id: { in: ids } },
          data: { status: VAULT_STATUS.SHIPPING, deliveryOrderId: order.id },
        });

        return { order, fee, onlineCharge };
      }, { maxWait: 10000, timeout: 30000 });
    } catch (err: any) {
      if (err?.code === 'P2002' && retries < 5) {
        retries++;
        continue;
      }
      throw err;
    }
  }
}

/** What a customer's vault holds, grouped for display. */
export async function getVaultOverview(userId: string, db: typeof prisma | Prisma.TransactionClient = prisma) {
  const items = await db.vaultItem.findMany({
    where: { userId, status: { in: [VAULT_STATUS.IN_VAULT, VAULT_STATUS.SHIPPING, VAULT_STATUS.DELIVERED] } },
    orderBy: { createdAt: 'desc' },
  });
  const deliveries = await db.order.findMany({
    where: { customerId: userId, kind: ORDER_KIND.DELIVERY },
    orderBy: { date: 'desc' },
    select: {
      id: true,
      orderNumber: true,
      date: true,
      status: true,
      total: true,
      trackingUrl: true,
      trackingNumber: true,
      deliveredVaultItems: { select: { id: true, name: true, quantity: true, isGift: true } },
    },
  });
  return { items, deliveries };
}

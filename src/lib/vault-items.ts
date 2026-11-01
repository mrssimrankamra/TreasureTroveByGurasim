import type { Prisma } from '@prisma/client';
import { activeFreeShippingThreshold, getPromoSettings } from '@/lib/promo-settings';

/**
 * The vault: things a customer has paid for and keeps until they ask for them to be delivered.
 *
 *  - A "vault purchase" is an Order of kind VAULT. When it is paid, its items are added here.
 *  - A "vault delivery" is an Order of kind VAULT_DELIVERY (only the shipping charge is paid). Its items are
 *    taken out of the vault: status SHIPPING while the delivery is open, DELIVERED when the order is delivered,
 *    and back to IN_VAULT if the delivery is cancelled.
 *
 * These helpers only touch vault rows, so they can be used from stock-reservation and payment-confirmation
 * without importing each other.
 */

type Tx = Prisma.TransactionClient;

export const ORDER_KIND = {
  STANDARD: 'STANDARD',
  VAULT: 'VAULT',
  DELIVERY: 'VAULT_DELIVERY',
} as const;

export const VAULT_STATUS = {
  IN_VAULT: 'IN_VAULT',
  SHIPPING: 'SHIPPING',
  DELIVERED: 'DELIVERED',
  REMOVED: 'REMOVED',
} as const;

export class VaultItemsInUseError extends Error {
  constructor() {
    super('VAULT_ITEMS_IN_USE');
  }
}

/** Add the items of a paid vault purchase to the customer's vault. Safe to call again for the same order. */
export async function ensureVaultItems(tx: Tx, orderId: string): Promise<number> {
  const order = await tx.order.findUnique({ where: { id: orderId }, include: { items: true } });
  if (!order || order.kind !== ORDER_KIND.VAULT) return 0;

  // An order that was cancelled and then restored gets its items back
  await tx.vaultItem.updateMany({
    where: { purchaseOrderId: orderId, status: VAULT_STATUS.REMOVED },
    data: { status: VAULT_STATUS.IN_VAULT },
  });

  // Free delivery from the vault only works for items added while the free-shipping offer was on
  const freeShippingEligible = activeFreeShippingThreshold(await getPromoSettings(tx)) !== null;

  const rows: Prisma.VaultItemCreateManyInput[] = order.items.map((i) => ({
    userId: order.customerId,
    purchaseOrderId: order.id,
    sourceKey: `${order.id}:${i.id}`,
    productId: i.productId,
    variantId: i.variantId,
    variantName: i.variantName,
    name: i.name,
    image: i.image,
    quantity: i.quantity,
    price: i.price,
    mrp: i.mrp,
    isGift: i.isGift,
    freeShippingEligible,
  }));

  // Free gifts that are not catalogue products live on the order itself
  if (Array.isArray(order.gifts)) {
    (order.gifts as any[]).forEach((g, n) => {
      if (!g || typeof g.name !== 'string') return;
      rows.push({
        userId: order.customerId,
        purchaseOrderId: order.id,
        sourceKey: `${order.id}:gift-${n}`,
        productId: null,
        name: g.name,
        image: g.image ?? null,
        quantity: Number(g.quantity) || 1,
        price: 0,
        mrp: null,
        isGift: true,
        freeShippingEligible,
      });
    });
  }

  const created = await tx.vaultItem.createMany({ data: rows, skipDuplicates: true });
  return created.count;
}

/**
 * A vault purchase was cancelled or refunded: its items leave the vault. Refused when any of them is already part of a
 * delivery, because those items are on their way to the customer.
 */
export async function removeVaultItemsOfPurchase(tx: Tx, orderId: string): Promise<void> {
  const inUse = await tx.vaultItem.count({
    where: { purchaseOrderId: orderId, status: { in: [VAULT_STATUS.SHIPPING, VAULT_STATUS.DELIVERED] } },
  });
  if (inUse > 0) throw new VaultItemsInUseError();
  await tx.vaultItem.updateMany({
    where: { purchaseOrderId: orderId, status: VAULT_STATUS.IN_VAULT },
    data: { status: VAULT_STATUS.REMOVED },
  });
}

/** Items of a delivery that did not go ahead go back into the vault. */
export async function releaseDeliveryItems(tx: Tx, deliveryOrderId: string): Promise<number> {
  const res = await tx.vaultItem.updateMany({
    where: { deliveryOrderId, status: { in: [VAULT_STATUS.SHIPPING, VAULT_STATUS.DELIVERED] } },
    data: { status: VAULT_STATUS.IN_VAULT, deliveryOrderId: null },
  });
  return res.count;
}

/** Keep the vault items in step with the status of the order they belong to. */
export async function syncVaultWithOrderStatus(tx: Tx, order: { id: string; kind: string }, status: string): Promise<void> {
  if (order.kind === ORDER_KIND.DELIVERY) {
    if (status === 'DELIVERED') {
      await tx.vaultItem.updateMany({
        where: { deliveryOrderId: order.id, status: VAULT_STATUS.SHIPPING },
        data: { status: VAULT_STATUS.DELIVERED },
      });
    } else if (status === 'CANCELLED' || status === 'REFUNDED') {
      await releaseDeliveryItems(tx, order.id);
    } else {
      // e.g. moved back from Delivered to Shipped
      await tx.vaultItem.updateMany({
        where: { deliveryOrderId: order.id, status: VAULT_STATUS.DELIVERED },
        data: { status: VAULT_STATUS.SHIPPING },
      });
    }
  } else if (order.kind === ORDER_KIND.VAULT) {
    if (status === 'CANCELLED' || status === 'REFUNDED') {
      await removeVaultItemsOfPurchase(tx, order.id);
    } else if (status !== 'PENDING_PAYMENT') {
      await ensureVaultItems(tx, order.id);
    }
  }
}

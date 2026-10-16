import { NextResponse } from 'next/server';
import prisma from '@/lib/db';
import { isAdminRequest } from '@/lib/admin-session';
import { ORDER_KIND, VAULT_STATUS } from '@/lib/vault-items';
import { itemsValue } from '@/lib/vault';

export const dynamic = 'force-dynamic';

const parseAddress = (raw: unknown) => {
  try {
    return typeof raw === 'string' ? JSON.parse(raw) : (raw as any) ?? null;
  } catch {
    return null;
  }
};

/** Everything the admin Vault page shows: totals, each customer's vault, and the delivery requests. */
export async function GET() {
  try {
    if (!(await isAdminRequest())) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const held = await prisma.vaultItem.findMany({
      where: { status: VAULT_STATUS.IN_VAULT },
      orderBy: { createdAt: 'desc' },
      include: {
        user: { select: { id: true, name: true, email: true, phone: true } },
        purchaseOrder: { select: { orderNumber: true } },
      },
    });

    // A customer's most recent delivery address, to pre-fill a delivery arranged by the admin
    const userIds = Array.from(new Set(held.map((i) => i.userId)));
    const recent = userIds.length
      ? await prisma.order.findMany({
          where: { customerId: { in: userIds }, shippingAddress: { not: null as any } },
          orderBy: { date: 'desc' },
          select: { customerId: true, shippingAddress: true },
        })
      : [];
    const lastAddress = new Map<string, any>();
    for (const o of recent) {
      if (lastAddress.has(o.customerId)) continue;
      const a = parseAddress(o.shippingAddress);
      if (a && (a.address || a.city || a.state)) lastAddress.set(o.customerId, a);
    }

    const byUser = new Map<string, any>();
    for (const i of held) {
      let c = byUser.get(i.userId);
      if (!c) {
        c = {
          id: i.user.id,
          name: i.user.name,
          email: i.user.email,
          phone: i.user.phone || lastAddress.get(i.userId)?.phone || '',
          lastAddress: lastAddress.get(i.userId) || null,
          items: [],
          value: 0,
          lastAdded: i.createdAt,
        };
        byUser.set(i.userId, c);
      }
      c.items.push({
        id: i.id,
        name: i.name,
        variantName: i.variantName,
        image: i.image,
        quantity: i.quantity,
        price: i.price,
        mrp: i.mrp,
        isGift: i.isGift,
        addedAt: i.createdAt,
        orderNumber: i.purchaseOrder.orderNumber,
      });
      c.value += itemsValue([i]);
      if (i.createdAt > c.lastAdded) c.lastAdded = i.createdAt;
    }
    const customers = Array.from(byUser.values()).sort((a, b) => +new Date(b.lastAdded) - +new Date(a.lastAdded));

    const deliveryOrders = await prisma.order.findMany({
      where: { kind: ORDER_KIND.DELIVERY },
      orderBy: { date: 'desc' },
      take: 200,
      include: {
        payment: { select: { method: true, status: true } },
        user: { select: { phone: true } },
        deliveredVaultItems: { select: { name: true, variantName: true, quantity: true, isGift: true } },
      },
    });
    const deliveries = deliveryOrders.map((o) => ({
      id: o.id,
      orderNumber: o.orderNumber,
      date: o.date,
      status: o.status,
      fee: o.total,
      trackingUrl: o.trackingUrl,
      trackingNumber: o.trackingNumber,
      customerName: o.customerName,
      customerEmail: o.customerEmail,
      address: parseAddress(o.shippingAddress),
      paymentMethod: o.payment?.method ?? null,
      paymentStatus: o.payment?.status ?? null,
      items: o.deliveredVaultItems,
    }));

    const stats = {
      customers: customers.length,
      itemsInVault: held.reduce((n, i) => n + i.quantity, 0),
      valueInVault: held.reduce((n, i) => n + itemsValue([i]), 0),
      toShip: deliveries.filter((d) => ['CONFIRMED', 'PROCESSING'].includes(d.status)).length,
      onTheWay: deliveries.filter((d) => d.status === 'SHIPPED').length,
      awaitingPayment: deliveries.filter((d) => d.status === 'PENDING_PAYMENT').length,
    };

    return NextResponse.json({ stats, customers, deliveries });
  } catch (error) {
    console.error('Failed to load the admin vault:', error);
    return NextResponse.json({ error: 'Failed to load the vault' }, { status: 500 });
  }
}

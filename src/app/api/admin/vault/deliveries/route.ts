import { z } from 'zod';
import { NextRequest, NextResponse, after } from 'next/server';
import prisma from '@/lib/db';
import { isAdminRequest } from '@/lib/admin-session';
import { VaultError, cleanAddress, createDeliveryOrder, deliveryFee } from '@/lib/vault';
import { VAULT_STATUS } from '@/lib/vault-items';
import { sendOrderConfirmedEmails } from '@/lib/order-emails';
import { MAX_SHIPPING_FEE } from '@/lib/shipping-rates';

const address = z.object({
  name: z.string().max(120),
  phone: z.string().max(20),
  address: z.string().max(400),
  city: z.string().max(100),
  state: z.string().max(100),
  pincode: z.string().max(10),
});

const createSchema = z.object({
  userId: z.string(),
  itemIds: z.array(z.string()).min(1).max(200),
  address,
  /** the delivery charge in rupees, settled outside the website (0 = none) */
  fee: z.number().int().min(0).max(MAX_SHIPPING_FEE),
  notifyCustomer: z.boolean().default(true),
});

const quoteSchema = z.object({
  userId: z.string(),
  itemIds: z.array(z.string()).min(1).max(200),
  state: z.string().max(100).default(''),
  city: z.string().max(100).default(''),
});

/** The delivery charge the website would ask for, to pre-fill the charge when the admin arranges a delivery. */
export async function GET(request: NextRequest) {
  try {
    if (!(await isAdminRequest())) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const url = new URL(request.url);
    const parsed = quoteSchema.safeParse({
      userId: url.searchParams.get('userId') ?? '',
      itemIds: (url.searchParams.get('itemIds') ?? '').split(',').filter(Boolean),
      state: url.searchParams.get('state') ?? '',
      city: url.searchParams.get('city') ?? '',
    });
    if (!parsed.success) return NextResponse.json({ error: 'Invalid request' }, { status: 400 });
    const items = await prisma.vaultItem.findMany({
      where: { id: { in: parsed.data.itemIds }, userId: parsed.data.userId, status: VAULT_STATUS.IN_VAULT },
    });
    return NextResponse.json({ fee: await deliveryFee(items, parsed.data.state, parsed.data.city) });
  } catch (error) {
    console.error('Admin vault quote failed:', error);
    return NextResponse.json({ error: 'Could not work out the charge' }, { status: 500 });
  }
}

/**
 * The admin arranges a delivery for a customer who asked outside the website (phone, WhatsApp, Instagram).
 * The items leave the vault and a delivery order is created, ready to be shipped and marked delivered like any order.
 */
export async function POST(request: NextRequest) {
  try {
    if (!(await isAdminRequest())) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const parsed = createSchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return NextResponse.json({ error: 'Invalid delivery details' }, { status: 400 });
    const data = parsed.data;

    const user = await prisma.user.findUnique({ where: { id: data.userId }, select: { id: true, name: true, email: true, role: true } });
    if (!user || user.role !== 'CUSTOMER') return NextResponse.json({ error: 'Customer not found' }, { status: 404 });

    const { order } = await createDeliveryOrder({
      userId: user.id,
      itemIds: data.itemIds,
      address: cleanAddress(data.address),
      customerEmail: user.email,
      customerName: user.name,
      source: 'ADMIN',
      feeOverride: data.fee,
    });

    if (data.notifyCustomer) after(() => sendOrderConfirmedEmails(order.id, { notifyAdmin: false }));

    return NextResponse.json({ success: true, order: { id: order.id, orderNumber: order.orderNumber, status: order.status } });
  } catch (error) {
    if (error instanceof VaultError) return NextResponse.json({ error: error.message }, { status: error.status });
    console.error('Admin vault delivery failed:', error);
    return NextResponse.json({ error: 'Could not create the delivery' }, { status: 500 });
  }
}

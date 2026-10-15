import { z } from 'zod';
import { NextRequest, NextResponse, after } from 'next/server';
import { checkRateLimit } from '@/lib/rate-limit';
import { getSignedInCustomer } from '@/lib/customer-session';
import { VaultError, cleanAddress, createDeliveryOrder } from '@/lib/vault';
import { sendOrderConfirmedEmails } from '@/lib/order-emails';

const schema = z.object({
  itemIds: z.array(z.string()).min(1).max(200),
  address: z.object({
    name: z.string().max(120),
    phone: z.string().max(20),
    address: z.string().max(400),
    city: z.string().max(100),
    state: z.string().max(100),
    pincode: z.string().max(10),
  }),
});

/**
 * The customer asks for items from their vault to be delivered. Creates the delivery order. When there is a delivery charge
 * the response says so and the page takes the payment (the same Razorpay steps as checkout); when delivery is free it is
 * confirmed right here and the store owner is told.
 */
export async function POST(request: NextRequest) {
  try {
    try {
      await checkRateLimit(request, 10, 'vault-delivery');
    } catch {
      return NextResponse.json({ success: false, error: 'Too many requests' }, { status: 429 });
    }

    const customer = await getSignedInCustomer();
    if (!customer) return NextResponse.json({ success: false, error: 'Please sign in to continue' }, { status: 401 });

    const parsed = schema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return NextResponse.json({ success: false, error: 'Invalid delivery details' }, { status: 400 });

    const address = cleanAddress(parsed.data.address);
    const { order, onlineCharge } = await createDeliveryOrder({
      userId: customer.id,
      itemIds: parsed.data.itemIds,
      address,
      customerEmail: customer.email,
      customerName: customer.name,
      source: 'WEBSITE',
    });

    // Nothing to pay online: the request is complete, so tell the customer and the store owner now
    if (!onlineCharge) after(() => sendOrderConfirmedEmails(order.id));

    return NextResponse.json({
      success: true,
      requiresPayment: onlineCharge,
      order: { id: order.id, orderNumber: order.orderNumber, total: order.total, status: order.status },
    });
  } catch (error) {
    if (error instanceof VaultError) {
      return NextResponse.json({ success: false, error: error.message }, { status: error.status });
    }
    console.error('Vault delivery request failed:', error);
    return NextResponse.json({ success: false, error: 'Could not request the delivery. Please try again.' }, { status: 500 });
  }
}

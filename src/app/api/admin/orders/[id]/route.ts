import { z } from 'zod';
import { NextRequest, NextResponse } from 'next/server';
import { getIronSession } from 'iron-session';
import { cookies } from 'next/headers';
import { adminSessionOptions, SessionData } from '@/lib/auth';
import prisma from '@/lib/db';
import { revalidatePath } from 'next/cache';
import { SoldOutError, releaseStock, reserveStock } from '@/lib/stock-reservation';
import { normalizeTrackingNumber, isValidTrackingNumber, TRACKING_NUMBER_HELP } from '@/lib/tracking';
import { syncVaultWithOrderStatus, VaultItemsInUseError, ORDER_KIND } from '@/lib/vault-items';

// Never send password hashes to the browser
const safeUserFields = { id: true, name: true, email: true, phone: true } as const;

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const cookieStore = await cookies();
    const session = await getIronSession<SessionData>(cookieStore, adminSessionOptions);
    if (!session.isLoggedIn || session.role !== 'ADMIN') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const resolvedParams = await params;
    const { id } = resolvedParams;

    const order = await prisma.order.findUnique({
      where: { id },
      include: {
        user: { select: safeUserFields },
        items: { include: { product: { select: { slug: true } } } },
        payment: true,
      },
    });

    if (!order) {
      return NextResponse.json(
        { error: 'Order not found' },
        { status: 404 }
      );
    }

    return NextResponse.json({ order });
  } catch (error) {
    console.error('Failed to fetch order details:', error);
    return NextResponse.json(
      { error: 'Failed to load order details' },
      { status: 500 }
    );
  }
}

const adminOrderUpdateSchema = z.object({
  status: z.enum(['PENDING', 'PENDING_PAYMENT', 'CONFIRMED', 'PROCESSING', 'SHIPPED', 'DELIVERED', 'CANCELLED', 'REFUNDED']),
  trackingUrl: z
    .string()
    .trim()
    .max(1000)
    .refine((v) => v === '' || /^https?:\/\/\S+$/i.test(v), 'Tracking link must start with http:// or https://')
    .optional()
    .nullable(),
  // The courier's reference code (letters and digits). Empty clears it.
  trackingNumber: z
    .string()
    .max(60)
    .refine((v) => normalizeTrackingNumber(v) === '' || isValidTrackingNumber(normalizeTrackingNumber(v)), TRACKING_NUMBER_HELP)
    .optional()
    .nullable(),
  notifyCustomer: z.boolean().optional().default(true),
});

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const cookieStore = await cookies();
    const session = await getIronSession<SessionData>(cookieStore, adminSessionOptions);
    if (!session.isLoggedIn || session.role !== 'ADMIN') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const resolvedParams = await params;
    const { id } = resolvedParams;
    const body = await request.json();

    const result = adminOrderUpdateSchema.safeParse(body);
    if (!result.success) {
      return NextResponse.json({ error: result.error.issues[0]?.message || 'Invalid status' }, { status: 400 });
    }
    const { status, notifyCustomer } = result.data;

    const existing = await prisma.order.findUnique({
      where: { id },
      include: { items: true, payment: true },
    });
    if (!existing) {
      return NextResponse.json({ error: 'Order not found' }, { status: 404 });
    }

    // undefined = leave unchanged, '' / null = clear
    const trackingUrl =
      result.data.trackingUrl === undefined ? existing.trackingUrl : result.data.trackingUrl || null;
    const trackingNumber =
      result.data.trackingNumber === undefined ? existing.trackingNumber : normalizeTrackingNumber(result.data.trackingNumber) || null;

    // Orders placed with stock reservation (stockHeldUntil set) track it in stockReserved.
    // Older orders deducted stock when a COD order was placed or an online payment was captured.
    const usesReservation = existing.stockHeldUntil !== null;
    // A vault delivery ships items whose stock was taken when they were bought: it never moves stock
    const stockWasDeducted = existing.kind === ORDER_KIND.DELIVERY
      ? false
      : usesReservation
      ? existing.stockReserved
      : existing.payment?.method === 'cod' || !!existing.payment?.capturedAt;
    let stockChange = 0; // +1 = put items back, -1 = take items out again
    if (stockWasDeducted && status === 'CANCELLED' && existing.status !== 'CANCELLED') stockChange = 1;
    if (stockWasDeducted && existing.status === 'CANCELLED' && status !== 'CANCELLED') stockChange = -1;

    const order = await prisma.$transaction(async (tx) => {
      // Only apply if nobody else changed the status in the meantime
      const updated = await tx.order.updateMany({
        where: { id, status: existing.status },
        data: { status, trackingUrl, trackingNumber },
      });
      if (updated.count === 0) {
        throw new Error('STATUS_CONFLICT');
      }

      // Keep the customer's vault in step: a delivered delivery marks its items delivered, a cancelled one puts them
      // back in the vault, a cancelled vault purchase takes its items out
      await syncVaultWithOrderStatus(tx, existing, status);

      // Cash on delivery: the money is collected when the order is delivered
      if (status === 'DELIVERED' && existing.payment?.method === 'cod') {
        await tx.payment.updateMany({
          where: { orderId: id, status: 'UNPAID' },
          data: { status: 'CAPTURED', capturedAt: new Date() },
        });
      }

      if (stockChange !== 0 && usesReservation) {
        if (stockChange > 0) {
          await releaseStock(tx, id);
        } else {
          // Restoring a cancelled order needs the stock again — fails if it has sold out meanwhile
          await reserveStock(
            tx,
            existing.items.map((i) => ({ productId: i.productId, variantId: i.variantId, quantity: i.quantity, name: i.name }))
          );
          await tx.order.update({ where: { id }, data: { stockReserved: true } });
        }
      } else if (stockChange !== 0) {
        for (const item of existing.items) {
          const data = stockChange > 0
            ? { stock: { increment: item.quantity } }
            : { stock: { decrement: item.quantity } };
          await tx.product.update({ where: { id: item.productId }, data });
          if (item.variantId) {
            await tx.productVariant.updateMany({ where: { id: item.variantId }, data });
          }
        }
      }

      return tx.order.findUniqueOrThrow({
        where: { id },
        include: {
          user: { select: safeUserFields },
          items: true,
          payment: true,
        },
      });
    }, { maxWait: 10000, timeout: 30000 });

    if (stockChange !== 0) {
      revalidatePath('/shop');
      revalidatePath('/');
    }

    // Send notification email. Awaited on purpose: on Vercel, un-awaited
    // promises are dropped once the response is sent, so the email never goes out.
    const statusChanged = existing.status !== status;
    const trackingChanged = (existing.trackingUrl || null) !== (trackingUrl || null) || (existing.trackingNumber || null) !== (trackingNumber || null);
    let emailSent: boolean | null = null; // null = no email needed

    if (notifyCustomer && order.customerEmail) {
      const { sendOrderConfirmationEmail, sendOrderShippedEmail, sendOrderDeliveredEmail } = await import('@/lib/email');

      if (status === 'CONFIRMED' && statusChanged) {
        emailSent = await sendOrderConfirmationEmail(order.customerEmail, {
          orderNumber: order.orderNumber,
          customerName: order.customerName,
          mrpTotal: order.mrpTotal,
          firstOrderDiscount: order.firstOrderDiscount,
          couponDiscount: order.couponDiscount,
          couponCode: order.couponCode,
          couponLabel: order.couponLabel,
          gifts: Array.isArray(order.gifts) ? (order.gifts as any[]).map((g) => ({ name: g.name, quantity: g.quantity })) : [],
          items: order.items.map(item => ({
            name: item.name,
            quantity: item.quantity,
            price: item.price,
            variantName: item.variantName,
            isGift: item.isGift,
            mrp: item.mrp,
          })),
          subtotal: order.subtotal,
          discount: order.discount,
          shipping: order.shipping,
          total: order.total,
          shippingAddress: order.shippingAddress,
          paymentMethod: order.payment?.method,
          kind: order.kind,
        });
      } else if (status === 'SHIPPED' && (statusChanged || trackingChanged)) {
        emailSent = await sendOrderShippedEmail(order.customerEmail, {
          orderNumber: order.orderNumber,
          customerName: order.customerName,
          trackingNumber: order.trackingNumber,
          trackingUrl: order.trackingUrl,
        });
      } else if (status === 'DELIVERED' && statusChanged) {
        emailSent = await sendOrderDeliveredEmail(order.customerEmail, {
          orderNumber: order.orderNumber,
          customerName: order.customerName,
        });
      }
    }

    return NextResponse.json({ success: true, order, emailSent });
  } catch (error: any) {
    if (error instanceof SoldOutError) {
      return NextResponse.json(
        { error: `Can't restore this order — "${error.itemName}" no longer has enough stock.` },
        { status: 409 }
      );
    }
    if (error instanceof VaultItemsInUseError) {
      return NextResponse.json(
        { error: 'Some of the items from this vault purchase are already part of a delivery. Cancel that delivery first.' },
        { status: 409 }
      );
    }
    if (error?.message === 'STATUS_CONFLICT') {
      return NextResponse.json(
        { error: 'This order was updated by someone else. Please refresh and try again.' },
        { status: 409 }
      );
    }
    console.error('Failed to update order:', error);
    return NextResponse.json(
      { error: 'Failed to update order' },
      { status: 500 }
    );
  }
}

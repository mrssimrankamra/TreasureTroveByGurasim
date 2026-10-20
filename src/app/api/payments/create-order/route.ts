import { NextRequest, NextResponse } from 'next/server';
import { getIronSession } from 'iron-session';
import { cookies } from 'next/headers';
import prisma from '@/lib/db';
import { sessionOptions, SessionData } from '@/lib/auth';
import { getRazorpay } from '@/lib/razorpay';
import { z } from 'zod';
import { checkRateLimit } from '@/lib/rate-limit';
import { cancelUnpaidOrder } from '@/lib/stock-reservation';
import { MIN_ORDER_VALUE, minOrderMessage } from '@/data/policies';

const createOrderSchema = z.object({
  orderId: z.string(),
});

export async function POST(request: NextRequest) {
  try {
    try {
      await checkRateLimit(request, 10, 'payment-create-order');
    } catch (e) {
      return NextResponse.json({ success: false, error: 'Too many requests' }, { status: 429 });
    }

    const cookieStore = await cookies();
    const session = await getIronSession<SessionData>(cookieStore, sessionOptions);

    if (!session.isLoggedIn) {
      return NextResponse.json(
        { success: false, error: 'Please log in to proceed' },
        { status: 401 }
      );
    }

    const body = await request.json();
    const result = createOrderSchema.safeParse(body);

    if (!result.success) {
      return NextResponse.json(
        { success: false, error: 'Invalid data' },
        { status: 400 }
      );
    }

    const { orderId } = result.data;

    // Fetch the order from DB
    const order = await prisma.order.findUnique({
      where: { id: orderId },
      include: { payment: true },
    });

    if (!order) {
      return NextResponse.json(
        { success: false, error: 'Order not found' },
        { status: 404 }
      );
    }

    // Verify ownership
    if (order.customerId !== session.userId) {
      return NextResponse.json(
        { success: false, error: 'Unauthorized' },
        { status: 403 }
      );
    }

    // Guard against invalid states
    if (order.status === 'CONFIRMED' || order.status === 'SHIPPED' || order.status === 'DELIVERED') {
       return NextResponse.json(
        { success: false, error: 'Order is already processed' },
        { status: 400 }
      );
    }

    if (order.status === 'CANCELLED') {
       return NextResponse.json(
        { success: false, error: 'Order is cancelled' },
        { status: 400 }
      );
    }

    if (order.payment && order.payment.status === 'CAPTURED') {
      return NextResponse.json(
        { success: false, error: 'Payment already captured' },
        { status: 400 }
      );
    }

    // The items are held for the customer only while the reservation is active
    if (order.status !== 'PENDING_PAYMENT') {
      return NextResponse.json(
        { success: false, error: 'This order can no longer be paid. Please place it again.' },
        { status: 400 }
      );
    }
    // A vault delivery holds items that are already paid for (no stock is reserved), only for a few minutes
    const isDelivery = order.kind === 'VAULT_DELIVERY';
    if ((!isDelivery && !order.stockReserved) || !order.stockHeldUntil || order.stockHeldUntil.getTime() <= Date.now()) {
      await cancelUnpaidOrder(order.id, 'Payment window expired');
      return NextResponse.json(
        {
          success: false,
          error: isDelivery
            ? 'The time to pay for this delivery has run out. Please request the delivery again.'
            : 'Your items were held for a limited time and the hold has expired. Please place your order again.',
        },
        { status: 409 }
      );
    }

    // Never start a payment for an order below the minimum order value
    // (a vault purchase has no minimum, and a vault delivery's minimum was checked when it was requested)
    if (!isDelivery && order.kind !== 'VAULT' && order.subtotal < MIN_ORDER_VALUE) {
      await cancelUnpaidOrder(order.id, 'Below the minimum order value');
      return NextResponse.json(
        { success: false, error: minOrderMessage(order.subtotal), code: 'MIN_ORDER_VALUE' },
        { status: 400 }
      );
    }

    const amountPaise = order.total * 100;

    // Create Razorpay order
    const razorpay = getRazorpay();
    const razorpayOrder = await razorpay.orders.create({
      amount: amountPaise, // Razorpay expects paise
      currency: 'INR',
      receipt: order.orderNumber,
      notes: {
        orderId: order.id,
        orderNumber: order.orderNumber,
        customerEmail: order.customerEmail,
      },
    });

    // Store Razorpay order ID in our payment record
    if (order.payment) {
      await prisma.payment.update({
        where: { id: order.payment.id },
        data: {
          razorpayOrderId: razorpayOrder.id,
          amountPaise: amountPaise,
        },
      });
    } else {
      await prisma.payment.create({
        data: {
          orderId: order.id,
          amount: order.total,
          amountPaise: amountPaise,
          currency: 'INR',
          method: 'online',
          status: 'UNPAID',
          razorpayOrderId: razorpayOrder.id,
        },
      });
    }

    return NextResponse.json({
      success: true,
      razorpayOrderId: razorpayOrder.id,
      amount: razorpayOrder.amount,
      currency: razorpayOrder.currency,
      orderNumber: order.orderNumber,
      keyId: process.env.RAZORPAY_KEY_ID // return key ID to frontend so it doesn't need to be hardcoded
    });
  } catch (error: any) {
    console.error('Create Razorpay order error:', error);

    // Handle missing credentials gracefully
    if (error.message?.includes('credentials not configured')) {
      return NextResponse.json(
        { success: false, error: 'Online payments are temporarily unavailable. Please try again shortly.' },
        { status: 503 }
      );
    }

    return NextResponse.json(
      { success: false, error: 'Failed to create payment order' },
      { status: 500 }
    );
  }
}

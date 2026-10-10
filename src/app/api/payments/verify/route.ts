import { NextRequest, NextResponse, after } from 'next/server';
import { getIronSession } from 'iron-session';
import { cookies } from 'next/headers';
import { z } from 'zod';
import { sessionOptions, SessionData } from '@/lib/auth';
import { checkRateLimit } from '@/lib/rate-limit';
import { verifyPaymentSignature, verifyPaymentViaAPI } from '@/lib/razorpay';
import prisma from '@/lib/db';
import { confirmCapturedPayment } from '@/lib/payment-confirmation';

const verifySchema = z.object({
  razorpay_order_id: z.string(),
  razorpay_payment_id: z.string(),
  razorpay_signature: z.string(),
  orderId: z.string(),
});

export async function POST(request: NextRequest) {
  try {
    try {
      await checkRateLimit(request, 10, 'payment-verify');
    } catch (e) {
      return NextResponse.json({ success: false, message: 'Too many requests' }, { status: 429 });
    }

    const cookieStore = await cookies();
    const session = await getIronSession<SessionData>(cookieStore, sessionOptions);
    
    if (!session.isLoggedIn || !session.userId) {
      return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const parsedBody = verifySchema.safeParse(body);
    if (!parsedBody.success) {
      return NextResponse.json({ success: false, message: 'Invalid request data' }, { status: 400 });
    }

    const { razorpay_order_id, razorpay_payment_id, razorpay_signature, orderId } = parsedBody.data;

    const order = await prisma.order.findUnique({
      where: { id: orderId },
      include: {
        payment: true,
        items: true, // The relation in Prisma is 'items', not 'orderItems'
      },
    });

    if (!order || !order.payment) {
      return NextResponse.json({ success: false, message: 'Order or payment record not found' }, { status: 404 });
    }

    if (order.customerId !== session.userId) {
      return NextResponse.json({ success: false, message: 'Unauthorized access to order' }, { status: 403 });
    }

    if (order.payment.status === 'CAPTURED') {
      return NextResponse.json({ success: true, message: 'Payment already verified' });
    }

    if (order.payment.razorpayOrderId !== razorpay_order_id) {
      return NextResponse.json({ success: false, message: 'Payment order ID mismatch' }, { status: 400 });
    }

    const isSignatureValid = verifyPaymentSignature({
      orderId: razorpay_order_id,
      paymentId: razorpay_payment_id,
      signature: razorpay_signature,
    });
    
    if (!isSignatureValid) {
      return NextResponse.json({ success: false, message: 'Invalid payment signature' }, { status: 400 });
    }

    const apiResult = await verifyPaymentViaAPI(razorpay_payment_id);
    if (!apiResult.verified) {
      return NextResponse.json({ success: false, message: 'Payment verification failed at gateway' }, { status: 400 });
    }
    if (apiResult.status !== 'captured') {
      return NextResponse.json({ success: false, message: 'Payment not captured' }, { status: 400 });
    }
    if (apiResult.amount !== order.payment.amountPaise) {
      return NextResponse.json({ success: false, message: 'Payment amount mismatch' }, { status: 400 });
    }
    if (apiResult.currency !== 'INR') {
      return NextResponse.json({ success: false, message: 'Payment currency mismatch' }, { status: 400 });
    }
    if (apiResult.orderId !== razorpay_order_id) {
      return NextResponse.json({ success: false, message: 'API order ID mismatch' }, { status: 400 });
    }

    const outcome = await confirmCapturedPayment({
      paymentId: order.payment.id,
      orderId,
      razorpayPaymentId: razorpay_payment_id,
      method: apiResult.method,
    });

    if (outcome === 'SOLD_OUT_REFUNDED') {
      const error = 'Sorry, this item just sold out before your payment completed. Your payment has been refunded automatically and should reach you in 5–7 business days.';
      return NextResponse.json({ success: false, error, message: error, refunded: true });
    }
    const capturedNow = outcome === 'CONFIRMED';

    try {
      // Only the request that captured the payment sends the email (avoids duplicates with the webhook).
      // after() keeps the serverless function alive until the email is sent.
      if (capturedNow && order.customerEmail) {
        const { sendOrderConfirmationEmail } = await import('@/lib/email');
        after(() => sendOrderConfirmationEmail(order.customerEmail, {
          orderNumber: order.orderNumber,
          customerName: order.customerName,
          mrpTotal: order.mrpTotal,
          firstOrderDiscount: order.firstOrderDiscount,
          couponDiscount: order.couponDiscount,
          couponCode: order.couponCode,
          couponLabel: order.couponLabel,
          gifts: Array.isArray(order.gifts) ? (order.gifts as any[]).map((g) => ({ name: g.name, quantity: g.quantity })) : [],
          items: order.items.map((item: any) => ({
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
          paymentMethod: 'online',
        }).catch(err => {
          console.error('Failed to send confirmation email', err);
        }));
      }
    } catch (e) {
      console.error('Error initiating email', e);
    }

    return NextResponse.json({ success: true, message: 'Payment verified and order confirmed' });

  } catch (error) {
    console.error('Payment verification error:', error);
    return NextResponse.json({ success: false, message: 'Payment verification failed' }, { status: 500 });
  }
}

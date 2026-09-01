import { NextRequest, NextResponse } from 'next/server';
import { getIronSession } from 'iron-session';
import { cookies } from 'next/headers';
import prisma from '@/lib/db';
import { adminSessionOptions, SessionData } from '@/lib/auth';
import { getRazorpay } from '@/lib/razorpay';
import { z } from 'zod';

const refundSchema = z.object({
  orderId: z.string(),
  amount: z.number().int().positive().optional(), // Optional: if omitted, full refund
  reason: z.string().optional(),
});

export async function POST(request: NextRequest) {
  try {
    const cookieStore = await cookies();
    const session = await getIronSession<SessionData>(cookieStore, adminSessionOptions);

    if (!session.isLoggedIn || session.role !== 'ADMIN') {
      return NextResponse.json(
        { success: false, error: 'Unauthorized' },
        { status: 403 }
      );
    }

    const body = await request.json();
    const result = refundSchema.safeParse(body);

    if (!result.success) {
      return NextResponse.json(
        { success: false, error: 'Invalid request data' },
        { status: 400 }
      );
    }

    const { orderId, amount, reason } = result.data;

    const order = await prisma.order.findUnique({
      where: { id: orderId },
      include: { payment: true },
    });

    if (!order || !order.payment) {
      return NextResponse.json(
        { success: false, error: 'Order or payment not found' },
        { status: 404 }
      );
    }

    const payment = order.payment;

    if (payment.status !== 'CAPTURED' && payment.status !== 'PARTIALLY_REFUNDED') {
      return NextResponse.json(
        { success: false, error: 'Payment is not in a refundable state' },
        { status: 400 }
      );
    }

    if (!payment.razorpayPaymentId) {
      return NextResponse.json(
        { success: false, error: 'No Razorpay payment ID associated with this order' },
        { status: 400 }
      );
    }

    const maxRefundable = payment.amount - payment.refundedAmount;
    const refundAmount = amount ? amount : maxRefundable;

    if (refundAmount <= 0 || refundAmount > maxRefundable) {
      return NextResponse.json(
        { success: false, error: 'Invalid refund amount' },
        { status: 400 }
      );
    }

    // Call Razorpay to initiate refund
    const razorpay = getRazorpay();
    const refundData: any = {
      amount: refundAmount * 100, // Razorpay expects paise
      notes: {
        orderId: order.id,
        reason: reason || 'Customer requested refund',
      },
    };

    const razorpayRefund = await razorpay.payments.refund(payment.razorpayPaymentId, refundData);

    // Save initial refund state. The webhook will handle final confirmation.
    await prisma.refund.create({
      data: {
        paymentId: payment.id,
        razorpayRefundId: razorpayRefund.id,
        amount: refundAmount,
        status: 'CREATED',
        reason: reason || 'Admin initiated',
      },
    });

    return NextResponse.json({
      success: true,
      message: 'Refund initiated successfully',
      refundId: razorpayRefund.id,
    });

  } catch (error: any) {
    console.error('Refund initiation error:', error);
    return NextResponse.json(
      { success: false, error: error.description || 'Failed to initiate refund' },
      { status: 500 }
    );
  }
}

import { NextRequest, NextResponse } from 'next/server';
import { getIronSession } from 'iron-session';
import { cookies } from 'next/headers';
import { z } from 'zod';
import prisma from '@/lib/db';
import { sessionOptions, SessionData } from '@/lib/auth';
import { checkRateLimit } from '@/lib/rate-limit';
import { cancelUnpaidOrder } from '@/lib/stock-reservation';

const cancelSchema = z.object({ orderId: z.string() });

// Called when the customer closes the payment popup without paying: releases the held items right away.
export async function POST(request: NextRequest) {
  try {
    try {
      await checkRateLimit(request, 20, 'payment-cancel');
    } catch {
      return NextResponse.json({ success: false, error: 'Too many requests' }, { status: 429 });
    }

    const cookieStore = await cookies();
    const session = await getIronSession<SessionData>(cookieStore, sessionOptions);
    if (!session.isLoggedIn || !session.userId) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    const parsed = cancelSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json({ success: false, error: 'Invalid data' }, { status: 400 });
    }

    const order = await prisma.order.findUnique({
      where: { id: parsed.data.orderId },
      select: { customerId: true },
    });
    if (!order || order.customerId !== session.userId) {
      return NextResponse.json({ success: false, error: 'Order not found' }, { status: 404 });
    }

    // Only cancels while still unpaid; a paid order is never touched
    const cancelled = await cancelUnpaidOrder(parsed.data.orderId, 'Payment cancelled by customer');
    return NextResponse.json({ success: true, cancelled });
  } catch (error) {
    console.error('Payment cancel error:', error);
    return NextResponse.json({ success: false, error: 'Failed to cancel' }, { status: 500 });
  }
}

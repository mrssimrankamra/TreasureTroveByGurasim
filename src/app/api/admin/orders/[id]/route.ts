import { z } from 'zod';
import { NextRequest, NextResponse } from 'next/server';
import { getIronSession } from 'iron-session';
import { cookies } from 'next/headers';
import { adminSessionOptions, SessionData } from '@/lib/auth';
import prisma from '@/lib/db';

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
        user: true,
        items: true,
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
      return NextResponse.json({ error: 'Invalid status' }, { status: 400 });
    }
    const { status } = result.data;

    const order = await prisma.order.update({
      where: { id },
      data: {
        status: body.status,
      },
      include: {
        user: true,
        items: true,
        payment: true,
      }
    });

    // Send status notification emails (fire-and-forget, don't block response)
    const newStatus = body.status?.toUpperCase();
    if (order.customerEmail && newStatus) {
      const { sendOrderConfirmationEmail, sendOrderShippedEmail, sendOrderDeliveredEmail } = await import('@/lib/email');

      if (newStatus === 'CONFIRMED') {
        sendOrderConfirmationEmail(order.customerEmail, {
          orderNumber: order.orderNumber,
          customerName: order.customerName,
          items: order.items.map(item => ({
            name: item.name,
            quantity: item.quantity,
            price: item.price,
            variantName: item.variantName,
          })),
          subtotal: order.subtotal,
          discount: order.discount,
          shipping: order.shipping,
          total: order.total,
          shippingAddress: order.shippingAddress,
          paymentMethod: order.payment?.method,
        }).catch(console.error);
      } else if (newStatus === 'SHIPPED') {
        sendOrderShippedEmail(order.customerEmail, {
          orderNumber: order.orderNumber,
          customerName: order.customerName,
        }).catch(console.error);
      } else if (newStatus === 'DELIVERED') {
        sendOrderDeliveredEmail(order.customerEmail, {
          orderNumber: order.orderNumber,
          customerName: order.customerName,
        }).catch(console.error);
      }
    }

    return NextResponse.json({ success: true, order });
  } catch (error) {
    console.error('Failed to update order:', error);
    return NextResponse.json(
      { error: 'Failed to update order' },
      { status: 500 }
    );
  }
}

import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/db';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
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

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const resolvedParams = await params;
    const { id } = resolvedParams;
    const body = await request.json();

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

import { NextRequest, NextResponse } from 'next/server';
import { getIronSession } from 'iron-session';
import { cookies } from 'next/headers';
import prisma from '@/lib/db';
import { sessionOptions, SessionData } from '@/lib/auth';

import { z } from 'zod';
import { checkRateLimit } from '@/lib/rate-limit';

const orderItemSchema = z.object({
  productId: z.string(),
  variantId: z.string().nullable().optional(),
  variantName: z.string().nullable().optional(),
  name: z.string(),
  quantity: z.number().int().positive(),
  price: z.number().int().nonnegative(),
});

const shippingAddressSchema = z.object({
  name: z.string().optional(),
  firstName: z.string().optional(),
  lastName: z.string().optional(),
  email: z.string().email().optional(),
  phone: z.string().optional(),
  address: z.string().optional(),
  city: z.string().optional(),
  state: z.string().optional(),
  pincode: z.string().optional(),
}).catchall(z.any()); // allow other fields for now to prevent breaking existing checkout

const orderSchema = z.object({
  items: z.array(orderItemSchema).min(1),
  shippingAddress: shippingAddressSchema,
  paymentMethod: z.enum(['cod', 'online']).optional(),
  couponCode: z.string().optional().nullable(),
});

export async function POST(request: NextRequest) {
  try {
    try {
      await checkRateLimit(request, 10, 'create-order');
    } catch (e) {
      return NextResponse.json({ success: false, error: 'Too many requests' }, { status: 429 });
    }

    const cookieStore = await cookies();
    const session = await getIronSession<SessionData>(cookieStore, sessionOptions);

    if (!session.isLoggedIn) {
      return NextResponse.json(
        { success: false, error: 'Please log in to place an order' },
        { status: 401 }
      );
    }

    const body = await request.json();
    const result = orderSchema.safeParse(body);
    
    if (!result.success) {
      return NextResponse.json(
        { success: false, error: 'Invalid order data' },
        { status: 400 }
      );
    }

    const { items, shippingAddress, paymentMethod, couponCode } = result.data;

    // Re-validate prices and stock from DB
    const productIds = items.map((item: any) => item.productId);
    const products = await prisma.product.findMany({
      where: { id: { in: productIds } },
    });

    let subtotal = 0;
    const orderItems: any[] = [];

    for (const item of items) {
      const product = products.find((p) => p.id === item.productId);
      if (!product) {
        return NextResponse.json(
          { success: false, error: `Product "${item.name}" is no longer available` },
          { status: 400 }
        );
      }
      if (product.stock < item.quantity) {
        return NextResponse.json(
          { success: false, error: `Insufficient stock for "${product.name}"` },
          { status: 400 }
        );
      }

      subtotal += product.price * item.quantity;
      orderItems.push({
        productId: product.id,
        variantId: item.variantId || null,
        variantName: item.variantName || null,
        name: product.name,
        quantity: item.quantity,
        price: product.price,
        image: product.images[0] || '',
      });
    }

    // Apply coupon discount
    let discount = 0;
    let appliedCouponId: string | null = null;
    if (couponCode) {
      const coupon = await prisma.coupon.findUnique({
        where: { code: couponCode.toUpperCase() },
      });
      if (coupon && coupon.isActive) {
        if (coupon.type === 'PERCENTAGE') {
          discount = Math.round((subtotal * coupon.discount) / 100);
        } else {
          discount = Math.min(coupon.discount, subtotal);
        }
        appliedCouponId = coupon.id;
      }
    }

    // Calculate shipping
    const shipping = subtotal > 999 ? 0 : 99;
    const total = subtotal - discount + shipping;

    // Generate order number
    const orderCount = await prisma.order.count();
    const orderNumber = `TT${String(orderCount + 1).padStart(5, '0')}`;

    // Create order in a transaction
    const order = await prisma.$transaction(async (tx) => {
      // Create the order
      const newOrder = await tx.order.create({
        data: {
          orderNumber,
          customerId: session.userId,
          customerName: shippingAddress.name || `${shippingAddress.firstName} ${shippingAddress.lastName}`,
          customerEmail: shippingAddress.email || session.email || '',
          date: new Date(),
          subtotal,
          discount,
          shipping,
          total,
          status: paymentMethod === 'cod' ? 'CONFIRMED' : 'PENDING',
          shippingAddress: JSON.stringify(shippingAddress),
          items: {
            create: orderItems,
          },
          payment: {
            create: {
              amount: total,
              method: paymentMethod || 'cod',
              status: paymentMethod === 'cod' ? 'PENDING' : 'UNPAID',
            },
          },
        },
        include: {
          items: true,
          payment: true,
        },
      });

      // Decrement stock only for COD orders immediately.
      // For online payments, stock is decremented after payment verification.
      if (paymentMethod === 'cod') {
        for (const item of orderItems) {
          await tx.product.update({
            where: { id: item.productId },
            data: { stock: { decrement: item.quantity } },
          });
          if (item.variantId) {
            await tx.productVariant.update({
              where: { id: item.variantId },
              data: { stock: { decrement: item.quantity } },
            });
          }
        }
      }

      // Record coupon usage if applicable
      if (appliedCouponId) {
        await tx.coupon.update({
          where: { id: appliedCouponId },
          data: { usedCount: { increment: 1 } },
        });
        await tx.couponUsage.create({
          data: {
            couponId: appliedCouponId,
            orderId: newOrder.id,
          },
        });
      }

      return newOrder;
    }, {
      maxWait: 10000,
      timeout: 30000,
    });

    // Send confirmation email for COD orders (already CONFIRMED status)
    if (paymentMethod === 'cod' && order.customerEmail) {
      const { sendOrderConfirmationEmail } = await import('@/lib/email');
      sendOrderConfirmationEmail(order.customerEmail, {
        orderNumber: order.orderNumber,
        customerName: order.customerName,
        items: order.items.map((item: any) => ({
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
        paymentMethod: 'cod',
      }).catch(console.error);
    }

    return NextResponse.json({
      success: true,
      order: {
        id: order.id,
        orderNumber: order.orderNumber,
        total: order.total,
        status: order.status,
      },
    });
  } catch (error) {
    console.error('Order creation error:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to create order' },
      { status: 500 }
    );
  }
}

import { NextRequest, NextResponse } from 'next/server';
import { getIronSession } from 'iron-session';
import { cookies } from 'next/headers';
import prisma from '@/lib/db';
import { sessionOptions, SessionData } from '@/lib/auth';

import { z } from 'zod';
import { checkRateLimit } from '@/lib/rate-limit';
import { calculateShipping } from '@/data/policies';
import {
  HOLD_MINUTES,
  SoldOutError,
  cancelUnpaidOrder,
  releaseExpiredHolds,
  reserveStock,
} from '@/lib/stock-reservation';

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
  paymentMethod: z.literal('online').optional(), // prepaid online payment only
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

    const { items, shippingAddress, couponCode } = result.data;

    // Shipping depends on the delivery state, so it must be provided
    if (!shippingAddress.state?.trim()) {
      return NextResponse.json(
        { success: false, error: 'Please select your state to calculate shipping' },
        { status: 400 }
      );
    }

    // Free up stock held by abandoned checkouts, including this customer's own earlier attempts,
    // so they never block this order
    try {
      await releaseExpiredHolds();
      const ownPending = await prisma.order.findMany({
        where: { customerId: session.userId, status: 'PENDING_PAYMENT', stockReserved: true },
        select: { id: true },
      });
      for (const { id } of ownPending) {
        await cancelUnpaidOrder(id, 'Replaced by a new checkout');
      }
    } catch (error) {
      console.error('Failed to release stale stock holds:', error);
    }

    // Re-validate prices and stock from DB
    const productIds = items.map((item: any) => item.productId);
    const products = await prisma.product.findMany({
      where: { id: { in: productIds }, isActive: true, deletedAt: null },
      include: { variants: true },
    });

    let subtotal = 0;
    let mrpTotal = 0;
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

      // Variant must belong to this product and have enough stock
      let variant: (typeof product.variants)[number] | null = null;
      if (item.variantId) {
        variant = product.variants.find((v) => v.id === item.variantId) || null;
        if (!variant) {
          return NextResponse.json(
            { success: false, error: `The selected option for "${product.name}" is no longer available` },
            { status: 400 }
          );
        }
        if (variant.stock < item.quantity) {
          return NextResponse.json(
            { success: false, error: `Insufficient stock for "${product.name}" (${variant.name})` },
            { status: 400 }
          );
        }
      } else if (product.hasVariants && product.variants.length > 0) {
        return NextResponse.json(
          { success: false, error: `Please select an option for "${product.name}"` },
          { status: 400 }
        );
      }

      subtotal += product.price * item.quantity;
      mrpTotal += (product.originalPrice || product.price) * item.quantity;
      orderItems.push({
        productId: product.id,
        variantId: variant?.id || null,
        variantName: variant?.name || null,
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
        // Check expiry
        if (coupon.expiry && new Date(coupon.expiry) < new Date()) {
          // Coupon expired, ignore silently
        } else if (coupon.usageLimit && coupon.usedCount >= coupon.usageLimit) {
          // Coupon exhausted, ignore silently
        } else {
          // Same calculation as /api/coupons/validate so the customer pays what checkout showed
          if (coupon.type === 'PERCENTAGE') {
            const base = coupon.appliesOn === 'MRP' ? mrpTotal : subtotal;
            discount = Math.min(Math.round((base * coupon.discount) / 100), subtotal);
          } else {
            discount = Math.min(coupon.discount, subtotal);
          }
          appliedCouponId = coupon.id;
        }
      }
    }

    // Apply first-order discount (server-side verified)
    let firstOrderDiscount = 0;
    if (session.userId) {
      const userOrderCount = await prisma.order.count({
        where: { customerId: session.userId, status: { not: 'CANCELLED' } },
      });
      if (userOrderCount === 0) {
        // User has never ordered — apply the first-order discount configured in
        // Admin → Coupons (same key and default as /api/promo-messages shows at checkout)
        const firstOrderSetting = await prisma.siteSettings.findUnique({
          where: { key: 'promo_first_order_discount' },
        });
        let pct = 10;
        if (firstOrderSetting) {
          const parsed = parseInt(firstOrderSetting.value, 10);
          if (!isNaN(parsed)) pct = parsed;
        }
        if (pct > 0 && pct <= 100) {
          firstOrderDiscount = Math.round((subtotal * pct) / 100);
        }
      }
    }

    // Total discount = coupon + first-order
    const totalDiscount = Math.min(discount + firstOrderDiscount, subtotal);

    // Calculate shipping using admin-configured threshold
    let freeShippingThreshold = 1499; // same default as /api/promo-messages
    const shippingSetting = await prisma.siteSettings.findUnique({
      where: { key: 'promo_free_shipping_threshold' },
    });
    if (shippingSetting) {
      const parsed = parseInt(shippingSetting.value, 10);
      if (!isNaN(parsed) && parsed >= 0) {
        freeShippingThreshold = parsed;
      }
    }
    const shipping = calculateShipping({ state: shippingAddress.state, subtotal, freeShippingThreshold });
    const total = Math.max(0, subtotal - totalDiscount + shipping);

    let order = null;
    let retries = 0;
    while (!order) {
      try {
        const orderCount = await prisma.order.count();
        // Generate a more unique order number using timestamp and random string to avoid collisions
        const randomStr = Math.random().toString(36).substring(2, 6).toUpperCase();
        const orderNumber = `TT${String(orderCount + 1 + retries).padStart(5, '0')}-${randomStr}`;

        order = await prisma.$transaction(async (tx) => {
          // One checkout per customer at a time: a second simultaneous request waits here, then sees the
          // first order and loses the first-order discount instead of getting it twice
          await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${session.userId}))`;

          // Double check coupon usage atomically inside transaction if there is a limit
          if (couponCode && appliedCouponId) {
             const coupon = await tx.coupon.findUnique({ where: { id: appliedCouponId } });
             if (coupon && coupon.usageLimit && coupon.usedCount >= coupon.usageLimit) {
                 throw new Error("COUPON_EXHAUSTED");
             }
          }

          // Double check first order atomically inside transaction
          if (firstOrderDiscount > 0 && session.userId) {
             const userOrderCount = await tx.order.count({
               where: { customerId: session.userId, status: { not: 'CANCELLED' } },
             });
             if (userOrderCount > 0) {
                 throw new Error("NOT_FIRST_ORDER");
             }
          }

          const newOrder = await tx.order.create({
            data: {
              orderNumber,
              customerId: session.userId,
              customerName: shippingAddress.name || `${shippingAddress.firstName} ${shippingAddress.lastName}`,
              customerEmail: shippingAddress.email || session.email || '',
              date: new Date(),
              subtotal,
              discount: totalDiscount,
              shipping,
              total,
              status: 'PENDING_PAYMENT',
              // Items are held for the customer while they pay
              stockReserved: true,
              stockHeldUntil: new Date(Date.now() + HOLD_MINUTES * 60 * 1000),
              shippingAddress: JSON.stringify(shippingAddress),
              items: {
                create: orderItems,
              },
              payment: {
                create: {
                  amount: total,
                  method: 'online',
                  status: 'UNPAID',
                },
              },
            },
            include: {
              items: true,
              payment: true,
            },
          });

          // Take the stock now (atomic: only succeeds if enough is left). Throws SoldOutError for the
          // loser of a race for the last piece, which rolls this whole order back.
          await reserveStock(tx, orderItems);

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
      } catch (err: any) {
        if (err instanceof SoldOutError) {
           return NextResponse.json(
             { success: false, error: `Sorry, "${err.itemName}" just sold out. Please remove it from your cart to continue.` },
             { status: 409 }
           );
        }
        if (err.message === "COUPON_EXHAUSTED") {
           return NextResponse.json({ success: false, error: 'The applied coupon has expired or reached its usage limit.' }, { status: 400 });
        }
        if (err.message === "NOT_FIRST_ORDER") {
           return NextResponse.json({ success: false, error: 'The first-order discount is no longer applicable to this account.' }, { status: 400 });
        }
        if (err.code === 'P2002') {
          // Unique constraint failed, retry generating order number
          retries++;
          if (retries > 5) {
             return NextResponse.json({ success: false, error: 'System is too busy, please try again.' }, { status: 500 });
          }
          continue;
        }
        throw err;
      }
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

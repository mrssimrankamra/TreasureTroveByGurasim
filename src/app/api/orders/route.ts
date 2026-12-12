import { NextRequest, NextResponse } from 'next/server';
import { getIronSession } from 'iron-session';
import { cookies } from 'next/headers';
import prisma from '@/lib/db';
import { sessionOptions, SessionData } from '@/lib/auth';
import { noteUnreadableSession } from '@/lib/session-debug';

import { z } from 'zod';
import { after } from 'next/server';
import { checkRateLimit } from '@/lib/rate-limit';
import { calculateShipping, MIN_ORDER_VALUE, minOrderMessage } from '@/data/policies';
import { evaluateCoupon, type CouponCartItem } from '@/lib/coupons';
import { resolveGifts } from '@/lib/gifts';
import { couponLabelFor } from '@/lib/pricing';
import { getShippingRates } from '@/lib/shipping-rates';
import { getPromoSettings, activeFirstOrderPercent, activeFreeShippingThreshold } from '@/lib/promo-settings';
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
  // Online (prepaid) is the normal way. Cash on delivery is only for customers who enter a coupon that allows it.
  paymentMethod: z.enum(['online', 'cod']).optional(),
  couponCode: z.string().optional().nullable(),
  // which gift the customer picked for offers that let them choose: { offerId: giftId }
  giftChoices: z.record(z.string().max(60), z.string().max(60)).optional(),
  // "VAULT": pay now and keep the items in the customer's vault; nothing is shipped until they ask for delivery
  kind: z.enum(['STANDARD', 'VAULT']).optional(),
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

    if (!session.isLoggedIn || !session.userId) {
      noteUnreadableSession(request, session, 'orders');
      return NextResponse.json(
        { success: false, error: 'Please sign in or verify your email to place an order' },
        { status: 401 }
      );
    }

    // The signed-in account must still exist (an old session for a deleted account must not be able to order).
    // Its email is the verified one: order updates and the confirmation email go there.
    const account = await prisma.user.findUnique({ where: { id: session.userId }, select: { id: true, email: true, role: true } });
    if (!account || account.role !== 'CUSTOMER') {
      console.warn(`[session] orders: the signed-in id is ${account ? `a ${account.role} account, not a customer` : 'not in the database'}`);
      return NextResponse.json(
        { success: false, error: 'Please sign in or verify your email to place an order' },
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

    const { items, shippingAddress, couponCode, paymentMethod, kind, giftChoices } = result.data;
    const isVault = kind === 'VAULT';
    const isCod = paymentMethod === 'cod';
    if (isVault && isCod) {
      return NextResponse.json({ success: false, error: 'Cash on Delivery is not available for the vault. Please pay online.' }, { status: 400 });
    }
    const COD_NOT_AVAILABLE = 'Cash on Delivery is not available for this order. Please pay online.';

    // Shipping depends on the delivery state, so it must be provided
    if (!isVault && !shippingAddress.state?.trim()) {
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
    const couponItems: CouponCartItem[] = [];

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
          {
            success: false,
            error:
              product.stock <= 0
                ? `"${product.name}" is sold out. Please remove it from your cart to continue.`
                : `Only ${product.stock} of "${product.name}" ${product.stock === 1 ? 'is' : 'are'} left. Please reduce the quantity.`,
          },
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
            { success: false, error: variant.stock <= 0 ? `"${product.name}" (${variant.name}) is sold out. Please remove it from your cart to continue.` : `Only ${variant.stock} of "${product.name}" (${variant.name}) ${variant.stock === 1 ? 'is' : 'are'} left. Please reduce the quantity.` },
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
      couponItems.push({
        productId: product.id,
        categoryId: product.categoryId,
        price: product.price,
        mrp: product.originalPrice || product.price,
        quantity: item.quantity,
      });
      mrpTotal += (product.originalPrice || product.price) * item.quantity;
      orderItems.push({
        productId: product.id,
        variantId: variant?.id || null,
        variantName: variant?.name || null,
        name: product.name,
        quantity: item.quantity,
        price: product.price,
        mrp: product.originalPrice || product.price,
        isGift: false,
        image: product.images[0] || '',
      });
    }

    // Minimum order value: nothing is reserved, created or charged below it. Adding to the vault has no minimum: it applies
    // to orders that are shipped and to vault deliveries.
    if (!isVault && subtotal < MIN_ORDER_VALUE) {
      return NextResponse.json(
        { success: false, error: minOrderMessage(subtotal), code: 'MIN_ORDER_VALUE' },
        { status: 400 }
      );
    }

    // Apply coupon discount (same rules as the checkout "Apply" button, so the customer pays what was shown)
    let discount = 0;
    let appliedCouponId: string | null = null;
    let couponFreeShipping = false;
    let couponLabel: string | null = null;
    let couponAllowsCod = false;
    if (isCod && !couponCode) {
      return NextResponse.json({ success: false, error: COD_NOT_AVAILABLE }, { status: 400 });
    }
    if (couponCode) {
      const evaluation = await evaluateCoupon({ code: couponCode, items: couponItems, userId: session.userId });
      if (!evaluation.ok) {
        // Tell the customer instead of silently charging more than the amount they saw
        return NextResponse.json({ success: false, error: evaluation.error }, { status: 400 });
      }
      discount = evaluation.discount;
      appliedCouponId = evaluation.coupon.id;
      couponFreeShipping = evaluation.freeShipping;
      if (isVault && evaluation.freeShipping) {
        return NextResponse.json(
          { success: false, error: "A free-shipping coupon can't be used when adding to your vault, because shipping is paid when you deliver." },
          { status: 400 }
        );
      }
      couponLabel = couponLabelFor(evaluation.coupon);
      couponAllowsCod = evaluation.coupon.enablesCod;
    }
    if (isCod && !couponAllowsCod) {
      return NextResponse.json({ success: false, error: COD_NOT_AVAILABLE }, { status: 400 });
    }

    // The two built-in offers (Admin → Coupons → Promo Banner Settings) can be switched off
    const promo = await getPromoSettings();

    // Apply first-order discount (server-side verified)
    let firstOrderDiscount = 0;
    const firstOrderPercent = activeFirstOrderPercent(promo);
    if (session.userId && firstOrderPercent > 0) {
      const userOrderCount = await prisma.order.count({
        where: { customerId: session.userId, status: { not: 'CANCELLED' } },
      });
      if (userOrderCount === 0) {
        firstOrderDiscount = Math.round((subtotal * firstOrderPercent) / 100);
      }
    }

    // Total discount = coupon + first-order, split so the two parts add up to what is actually taken off
    const couponAmount = Math.min(discount, subtotal);
    const firstOrderAmount = Math.min(firstOrderDiscount, subtotal - couponAmount);
    const totalDiscount = couponAmount + firstOrderAmount;

    // Shipping: fixed fee by state, free above the admin-set threshold (null = that offer is switched off)
    const freeShippingThreshold = activeFreeShippingThreshold(promo);
    // A vault purchase ships nothing yet: the delivery charge is paid when the customer asks for delivery
    const shipping = isVault || couponFreeShipping ? 0 : calculateShipping({ state: shippingAddress.state, city: shippingAddress.city, subtotal, freeShippingThreshold, rates: await getShippingRates() });
    const total = Math.max(0, subtotal - totalDiscount + shipping);

    // Free gifts earned by the order value. A catalogue product becomes a free order line (so its stock is
    // reserved like any item); a custom gift is stored on the order.
    const gifts = await resolveGifts(prisma, subtotal, new Date(), giftChoices ?? {});
    for (const g of gifts) {
      if (g.productId) {
        orderItems.push({
          productId: g.productId,
          variantId: null,
          variantName: null,
          name: g.name,
          quantity: g.quantity,
          price: 0,
          mrp: g.worth,
          isGift: true,
          image: g.image || '',
        });
      }
    }
    const customGifts = gifts.filter((g) => !g.productId).map((g) => ({ name: g.name, image: g.image, quantity: g.quantity }));

    let order = null;
    let retries = 0;
    while (!order) {
      try {
        const orderCount = await prisma.order.count();
        // Generate a more unique order number using timestamp and random string to avoid collisions
        const randomStr = Math.random().toString(36).substring(2, 6).toUpperCase();
        const orderNumber = `${isVault ? 'VT' : 'TT'}${String(orderCount + 1 + retries).padStart(5, '0')}-${randomStr}`;

        order = await prisma.$transaction(async (tx) => {
          // One checkout per customer at a time: a second simultaneous request waits here, then sees the
          // first order and loses the first-order discount instead of getting it twice
          await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${session.userId}))`;

          // Re-check the coupon inside the transaction (usage limits can be used up by a simultaneous order)
          if (couponCode && appliedCouponId) {
            const recheck = await evaluateCoupon({ code: couponCode, items: couponItems, userId: session.userId, db: tx });
            if (!recheck.ok) throw new Error('COUPON_INVALID:' + recheck.error);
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
              kind: isVault ? 'VAULT' : 'STANDARD',
              customerId: session.userId,
              customerName: shippingAddress.name || `${shippingAddress.firstName} ${shippingAddress.lastName}`,
              customerEmail: account.email,
              date: new Date(),
              subtotal,
              discount: totalDiscount,
              mrpTotal,
              firstOrderDiscount: firstOrderAmount,
              couponDiscount: couponAmount,
              couponCode: appliedCouponId ? couponCode!.trim().toUpperCase() : null,
              couponLabel: appliedCouponId ? couponLabel : null,
              ...(customGifts.length > 0 ? { gifts: customGifts } : {}),
              shipping,
              total,
              // Online orders wait for payment and hold the stock for a few minutes. Cash on delivery orders are
              // confirmed straight away and keep the stock until delivered or cancelled.
              status: isCod ? 'CONFIRMED' : 'PENDING_PAYMENT',
              stockReserved: true,
              stockHeldUntil: isCod ? null : new Date(Date.now() + HOLD_MINUTES * 60 * 1000),
              shippingAddress: JSON.stringify({ ...shippingAddress, email: account.email }),
              items: {
                create: orderItems,
              },
              payment: {
                create: {
                  amount: total,
                  method: isCod ? 'cod' : 'online',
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
        if (typeof err.message === 'string' && err.message.startsWith('COUPON_INVALID:')) {
           return NextResponse.json({ success: false, error: err.message.slice('COUPON_INVALID:'.length) }, { status: 400 });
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

    // A cash-on-delivery order is final now, so send the confirmation email here (online orders get it once paid)
    if (isCod && order.customerEmail) {
      const placed = order;
      const { sendOrderConfirmationEmail } = await import('@/lib/email');
      after(() => sendOrderConfirmationEmail(placed.customerEmail, {
        orderNumber: placed.orderNumber,
        customerName: placed.customerName,
        mrpTotal: placed.mrpTotal,
        firstOrderDiscount: placed.firstOrderDiscount,
        couponDiscount: placed.couponDiscount,
        couponCode: placed.couponCode,
        couponLabel: placed.couponLabel,
        gifts: Array.isArray(placed.gifts) ? (placed.gifts as any[]).map((g) => ({ name: g.name, quantity: g.quantity })) : [],
        items: placed.items.map((item) => ({
          name: item.name,
          quantity: item.quantity,
          price: item.price,
          variantName: item.variantName,
          isGift: item.isGift,
          mrp: item.mrp,
        })),
        subtotal: placed.subtotal,
        discount: placed.discount,
        shipping: placed.shipping,
        total: placed.total,
        shippingAddress: placed.shippingAddress,
        paymentMethod: 'cod',
      }).catch((err) => console.error('Failed to send COD confirmation email', err)));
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

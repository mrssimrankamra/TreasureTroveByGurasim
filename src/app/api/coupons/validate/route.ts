import { NextRequest, NextResponse } from 'next/server';
import { getIronSession } from 'iron-session';
import { cookies } from 'next/headers';
import { z } from 'zod';
import prisma from '@/lib/db';
import { sessionOptions, SessionData } from '@/lib/auth';
import { noteUnreadableSession } from '@/lib/session-debug';
import { checkRateLimit } from '@/lib/rate-limit';
import { evaluateCoupon } from '@/lib/coupons';

const couponValidateSchema = z.object({
  code: z.string().min(1).max(50),
  // Prices and categories are looked up on the server, only the product and quantity are trusted
  items: z.array(z.object({ productId: z.string(), quantity: z.number().int().positive() })).min(1),
  // "VAULT" when the customer is paying to add the items to their vault
  kind: z.enum(['STANDARD', 'VAULT']).optional(),
});

export async function POST(request: NextRequest) {
  try {
    try {
      await checkRateLimit(request, 20, 'coupon-validate');
    } catch (e) {
      return NextResponse.json({ valid: false, error: 'Too many requests' }, { status: 429 });
    }

    const result = couponValidateSchema.safeParse(await request.json());
    if (!result.success) {
      return NextResponse.json({ valid: false, error: 'Invalid input data' }, { status: 400 });
    }
    const { code, items, kind } = result.data;

    const cookieStore = await cookies();
    const session = await getIronSession<SessionData>(cookieStore, sessionOptions);

    const products = await prisma.product.findMany({
      where: { id: { in: items.map((i) => i.productId) }, isActive: true, deletedAt: null },
      select: { id: true, categoryId: true, price: true, originalPrice: true },
    });
    const cartItems = items.flatMap((i) => {
      const p = products.find((x) => x.id === i.productId);
      return p
        ? [{ productId: p.id, categoryId: p.categoryId, price: p.price, mrp: p.originalPrice || p.price, quantity: i.quantity }]
        : [];
    });
    if (cartItems.length === 0) {
      return NextResponse.json({ valid: false, error: 'Your cart items are no longer available' });
    }

    const evaluation = await evaluateCoupon({
      code,
      items: cartItems,
      userId: session.isLoggedIn ? session.userId : null,
    });
    if (!evaluation.ok && evaluation.unlock?.kind === 'LOGIN') noteUnreadableSession(request, session, 'coupons/validate');

    if (!evaluation.ok) {
      return NextResponse.json({ valid: false, error: evaluation.error });
    }

    const { coupon, discount, freeShipping } = evaluation;
    if (kind === 'VAULT' && freeShipping) {
      return NextResponse.json({
        valid: false,
        error: "A free-shipping coupon can't be used when adding to your vault, because shipping is paid when you deliver.",
      });
    }
    return NextResponse.json({
      valid: true,
      coupon: { id: coupon.id, code: coupon.code, discount: coupon.discount, type: coupon.type, appliesOn: coupon.appliesOn, enablesCod: coupon.enablesCod },
      enablesCod: coupon.enablesCod,
      discountAmount: discount,
      freeShipping,
    });
  } catch (error) {
    console.error('Coupon validation error:', error);
    return NextResponse.json({ valid: false, error: 'Internal server error' }, { status: 500 });
  }
}

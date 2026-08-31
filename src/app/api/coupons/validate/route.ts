import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/db';

import { z } from 'zod';
import { checkRateLimit } from '@/lib/rate-limit';

const couponValidateSchema = z.object({
  code: z.string().min(1).max(50),
  orderTotal: z.number().nonnegative(),
  mrpTotal: z.number().nonnegative().optional(),
});

export async function POST(request: NextRequest) {
  try {
    try {
      await checkRateLimit(request, 20, 'coupon-validate');
    } catch (e) {
      return NextResponse.json({ valid: false, error: 'Too many requests' }, { status: 429 });
    }

    const body = await request.json();
    const result = couponValidateSchema.safeParse(body);
    
    if (!result.success) {
      return NextResponse.json(
        { valid: false, error: 'Invalid input data' },
        { status: 400 }
      );
    }
    
    const { code, orderTotal, mrpTotal } = result.data;

    const coupon = await prisma.coupon.findUnique({
      where: { code: code.toUpperCase() },
    });

    if (!coupon) {
      return NextResponse.json({ valid: false, error: 'Invalid coupon code' });
    }

    if (!coupon.isActive) {
      return NextResponse.json({ valid: false, error: 'This coupon is no longer active' });
    }

    if (coupon.expiry && new Date(coupon.expiry) < new Date()) {
      return NextResponse.json({ valid: false, error: 'This coupon has expired' });
    }

    if (coupon.usageLimit && coupon.usedCount >= coupon.usageLimit) {
      return NextResponse.json({ valid: false, error: 'This coupon has reached its usage limit' });
    }

    // Calculate discount
    let discountAmount = 0;
    const baseAmount = coupon.appliesOn === 'MRP' && mrpTotal ? mrpTotal : orderTotal;
    if (coupon.type === 'PERCENTAGE') {
      discountAmount = Math.round((baseAmount * coupon.discount) / 100);
    } else {
      // FLAT
      discountAmount = Math.min(coupon.discount, orderTotal);
    }

    return NextResponse.json({
      valid: true,
      coupon: {
        id: coupon.id,
        code: coupon.code,
        discount: coupon.discount,
        type: coupon.type,
        appliesOn: coupon.appliesOn,
      },
      discountAmount,
    });
  } catch (error) {
    console.error('Coupon validation error:', error);
    return NextResponse.json(
      { valid: false, error: 'Internal server error' },
      { status: 500 }
    );
  }
}

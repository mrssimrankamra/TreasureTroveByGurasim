import { NextResponse } from 'next/server';
import prisma from '@/lib/db';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const settings = await prisma.siteSettings.findMany({
      where: {
        key: {
          in: ['promo_first_order_discount', 'promo_free_shipping_threshold'],
        },
      },
    });

    let firstOrderDiscount = 10;
    let freeShippingThreshold = 1499;

    for (const setting of settings) {
      if (setting.key === 'promo_first_order_discount') {
        const val = parseInt(setting.value);
        if (!isNaN(val)) firstOrderDiscount = val;
      } else if (setting.key === 'promo_free_shipping_threshold') {
        const val = parseInt(setting.value);
        if (!isNaN(val)) freeShippingThreshold = val;
      }
    }

    const now = new Date();
    const activeCoupons = await prisma.coupon.findMany({
      where: {
        isActive: true,
        OR: [
          { expiry: null },
          { expiry: { gt: now } }
        ]
      },
      take: 2,
    });

    const messages = [
      firstOrderDiscount > 0 ? `Get ${firstOrderDiscount}% off on your first order!` : null,
      freeShippingThreshold === 0 
        ? `Free shipping on all orders!` 
        : `Free shipping on orders above ₹${freeShippingThreshold}`,
    ].filter(Boolean) as string[];

    for (const coupon of activeCoupons) {
      if (coupon.type === 'PERCENTAGE') {
        messages.push(`Use code ${coupon.code} for ${coupon.discount}% off`);
      } else {
        messages.push(`Use code ${coupon.code} for ₹${coupon.discount} off`);
      }
    }

    return NextResponse.json({
      messages,
      firstOrderDiscount,
      freeShippingThreshold,
    });
  } catch (error) {
    console.error('Failed to fetch promo messages:', error);
    return NextResponse.json({
      messages: [
        'Get 10% off on your first order!',
        'Free shipping on orders above ₹1499',
      ],
      firstOrderDiscount: 10,
      freeShippingThreshold: 1499,
    });
  }
}

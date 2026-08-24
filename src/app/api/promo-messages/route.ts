import { NextResponse } from 'next/server';
import prisma from '@/lib/db';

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
        firstOrderDiscount = parseInt(setting.value) || 10;
      } else if (setting.key === 'promo_free_shipping_threshold') {
        freeShippingThreshold = parseInt(setting.value) || 1499;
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
      `Get ${firstOrderDiscount}% off on your first order!`,
      `Free shipping on orders above ₹${freeShippingThreshold}`,
    ];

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

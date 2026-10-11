import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/db';

/** Current price and MRP of the products in a cart (the cart is saved in the browser and can be days old). */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => null);
    const ids: string[] = Array.isArray(body?.ids) ? body.ids.filter((x: unknown) => typeof x === 'string').slice(0, 100) : [];
    if (ids.length === 0) return NextResponse.json({ products: [] });

    const products = await prisma.product.findMany({
      where: { id: { in: ids }, isActive: true, deletedAt: null },
      select: { id: true, price: true, originalPrice: true },
    });
    return NextResponse.json({ products });
  } catch (error) {
    console.error('Cart prices error:', error);
    return NextResponse.json({ products: [] });
  }
}

import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/db';
import { toStoreProduct } from '@/lib/product-mapper';
import { isSoldOut } from '@/lib/stock';

/**
 * "Frequently bought together": pieces that go with what is in the bag, for the checkout page.
 * Pieces from a category that is not in the bag yet come first (a necklace goes with earrings, not another necklace),
 * best sellers before the rest, and only pieces that can still be bought are suggested.
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => null);
    const inBag: string[] = Array.isArray(body?.ids) ? body.ids.filter((x: unknown) => typeof x === 'string').slice(0, 50) : [];

    const bagProducts = inBag.length
      ? await prisma.product.findMany({ where: { id: { in: inBag } }, select: { categoryId: true } })
      : [];
    const bagCategories = new Set(bagProducts.map((p) => p.categoryId));

    const candidates = await prisma.product.findMany({
      where: { isActive: true, deletedAt: null, id: { notIn: inBag } },
      include: { category: true, variants: true },
      orderBy: { createdAt: 'desc' },
      take: 120,
    });

    const scored = candidates
      .filter((p) => !isSoldOut(p) && p.images && p.images.length > 0)
      .map((p) => ({
        p,
        score: (bagCategories.has(p.categoryId) ? 0 : 2) + (p.isBestSeller ? 2 : 0) + (p.isNew ? 0.5 : 0) + (p.rating >= 4 ? 0.5 : 0),
      }))
      // best score first; the list is already newest first, and the sort keeps that order among equals
      .sort((a, b) => b.score - a.score)
      .slice(0, 12)
      .map(({ p }) => toStoreProduct(p));

    return NextResponse.json({ products: scored });
  } catch (error) {
    console.error('Suggestions error:', error);
    return NextResponse.json({ products: [] });
  }
}

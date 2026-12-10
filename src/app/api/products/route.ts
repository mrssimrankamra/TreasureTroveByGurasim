import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/db';
import { sweepExpiredHolds } from '@/lib/stock-reservation';
import { categoryUsesSizes } from '@/data/sizes';
import { inStockFirst, isSoldOut } from '@/lib/stock';
import { PUBLIC_DATA_CACHE } from '@/lib/http-cache';

export async function GET(request: NextRequest) {
  try {
    await sweepExpiredHolds();
    const { searchParams } = new URL(request.url);
    // The admin screens ask for ?fresh=1, which is never cached, so an edit shows at once
    const fresh = searchParams.has('fresh');
    const category = searchParams.get('category');
    const featured = searchParams.get('featured');
    const bestSeller = searchParams.get('bestSeller');
    const isNew = searchParams.get('new');
    const search = searchParams.get('search');

    // Sold-out pieces are listed too (the shop shows them with a Sold Out tag); they just can't be bought
    const where: any = { isActive: true, deletedAt: null };

    if (category) {
      where.category = { slug: category };
    }
    if (featured === 'true') where.isFeatured = true;
    if (bestSeller === 'true') where.isBestSeller = true;
    if (isNew === 'true') where.isNew = true;
    if (search) {
      where.OR = [
        { name: { contains: search, mode: 'insensitive' } },
        { description: { contains: search, mode: 'insensitive' } },
      ];
    }

    const products = await prisma.product.findMany({
      where,
      include: { category: true, variants: true },
      orderBy: { createdAt: 'desc' },
    });

    // Map to frontend-compatible format. Pieces that are still available come first.
    const mapped = inStockFirst(products).map((p) => ({
      id: p.id,
      name: p.name,
      slug: p.slug,
      category: p.category.name,
      subcategoryId: p.subcategoryId,
      price: p.price,
      originalPrice: p.originalPrice,
      discount: p.discount,
      description: p.description,
      shortDescription: p.shortDescription,
      images: p.images,
      rating: p.rating,
      reviewCount: p.reviewCount,
      badge: p.badge,
      isNew: p.isNew,
      isBestSeller: p.isBestSeller,
      isFeatured: p.isFeatured,
      stock: p.stock,
      soldOut: isSoldOut(p),
      hasVariants: p.hasVariants,
      variantLabel: p.variantLabel,
      variants: p.variants,
      features: p.features,
      sizes: categoryUsesSizes(p.category.slug) ? p.sizes : [],
      material: p.material,
      careInstructions: p.careInstructions,
    }));

    return NextResponse.json(mapped, { headers: fresh ? { 'Cache-Control': 'no-store' } : PUBLIC_DATA_CACHE });
  } catch (error) {
    console.error('Products API error:', error);
    return NextResponse.json([], { status: 500 });
  }
}

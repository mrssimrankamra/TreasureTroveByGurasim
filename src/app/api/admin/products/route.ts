import { NextRequest, NextResponse } from 'next/server';
import { getIronSession } from 'iron-session';
import { cookies } from 'next/headers';
import prisma from '@/lib/db';
import { sessionOptions, SessionData } from '@/lib/auth';

export async function GET() {
  try {
    const cookieStore = await cookies();
    const session = await getIronSession<SessionData>(cookieStore, sessionOptions);

    if (!session.isLoggedIn || session.role !== 'ADMIN') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const products = await prisma.product.findMany({
      include: { category: true, variants: true },
      orderBy: { createdAt: 'desc' },
    });

    const mapped = products.map((p) => ({
      id: p.id,
      name: p.name,
      slug: p.slug,
      category: p.category.name,
      categoryId: p.categoryId,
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
      hasVariants: p.hasVariants,
      variantLabel: p.variantLabel,
      variants: p.variants,
      features: p.features,
      material: p.material,
      careInstructions: p.careInstructions,
    }));

    return NextResponse.json(mapped);
  } catch (error) {
    console.error('Admin Products API error:', error);
    return NextResponse.json([], { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const cookieStore = await cookies();
    const session = await getIronSession<SessionData>(cookieStore, sessionOptions);

    if (!session.isLoggedIn || session.role !== 'ADMIN') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const data = await request.json();

    let categoryId = data.categoryId;
    if (!categoryId && data.category) {
      const cat = await prisma.category.findFirst({
        where: { name: { equals: data.category, mode: 'insensitive' } }
      });
      if (cat) categoryId = cat.id;
    }

    const newProduct = await prisma.product.create({
      data: {
        name: data.name,
        slug: data.slug || data.name.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
        categoryId: categoryId,
        price: data.price,
        originalPrice: data.originalPrice,
        discount: data.discount,
        description: data.description,
        images: data.images || [],
        stock: data.stock,
        isBestSeller: data.isBestSeller || false,
        isNew: data.isNewArrival || data.isNew || false,
        isFeatured: data.isFeatured || false,
        features: data.features || [],
        material: data.material || null,
        careInstructions: data.careInstructions || null,
        shortDescription: data.shortDescription || "",
        hasVariants: data.hasVariants || false,
        variantLabel: data.variantLabel || null,
      }
    });

    if (data.hasVariants && data.variants && data.variants.length > 0) {
      await prisma.productVariant.createMany({
        data: data.variants.map((v: any) => ({
          productId: newProduct.id,
          name: v.name,
          stock: v.stock || 0,
        }))
      });

      const totalStock = data.variants.reduce((sum: number, v: any) => sum + (v.stock || 0), 0);
      await prisma.product.update({
        where: { id: newProduct.id },
        data: { stock: totalStock }
      });
    }

    return NextResponse.json({ success: true, product: newProduct });
  } catch (error) {
    console.error('Failed to create product:', error);
    return NextResponse.json({ error: 'Failed to create product' }, { status: 500 });
  }
}

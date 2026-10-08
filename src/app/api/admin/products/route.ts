import { z } from 'zod';
import { NextRequest, NextResponse } from 'next/server';
import { getIronSession } from 'iron-session';
import { cookies } from 'next/headers';
import prisma from '@/lib/db';
import { adminSessionOptions, SessionData } from '@/lib/auth';
import { revalidatePath } from 'next/cache';

const variantSchema = z.object({
  name: z.string().min(1),
  stock: z.number().int().nonnegative().optional().default(0),
});

const productSchema = z.object({
  name: z.string().min(1).max(255),
  slug: z.string().optional(),
  categoryId: z.string().optional(),
  subcategoryId: z.string().optional().nullable(),
  category: z.string().optional(),
  price: z.number().int().nonnegative(),
  originalPrice: z.number().int().nonnegative().optional().nullable(),
  discount: z.number().nonnegative().optional().nullable(),
  description: z.string(),
  images: z.array(z.string()).optional().default([]),
  stock: z.number().int().nonnegative(),
  isActive: z.boolean().optional().default(true),
  isBestSeller: z.boolean().optional().default(false),
  isNewArrival: z.boolean().optional().default(false),
  isNew: z.boolean().optional().default(false),
  isFeatured: z.boolean().optional().default(false),
  features: z.array(z.string()).optional().default([]),
  sizes: z.array(z.string()).optional().default([]),
  material: z.string().optional().nullable(),
  careInstructions: z.string().optional().nullable(),
  shortDescription: z.string().optional().default(""),
  hasVariants: z.boolean().optional().default(false),
  variantLabel: z.string().optional().nullable(),
  variants: z.array(variantSchema).optional().default([]),
});

export async function GET() {
  try {
    const cookieStore = await cookies();
    const session = await getIronSession<SessionData>(cookieStore, adminSessionOptions);

    if (!session.isLoggedIn || session.role !== 'ADMIN') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const products = await prisma.product.findMany({
      where: { deletedAt: null },
      include: { category: true, variants: true },
      orderBy: { createdAt: 'desc' },
    });

    const mapped = products.map((p) => ({
      id: p.id,
      name: p.name,
      slug: p.slug,
      category: p.category.name,
      categorySlug: p.category.slug,
      categoryId: p.categoryId,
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
      isActive: p.isActive,
      hasVariants: p.hasVariants,
      variantLabel: p.variantLabel,
      variants: p.variants,
      features: p.features,
      sizes: p.sizes,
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
    const session = await getIronSession<SessionData>(cookieStore, adminSessionOptions);

    if (!session.isLoggedIn || session.role !== 'ADMIN') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const result = productSchema.safeParse(body);
    if (!result.success) {
      const issue = result.error.issues[0];
      return NextResponse.json(
        { error: `Invalid product data${issue ? `: ${issue.path.join('.')} — ${issue.message}` : ''}` },
        { status: 400 }
      );
    }
    const data = result.data;

    let categoryId = data.categoryId;
    if (!categoryId && data.category) {
      const cat = await prisma.category.findFirst({
        where: { name: { equals: data.category, mode: 'insensitive' } }
      });
      if (cat) categoryId = cat.id;
    }
    
    if (!categoryId) {
       return NextResponse.json({ error: 'Invalid category' }, { status: 400 });
    }

    const newProduct = await prisma.product.create({
      data: {
        name: data.name,
        slug: data.slug || data.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)+/g, ''),
        categoryId: categoryId,
        subcategoryId: data.subcategoryId || null,
        price: data.price,
        originalPrice: data.originalPrice,
        discount: data.discount,
        description: data.description,
        images: data.images || [],
        stock: data.stock,
        isActive: data.isActive,
        isBestSeller: data.isBestSeller || false,
        isNew: data.isNewArrival || data.isNew || false,
        isFeatured: data.isFeatured || false,
        features: data.features || [],
        sizes: data.sizes || [],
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

    revalidatePath(`/shop`);
    revalidatePath(`/`);

    return NextResponse.json({ success: true, product: newProduct });
  } catch (error: any) {
    console.error('Failed to create product:', error);
    if (error?.code === 'P2002') {
      return NextResponse.json({ error: 'A product with this name/slug already exists. Please use a different slug.' }, { status: 409 });
    }
    return NextResponse.json({ error: 'Failed to create product' }, { status: 500 });
  }
}

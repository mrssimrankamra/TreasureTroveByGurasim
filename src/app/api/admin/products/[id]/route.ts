import { z } from 'zod';
import { NextRequest, NextResponse } from 'next/server';
import { getIronSession } from 'iron-session';
import { cookies } from 'next/headers';
import prisma from '@/lib/db';
import { adminSessionOptions, SessionData } from '@/lib/auth';
import { revalidatePath } from 'next/cache';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const cookieStore = await cookies();
    const session = await getIronSession<SessionData>(cookieStore, adminSessionOptions);

    if (!session.isLoggedIn || session.role !== 'ADMIN') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const resolvedParams = await params;
    const { id } = resolvedParams;

    const product = await prisma.product.findUnique({
      where: { id },
      include: { category: true, variants: true },
    });

    if (!product) {
      return NextResponse.json({ error: 'Product not found' }, { status: 404 });
    }

    return NextResponse.json({ product });
  } catch (error) {
    console.error('Failed to fetch product:', error);
    return NextResponse.json({ error: 'Failed to fetch product' }, { status: 500 });
  }
}

const variantSchema = z.object({
  id: z.string().optional(),
  name: z.string().min(1),
  stock: z.number().int().nonnegative().optional().default(0),
});

const productUpdateSchema = z.object({
  name: z.string().min(1).max(255).optional(),
  slug: z.string().optional(),
  categoryId: z.string().optional(),
  subcategoryId: z.string().optional().nullable(),
  category: z.string().optional(),
  price: z.number().nonnegative().optional(),
  originalPrice: z.number().nonnegative().optional().nullable(),
  discount: z.number().nonnegative().optional().nullable(),
  description: z.string().optional(),
  images: z.array(z.string()).optional(),
  stock: z.number().int().nonnegative().optional(),
  isBestSeller: z.boolean().optional(),
  isNewArrival: z.boolean().optional(),
  isNew: z.boolean().optional(),
  isFeatured: z.boolean().optional(),
  features: z.array(z.string()).optional(),
  material: z.string().optional().nullable(),
  careInstructions: z.string().optional().nullable(),
  shortDescription: z.string().optional(),
  hasVariants: z.boolean().optional(),
  variantLabel: z.string().optional().nullable(),
  variants: z.array(variantSchema).optional(),
});

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const cookieStore = await cookies();
    const session = await getIronSession<SessionData>(cookieStore, adminSessionOptions);

    if (!session.isLoggedIn || session.role !== 'ADMIN') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const resolvedParams = await params;
    const { id } = resolvedParams;
    const body = await request.json();
    
    const result = productUpdateSchema.safeParse(body);
    if (!result.success) {
      console.error('Product update validation failed:', result.error.format());
      return NextResponse.json({ error: 'Invalid product data: ' + JSON.stringify(result.error.format()) }, { status: 400 });
    }
    const data = result.data;

    let categoryId = data.categoryId;
    if (!categoryId && data.category) {
      const cat = await prisma.category.findFirst({
        where: { name: { equals: data.category, mode: 'insensitive' } }
      });
      if (cat) categoryId = cat.id;
    }

    const updatedProduct = await prisma.product.update({
      where: { id },
      data: {
        name: data.name,
        slug: data.slug,
        categoryId: categoryId,
        subcategoryId: data.subcategoryId !== undefined ? data.subcategoryId : undefined,
        price: data.price,
        originalPrice: data.originalPrice,
        discount: data.discount,
        description: data.description,
        images: data.images,
        stock: data.stock,
        isBestSeller: data.isBestSeller,
        isNew: data.isNewArrival !== undefined ? data.isNewArrival : data.isNew,
        isFeatured: data.isFeatured,
        features: data.features,
        material: data.material,
        careInstructions: data.careInstructions,
        shortDescription: data.shortDescription,
        hasVariants: data.hasVariants || false,
        variantLabel: data.variantLabel || null,
      }
    });

    if (data.hasVariants) {
      // Delete old variants
      await prisma.productVariant.deleteMany({ where: { productId: id } });
      
      // Create new ones
      if (data.variants && data.variants.length > 0) {
        await prisma.productVariant.createMany({
          data: data.variants.map((v: any) => ({
            productId: id,
            name: v.name,
            stock: v.stock || 0,
          }))
        });
        
        // Sync total stock
        const totalStock = data.variants.reduce((sum: number, v: any) => sum + (v.stock || 0), 0);
        await prisma.product.update({ where: { id }, data: { stock: totalStock } });
      }
    } else {
      // Remove any existing variants if hasVariants is turned off
      await prisma.productVariant.deleteMany({ where: { productId: id } });
    }

    revalidatePath(`/product/${updatedProduct.slug}`);
    revalidatePath(`/shop`);
    revalidatePath(`/`);

    return NextResponse.json({ success: true, product: updatedProduct });
  } catch (error) {
    console.error('Failed to update product:', error);
    return NextResponse.json({ error: 'Failed to update product' }, { status: 500 });
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const cookieStore = await cookies();
    const session = await getIronSession<SessionData>(cookieStore, adminSessionOptions);

    if (!session.isLoggedIn || session.role !== 'ADMIN') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const resolvedParams = await params;
    const { id } = resolvedParams;

    await prisma.product.delete({ where: { id } });

    revalidatePath(`/shop`);
    revalidatePath(`/`);

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Failed to delete product:', error);
    return NextResponse.json({ error: 'Failed to delete product' }, { status: 500 });
  }
}

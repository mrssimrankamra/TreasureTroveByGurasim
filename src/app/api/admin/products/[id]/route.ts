import { z } from 'zod';
import { NextRequest, NextResponse, after } from 'next/server';
import { getIronSession } from 'iron-session';
import { cookies } from 'next/headers';
import prisma from '@/lib/db';
import { adminSessionOptions, SessionData } from '@/lib/auth';
import { revalidatePath } from 'next/cache';
import { deleteRemovedMedia } from '@/lib/media-server';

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

    if (!product || product.deletedAt) {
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
  price: z.number().int().nonnegative().optional(),
  originalPrice: z.number().int().nonnegative().optional().nullable(),
  discount: z.number().nonnegative().optional().nullable(),
  description: z.string().optional(),
  images: z.array(z.string()).optional(),
  stock: z.number().int().nonnegative().optional(),
  isActive: z.boolean().optional(),
  isBestSeller: z.boolean().optional(),
  isNewArrival: z.boolean().optional(),
  isNew: z.boolean().optional(),
  isFeatured: z.boolean().optional(),
  features: z.array(z.string()).optional(),
  sizes: z.array(z.string()).optional(),
  material: z.string().optional().nullable(),
  careInstructions: z.string().optional().nullable(),
  shortDescription: z.string().optional(),
  hasVariants: z.boolean().optional(),
  variantLabel: z.string().optional().nullable(),
  variants: z.array(variantSchema).optional(),
});

function revalidateStore(slug?: string) {
  if (slug) revalidatePath(`/product/${slug}`);
  revalidatePath(`/shop`);
  revalidatePath(`/`);
}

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
      const issue = result.error.issues[0];
      return NextResponse.json(
        { error: `Invalid product data${issue ? `: ${issue.path.join('.')} — ${issue.message}` : ''}` },
        { status: 400 }
      );
    }
    const data = result.data;

    const existing = await prisma.product.findUnique({ where: { id }, select: { slug: true, deletedAt: true, images: true } });
    if (!existing || existing.deletedAt) {
      return NextResponse.json({ error: 'Product not found' }, { status: 404 });
    }

    let categoryId = data.categoryId;
    if (!categoryId && data.category) {
      const cat = await prisma.category.findFirst({
        where: { name: { equals: data.category, mode: 'insensitive' } }
      });
      if (cat) categoryId = cat.id;
    }

    // Only touch fields that were actually sent, so partial updates
    // (bulk price/stock, activate/deactivate) don't wipe other data.
    const updatedProduct = await prisma.$transaction(async (tx) => {
      const product = await tx.product.update({
        where: { id },
        data: {
          name: data.name,
          slug: data.slug || undefined,
          categoryId: categoryId,
          subcategoryId: data.subcategoryId !== undefined ? data.subcategoryId : undefined,
          price: data.price,
          originalPrice: data.originalPrice,
          discount: data.discount,
          description: data.description,
          images: data.images,
          stock: data.stock,
          isActive: data.isActive,
          isBestSeller: data.isBestSeller,
          isNew: data.isNewArrival !== undefined ? data.isNewArrival : data.isNew,
          isFeatured: data.isFeatured,
          features: data.features,
          sizes: data.sizes,
          material: data.material,
          careInstructions: data.careInstructions,
          shortDescription: data.shortDescription,
          hasVariants: data.hasVariants,
          variantLabel: data.variantLabel !== undefined ? (data.variantLabel || null) : undefined,
        }
      });

      if (data.hasVariants === true && data.variants) {
        // Sync variants by id so existing variant ids (used in carts and past orders) are kept
        const current = await tx.productVariant.findMany({ where: { productId: id }, select: { id: true } });
        const keepIds = data.variants.map((v) => v.id).filter((vid): vid is string => !!vid && current.some((c) => c.id === vid));
        await tx.productVariant.deleteMany({ where: { productId: id, id: { notIn: keepIds } } });

        for (const v of data.variants) {
          if (v.id && keepIds.includes(v.id)) {
            await tx.productVariant.update({ where: { id: v.id }, data: { name: v.name, stock: v.stock || 0 } });
          } else {
            await tx.productVariant.create({ data: { productId: id, name: v.name, stock: v.stock || 0 } });
          }
        }

        // Product stock is the sum of its variants
        const totalStock = data.variants.reduce((sum, v) => sum + (v.stock || 0), 0);
        return tx.product.update({ where: { id }, data: { stock: totalStock } });
      }

      if (data.hasVariants === false) {
        // Variants were turned off
        await tx.productVariant.deleteMany({ where: { productId: id } });
      }

      return product;
    }, { maxWait: 10000, timeout: 30000 });

    // photos taken off the product are removed from the bucket (unless an order, a vault or another product still shows them)
    after(() => deleteRemovedMedia(existing.images, updatedProduct.images));

    if (existing.slug !== updatedProduct.slug) revalidatePath(`/product/${existing.slug}`);
    revalidateStore(updatedProduct.slug);

    return NextResponse.json({ success: true, product: updatedProduct });
  } catch (error: any) {
    console.error('Failed to update product:', error);
    if (error?.code === 'P2002') {
      return NextResponse.json({ error: 'Another product already uses this slug. Please choose a different one.' }, { status: 409 });
    }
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

    const product = await prisma.product.findUnique({
      where: { id },
      select: { id: true, slug: true, deletedAt: true, images: true, _count: { select: { orderItems: true } } },
    });

    if (!product || product.deletedAt) {
      return NextResponse.json({ error: 'Product not found' }, { status: 404 });
    }

    if (product._count.orderItems === 0) {
      // Never ordered — safe to remove completely
      await prisma.product.delete({ where: { id } });
      after(() => deleteRemovedMedia(product.images, []));
    } else {
      // Past orders still point at this product, so it can't be removed from the
      // database. Hide it everywhere instead and free up its slug for reuse.
      await prisma.product.update({
        where: { id },
        data: {
          isActive: false,
          deletedAt: new Date(),
          slug: `${product.slug}-deleted-${Date.now().toString(36)}`,
        },
      });
    }

    revalidateStore(product.slug);

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Failed to delete product:', error);
    return NextResponse.json({ error: 'Failed to delete product' }, { status: 500 });
  }
}

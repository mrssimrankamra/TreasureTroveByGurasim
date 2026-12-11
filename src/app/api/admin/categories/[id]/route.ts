import { z } from 'zod';
import { NextResponse, after } from 'next/server';
import { getIronSession } from 'iron-session';
import { cookies } from 'next/headers';
import { adminSessionOptions, SessionData } from '@/lib/auth';
import prisma from '@/lib/db';
import { deleteRemovedMedia } from '@/lib/media-server';

const categorySchema = z.object({
  name: z.string().min(1).max(100).optional(),
  slug: z.string().optional(),
  description: z.string().optional().nullable(),
  image: z.string().optional().nullable(),
  subcategories: z.array(z.object({
    id: z.string().optional(),
    name: z.string().min(1)
  })).optional(),
});

export async function PUT(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const cookieStore = await cookies();
    const session = await getIronSession<SessionData>(cookieStore, adminSessionOptions);
    if (!session.isLoggedIn || session.role !== 'ADMIN') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const resolvedParams = await params;
    const body = await request.json();

    const result = categorySchema.safeParse(body);
    if (!result.success) {
      return NextResponse.json({ error: 'Invalid input' }, { status: 400 });
    }

    const { name, slug, description, image, subcategories } = result.data;

    // Handle subcategories sync
    if (subcategories !== undefined) {
      const existing = await prisma.subcategory.findMany({ where: { categoryId: resolvedParams.id } });
      const existingIds = existing.map(s => s.id);
      const incomingIds = subcategories.map(s => s.id).filter(Boolean) as string[];

      const toDelete = existingIds.filter(id => !incomingIds.includes(id));

      if (toDelete.length > 0) {
        // Will throw an error if any of these are referenced by existing products
        await prisma.subcategory.deleteMany({ where: { id: { in: toDelete } } });
      }

      for (const sub of subcategories) {
        if (sub.id) {
          await prisma.subcategory.update({
            where: { id: sub.id },
            data: { name: sub.name }
          });
        } else {
          await prisma.subcategory.create({
            data: {
              name: sub.name,
              categoryId: resolvedParams.id,
              slug: sub.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)+/g, '') + '-' + Math.random().toString(36).substring(2, 6)
            }
          });
        }
      }
    }

    const before = await prisma.category.findUnique({ where: { id: resolvedParams.id }, select: { image: true } });
    const category = await prisma.category.update({
      where: { id: resolvedParams.id },
      data: {
        name,
        slug,
        description,
        image,
      },
      include: { subcategories: true }
    });

    after(() => deleteRemovedMedia(before?.image, category.image));
    return NextResponse.json({ success: true, category });
  } catch (error: any) {
    console.error('Error updating category:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const cookieStore = await cookies();
    const session = await getIronSession<SessionData>(cookieStore, adminSessionOptions);
    if (!session.isLoggedIn || session.role !== 'ADMIN') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const resolvedParams = await params;

    const before = await prisma.category.findUnique({ where: { id: resolvedParams.id }, select: { image: true } });
    await prisma.category.delete({
      where: { id: resolvedParams.id },
    });
    after(() => deleteRemovedMedia(before?.image, null));

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error deleting category:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

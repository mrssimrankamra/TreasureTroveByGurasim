import { z } from 'zod';
import { NextResponse } from 'next/server';
import { getIronSession } from 'iron-session';
import { cookies } from 'next/headers';
import { adminSessionOptions, SessionData } from '@/lib/auth';
import prisma from '@/lib/db';
import { revalidatePath } from 'next/cache';
import { pickerInclude, toPickerProduct } from '@/lib/admin-picker';

const schema = z.object({
  // product ids in the order they should appear
  ids: z.array(z.string().min(1).max(60)).max(500),
});

const KEY = 'home_bestsellers';

/**
 * The products currently picked for the homepage "Most Loved" row, in order.
 * Until a selection has been saved, these are the products tagged Best Seller (what the homepage shows in that case).
 */
export async function GET() {
  try {
    const session = await getIronSession<SessionData>(await cookies(), adminSessionOptions);
    if (!session.isLoggedIn || session.role !== 'ADMIN') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const row = await prisma.siteSettings.findUnique({ where: { key: KEY } });
    let saved: string[] = [];
    try { saved = row ? JSON.parse(row.value) : []; } catch { /* treated as nothing saved */ }

    let products;
    if (Array.isArray(saved) && saved.length > 0) {
      const found = await prisma.product.findMany({
        where: { id: { in: saved }, isActive: true, deletedAt: null },
        include: pickerInclude,
      });
      products = found.sort((a, b) => saved.indexOf(a.id) - saved.indexOf(b.id));
    } else {
      products = await prisma.product.findMany({
        where: { isBestSeller: true, isActive: true, deletedAt: null },
        include: pickerInclude,
        orderBy: { createdAt: 'desc' },
        take: 100,
      });
    }
    return NextResponse.json({ products: products.map(toPickerProduct) });
  } catch (error) {
    console.error('Loading Most Loved failed:', error);
    return NextResponse.json({ error: 'Could not load the selection' }, { status: 500 });
  }
}

/**
 * Saves the products shown in the homepage "Most Loved" row, in order.
 * The Best Seller tag on the products is kept in step: picked products get it, the others lose it. That way the
 * "View all" page, the shop's Best Seller filter and the product screens always agree with the homepage.
 */
export async function PUT(request: Request) {
  try {
    const session = await getIronSession<SessionData>(await cookies(), adminSessionOptions);
    if (!session.isLoggedIn || session.role !== 'ADMIN') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const parsed = schema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return NextResponse.json({ error: 'Invalid selection' }, { status: 400 });

    // Only products that exist, once each, in the order given
    const existing = await prisma.product.findMany({
      where: { id: { in: parsed.data.ids }, deletedAt: null },
      select: { id: true },
    });
    const known = new Set(existing.map((p) => p.id));
    const ids = Array.from(new Set(parsed.data.ids)).filter((id) => known.has(id));

    const value = JSON.stringify(ids);
    await prisma.$transaction([
      prisma.product.updateMany({ where: { isBestSeller: true, id: { notIn: ids } }, data: { isBestSeller: false } }),
      prisma.product.updateMany({ where: { isBestSeller: false, id: { in: ids } }, data: { isBestSeller: true } }),
      prisma.siteSettings.upsert({ where: { key: KEY }, update: { value }, create: { key: KEY, value } }),
    ]);

    revalidatePath('/');
    revalidatePath('/shop');
    return NextResponse.json({ success: true, count: ids.length });
  } catch (error) {
    console.error('Saving Most Loved failed:', error);
    return NextResponse.json({ error: 'Could not save. Please try again.' }, { status: 500 });
  }
}

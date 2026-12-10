import { NextResponse } from 'next/server';
import prisma from '@/lib/db';
import { PUBLIC_DATA_CACHE } from '@/lib/http-cache';

/** Cached for a minute for the shop. The admin screens ask for ?fresh=1, which is never cached, so an edit shows at once. */
export async function GET(request: Request) {
  const fresh = new URL(request.url).searchParams.has('fresh');
  try {
    const categories = await prisma.category.findMany({
      orderBy: { name: 'asc' },
      include: { subcategories: true }
    });

    return NextResponse.json(categories, { headers: fresh ? { 'Cache-Control': 'no-store' } : PUBLIC_DATA_CACHE });
  } catch (error) {
    console.error('Categories API error:', error);
    return NextResponse.json([], { status: 500 });
  }
}

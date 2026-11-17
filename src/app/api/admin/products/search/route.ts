import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/db';
import { isAdminRequest } from '@/lib/admin-session';
import { pickerInclude, toPickerProduct } from '@/lib/admin-picker';

export const dynamic = 'force-dynamic';

const MIN_LETTERS = 3;
const MAX_RESULTS = 30;

/** Small product search for the admin pickers: needs at least 3 letters and returns at most 30 matches. */
export async function GET(request: NextRequest) {
  try {
    if (!(await isAdminRequest())) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const q = (new URL(request.url).searchParams.get('q') || '').trim();
    if (q.length < MIN_LETTERS) return NextResponse.json({ products: [], tooShort: true });

    const products = await prisma.product.findMany({
      where: { isActive: true, deletedAt: null, name: { contains: q, mode: 'insensitive' } },
      include: pickerInclude,
      orderBy: { name: 'asc' },
      take: MAX_RESULTS + 1,
    });

    return NextResponse.json({
      products: products.slice(0, MAX_RESULTS).map(toPickerProduct),
      more: products.length > MAX_RESULTS,
    });
  } catch (error) {
    console.error('Admin product search failed:', error);
    return NextResponse.json({ error: 'Search failed' }, { status: 500 });
  }
}

import { NextRequest, NextResponse } from 'next/server';
import { getIronSession } from 'iron-session';
import { cookies } from 'next/headers';
import { adminSessionOptions, SessionData } from '@/lib/auth';
import prisma from '@/lib/db';
import { readPaging } from '@/lib/pagination';

/**
 * Orders for the admin. With ?page=1&pageSize=20 (and optionally &q=… to search by order number, name or email, and
 * &status=…) one page is returned with the total. Without ?page it returns every order, as the dashboard and analytics need.
 */
export async function GET(request: NextRequest) {
  try {
    const cookieStore = await cookies();
    const session = await getIronSession<SessionData>(cookieStore, adminSessionOptions);
    if (!session.isLoggedIn || session.role !== 'ADMIN') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const paging = readPaging(searchParams);
    const q = (searchParams.get('q') || '').trim();
    const status = (searchParams.get('status') || '').trim().toUpperCase();

    const where: any = {};
    if (q) {
      where.OR = [
        { orderNumber: { contains: q, mode: 'insensitive' } },
        { customerName: { contains: q, mode: 'insensitive' } },
        { customerEmail: { contains: q, mode: 'insensitive' } },
      ];
    }
    if (status && status !== 'ALL') where.status = status;

    const include = {
      user: { select: { id: true, name: true, email: true, phone: true } },
      items: true,
      payment: true,
    };

    if (!paging) {
      const orders = await prisma.order.findMany({ where, include, orderBy: { date: 'desc' } });
      return NextResponse.json({ orders });
    }

    const [total, orders] = await Promise.all([
      prisma.order.count({ where }),
      prisma.order.findMany({
        where,
        include,
        orderBy: { date: 'desc' },
        skip: (paging.page - 1) * paging.pageSize,
        take: paging.pageSize,
      }),
    ]);
    return NextResponse.json({ orders, total, page: paging.page, pageSize: paging.pageSize });
  } catch (error) {
    console.error('Failed to fetch admin orders:', error);
    return NextResponse.json(
      { error: 'Failed to load orders' },
      { status: 500 }
    );
  }
}

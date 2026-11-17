import { NextRequest, NextResponse } from 'next/server';
import { getIronSession } from 'iron-session';
import { cookies } from 'next/headers';
import prisma from '@/lib/db';
import { adminSessionOptions, SessionData } from '@/lib/auth';
import { readPaging } from '@/lib/pagination';

/**
 * Customers for the admin. With ?page=1&pageSize=20 (and optionally &q=… to search by name, email or phone) one page is
 * returned with the total. Without ?page it returns every customer, as the dashboard needs.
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

    const where: any = { role: 'CUSTOMER' };
    if (q) {
      where.OR = [
        { name: { contains: q, mode: 'insensitive' } },
        { email: { contains: q, mode: 'insensitive' } },
        { phone: { contains: q } },
      ];
    }

    const query = {
      where,
      include: {
        orders: {
          select: {
            total: true,
            date: true,
            status: true
          },
        }
      },
      orderBy: { joinedDate: 'desc' as const },
    };

    let total = 0;
    let customers;
    if (paging) {
      [total, customers] = await Promise.all([
        prisma.user.count({ where }),
        prisma.user.findMany({ ...query, skip: (paging.page - 1) * paging.pageSize, take: paging.pageSize }),
      ]);
    } else {
      customers = await prisma.user.findMany(query);
    }

    const mappedCustomers = customers.map(c => {
      const validOrders = c.orders.filter((o: any) => o.status !== 'CANCELLED' && o.status !== 'REFUNDED');
      const totalSpent = validOrders.reduce((sum: number, order: any) => sum + order.total, 0);

      let lastOrder = null;
      if (c.orders.length > 0) {
        lastOrder = c.orders.sort((a: any, b: any) => b.date.getTime() - a.date.getTime())[0].date;
      }

      return {
        id: c.id,
        name: c.name,
        email: c.email,
        phone: c.phone || 'N/A',
        joinedDate: c.joinedDate,
        orders: c.orders.length,
        totalSpent,
        lastOrder: lastOrder || c.joinedDate // Fallback if no orders
      };
    });

    if (paging) {
      return NextResponse.json({ customers: mappedCustomers, total, page: paging.page, pageSize: paging.pageSize });
    }
    return NextResponse.json({ customers: mappedCustomers });
  } catch (error) {
    console.error('Failed to load customers:', error);
    return NextResponse.json({ error: 'Failed to load customers' }, { status: 500 });
  }
}

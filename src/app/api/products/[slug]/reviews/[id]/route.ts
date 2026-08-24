import { NextRequest, NextResponse } from 'next/server';
import { getIronSession } from 'iron-session';
import { cookies } from 'next/headers';
import prisma from '@/lib/db';
import { sessionOptions, SessionData } from '@/lib/auth';

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ slug: string; id: string }> }
) {
  try {
    const cookieStore = await cookies();
    const session = await getIronSession<SessionData>(cookieStore, sessionOptions);

    if (!session.isLoggedIn) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { slug, id } = await params;

    const review = await prisma.review.findUnique({ where: { id } });
    if (!review || review.userId !== session.userId) {
      return NextResponse.json({ error: 'Review not found or unauthorized' }, { status: 404 });
    }

    await prisma.review.delete({ where: { id } });

    // Recalculate product rating
    const product = await prisma.product.findUnique({ where: { slug }, select: { id: true } });
    if (product) {
      const stats = await prisma.review.aggregate({
        where: { productId: product.id },
        _avg: { rating: true },
        _count: true,
      });
      await prisma.product.update({
        where: { id: product.id },
        data: {
          rating: Math.round((stats._avg.rating || 0) * 10) / 10,
          reviewCount: stats._count,
        },
      });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Review DELETE error:', error);
    return NextResponse.json({ error: 'Failed to delete review' }, { status: 500 });
  }
}

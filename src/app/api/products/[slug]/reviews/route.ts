import { NextRequest, NextResponse } from 'next/server';
import { getIronSession } from 'iron-session';
import { cookies } from 'next/headers';
import prisma from '@/lib/db';
import { sessionOptions, SessionData } from '@/lib/auth';
import { z } from 'zod';

const reviewSchema = z.object({
  rating: z.number({ message: 'Rating must be between 1 and 5' }).int().min(1, 'Rating must be between 1 and 5').max(5, 'Rating must be between 1 and 5'),
  title: z.string().trim().max(150).optional().nullable(),
  comment: z.string({ message: 'Please write a comment' }).trim().min(1, 'Please write a comment').max(2000, 'Comment is too long (max 2000 characters)'),
});

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await params;
    
    const product = await prisma.product.findUnique({
      where: { slug },
      select: { id: true },
    });

    if (!product) {
      return NextResponse.json({ error: 'Product not found' }, { status: 404 });
    }

    const reviews = await prisma.review.findMany({
      where: { productId: product.id },
      include: { user: { select: { name: true } } },
      orderBy: { createdAt: 'desc' },
    });

    return NextResponse.json({ reviews });
  } catch (error) {
    console.error('Reviews GET error:', error);
    return NextResponse.json({ error: 'Failed to fetch reviews' }, { status: 500 });
  }
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ slug: string }> }
) {
  try {
    const cookieStore = await cookies();
    const session = await getIronSession<SessionData>(cookieStore, sessionOptions);

    if (!session.isLoggedIn) {
      return NextResponse.json({ error: 'Please log in to write a review' }, { status: 401 });
    }

    const { slug } = await params;
    const parsed = reviewSchema.safeParse(await request.json());

    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message || 'Invalid review' }, { status: 400 });
    }
    const { rating, title, comment } = parsed.data;

    const product = await prisma.product.findUnique({
      where: { slug },
      select: { id: true, isActive: true, deletedAt: true },
    });

    if (!product || !product.isActive || product.deletedAt) {
      return NextResponse.json({ error: 'Product not found' }, { status: 404 });
    }

    // Check if user already reviewed this product
    const existingReview = await prisma.review.findUnique({
      where: { productId_userId: { productId: product.id, userId: session.userId } },
    });

    if (existingReview) {
      return NextResponse.json({ error: 'You have already reviewed this product' }, { status: 409 });
    }

    // Create the review
    const review = await prisma.review.create({
      data: {
        productId: product.id,
        userId: session.userId,
        rating,
        title: title || null,
        comment: comment.trim(),
      },
      include: { user: { select: { name: true } } },
    });

    // Recalculate product rating and review count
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

    return NextResponse.json({ success: true, review });
  } catch (error) {
    console.error('Review POST error:', error);
    return NextResponse.json({ error: 'Failed to submit review' }, { status: 500 });
  }
}

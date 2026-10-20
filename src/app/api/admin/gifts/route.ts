import { NextRequest, NextResponse } from 'next/server';
import { getIronSession } from 'iron-session';
import { cookies } from 'next/headers';
import prisma from '@/lib/db';
import { adminSessionOptions, SessionData } from '@/lib/auth';
import { giftFieldsSchema, checkGiftRules, toGiftData, giftPhotos } from '@/lib/gift-schema';
import { offerStatus } from '@/lib/gifts';

async function requireAdmin() {
  const cookieStore = await cookies();
  const session = await getIronSession<SessionData>(cookieStore, adminSessionOptions);
  return session.isLoggedIn && session.role === 'ADMIN';
}

export async function GET() {
  try {
    if (!(await requireAdmin())) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const offers = await prisma.giftOffer.findMany({ orderBy: [{ minOrderValue: 'asc' }, { createdAt: 'desc' }] });
    const productIds = offers.map((o) => o.productId).filter((id): id is string => !!id);
    const products = productIds.length
      ? await prisma.product.findMany({
          where: { id: { in: productIds } },
          select: { id: true, name: true, images: true, stock: true, isActive: true, deletedAt: true },
        })
      : [];

    const mapped = offers.map((o) => {
      const product = o.productId ? products.find((p) => p.id === o.productId) : null;
      const productProblem = o.productId
        ? !product || product.deletedAt || !product.isActive
          ? 'This product is no longer available'
          : product.stock < o.quantity
          ? 'This product is out of stock, so the gift is not being given'
          : null
        : null;
      return {
        id: o.id,
        name: o.name,
        minOrderValue: o.minOrderValue,
        productId: o.productId,
        giftName: o.productId ? (product?.name ?? null) : o.giftName,
        giftImage: o.productId ? (product?.images?.[0] ?? null) : giftPhotos(o)[0]?.url ?? null,
        giftImages: o.productId ? [] : giftPhotos(o),
        customerChooses: o.customerChooses,
        isCustom: !o.productId,
        quantity: o.quantity,
        isActive: o.isActive,
        showInBanner: o.showInBanner,
        bannerText: o.bannerText,
        status: offerStatus(o),
        startsAt: o.startsAt ? o.startsAt.toISOString() : null,
        expiry: o.expiry ? o.expiry.toISOString() : null,
        problem: productProblem,
      };
    });

    return NextResponse.json({ offers: mapped });
  } catch (error) {
    console.error('Failed to load gift offers:', error);
    return NextResponse.json({ error: 'Failed to load gift offers' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    if (!(await requireAdmin())) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const parsed = giftFieldsSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message || 'Invalid gift offer' }, { status: 400 });
    }
    const ruleError = await checkGiftRules(parsed.data);
    if (ruleError) return NextResponse.json({ error: ruleError }, { status: 400 });

    const offer = await prisma.giftOffer.create({ data: toGiftData(parsed.data) });
    return NextResponse.json({ success: true, offer });
  } catch (error) {
    console.error('Failed to create gift offer:', error);
    return NextResponse.json({ error: 'Failed to create gift offer' }, { status: 500 });
  }
}

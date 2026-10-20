import { NextRequest, NextResponse } from 'next/server';
import { getIronSession } from 'iron-session';
import { cookies } from 'next/headers';
import prisma from '@/lib/db';
import { adminSessionOptions, SessionData } from '@/lib/auth';
import { giftFieldsSchema, checkGiftRules, toGiftData, toOptionRows } from '@/lib/gift-schema';
import { offerStatus, rawOptions } from '@/lib/gifts';

async function requireAdmin() {
  const cookieStore = await cookies();
  const session = await getIronSession<SessionData>(cookieStore, adminSessionOptions);
  return session.isLoggedIn && session.role === 'ADMIN';
}

export async function GET() {
  try {
    if (!(await requireAdmin())) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const offers = await prisma.giftOffer.findMany({
      orderBy: [{ minOrderValue: 'asc' }, { createdAt: 'desc' }],
      include: { options: true },
    });
    const productIds = offers.flatMap((o) => rawOptions(o, o.options).map((x) => x.productId)).filter((id): id is string => !!id);
    const products = productIds.length
      ? await prisma.product.findMany({
          where: { id: { in: productIds } },
          select: { id: true, name: true, images: true, price: true, stock: true, isActive: true, deletedAt: true },
        })
      : [];

    const mapped = offers.map((o) => {
      const problems: string[] = [];
      const options = rawOptions(o, o.options).map((opt) => {
        const product = opt.productId ? products.find((p) => p.id === opt.productId) : null;
        let problem: string | null = null;
        if (opt.productId) {
          if (!product || product.deletedAt || !product.isActive) problem = 'This product is no longer available, so it is not offered';
          else if (product.stock < o.quantity) problem = 'This product is out of stock, so it is not offered';
        }
        if (problem) problems.push(`${product ? product.name.replace(/\s+/g, ' ').trim() : 'A gift'}: ${problem}`);
        return {
          id: opt.id,
          kind: opt.productId ? ('PRODUCT' as const) : ('CUSTOM' as const),
          productId: opt.productId,
          name: opt.productId ? (product ? product.name.replace(/\s+/g, ' ').trim() : null) : opt.name,
          description: opt.description,
          images: opt.productId ? (product?.images ?? []).map((url) => ({ url, label: null })) : opt.images,
          price: product?.price ?? null,
          stock: product?.stock ?? null,
          problem,
        };
      });
      return {
        id: o.id,
        name: o.name,
        minOrderValue: o.minOrderValue,
        options,
        quantity: o.quantity,
        isActive: o.isActive,
        showInBanner: o.showInBanner,
        bannerText: o.bannerText,
        status: offerStatus(o),
        startsAt: o.startsAt ? o.startsAt.toISOString() : null,
        expiry: o.expiry ? o.expiry.toISOString() : null,
        problem: problems.length > 0 ? problems.join('. ') : null,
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

    const offer = await prisma.$transaction(async (tx) => {
      const created = await tx.giftOffer.create({ data: toGiftData(parsed.data) });
      await tx.giftOption.createMany({ data: toOptionRows(created.id, parsed.data.options) });
      return created;
    });
    return NextResponse.json({ success: true, offer });
  } catch (error) {
    console.error('Failed to create gift offer:', error);
    return NextResponse.json({ error: 'Failed to create gift offer' }, { status: 500 });
  }
}

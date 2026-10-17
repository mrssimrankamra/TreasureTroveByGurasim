import { NextRequest, NextResponse } from 'next/server';
import { getIronSession } from 'iron-session';
import { cookies } from 'next/headers';
import prisma from '@/lib/db';
import { adminSessionOptions, SessionData } from '@/lib/auth';
import { couponFieldsSchema, checkCouponRules, toCouponData } from '@/lib/coupon-schema';
import { couponStatus } from '@/lib/coupons';

async function requireAdmin() {
  const cookieStore = await cookies();
  const session = await getIronSession<SessionData>(cookieStore, adminSessionOptions);
  return session.isLoggedIn && session.role === 'ADMIN';
}

export async function GET() {
  try {
    if (!(await requireAdmin())) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const [coupons, categories] = await Promise.all([
      prisma.coupon.findMany({ orderBy: { createdAt: 'desc' } }),
      prisma.category.findMany({ select: { id: true, name: true } }),
    ]);

    const mapped = coupons.map((c) => ({
      id: c.id,
      code: c.code,
      type: c.type,
      discount: c.discount,
      appliesOn: c.appliesOn,
      description: c.description,
      isActive: c.isActive,
      showInBanner: c.showInBanner,
      bannerText: c.bannerText,
      enablesCod: c.enablesCod,
      autoApply: c.autoApply,
      status: couponStatus(c),
      startsAt: c.startsAt ? c.startsAt.toISOString() : null,
      expiry: c.expiry ? c.expiry.toISOString() : null,
      minOrderValue: c.minOrderValue,
      minItems: c.minItems,
      maxDiscount: c.maxDiscount,
      usageLimit: c.usageLimit,
      perUserLimit: c.perUserLimit,
      usedCount: c.usedCount,
      firstOrderOnly: c.firstOrderOnly,
      categoryIds: c.categoryIds,
      categoryNames: c.categoryIds.map((id) => categories.find((cat) => cat.id === id)?.name).filter(Boolean),
    }));

    return NextResponse.json({ coupons: mapped });
  } catch (error) {
    console.error('Failed to load coupons:', error);
    return NextResponse.json({ error: 'Failed to load coupons' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    if (!(await requireAdmin())) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const parsed = couponFieldsSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message || 'Invalid coupon data' }, { status: 400 });
    }
    const ruleError = checkCouponRules(parsed.data);
    if (ruleError) return NextResponse.json({ error: ruleError }, { status: 400 });

    const existing = await prisma.coupon.findUnique({ where: { code: parsed.data.code } });
    if (existing) {
      return NextResponse.json({ error: `A coupon with the code ${parsed.data.code} already exists.` }, { status: 409 });
    }

    const coupon = await prisma.coupon.create({ data: toCouponData(parsed.data) });
    return NextResponse.json({ success: true, coupon });
  } catch (error) {
    console.error('Failed to create coupon:', error);
    return NextResponse.json({ error: 'Failed to create coupon' }, { status: 500 });
  }
}

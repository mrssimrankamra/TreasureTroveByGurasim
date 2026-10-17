import { NextResponse } from 'next/server';
import { getIronSession } from 'iron-session';
import { cookies } from 'next/headers';
import prisma from '@/lib/db';
import { adminSessionOptions, SessionData } from '@/lib/auth';
import { couponFieldsSchema, checkCouponRules, toCouponData } from '@/lib/coupon-schema';

async function requireAdmin() {
  const cookieStore = await cookies();
  const session = await getIronSession<SessionData>(cookieStore, adminSessionOptions);
  return session.isLoggedIn && session.role === 'ADMIN';
}

// Edit a coupon, or pause / resume it by sending only { isActive }
export async function PUT(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    if (!(await requireAdmin())) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    const { id } = await params;

    const existing = await prisma.coupon.findUnique({ where: { id } });
    if (!existing) return NextResponse.json({ error: 'Coupon not found' }, { status: 404 });

    // Start from the saved coupon and overlay what was sent, then validate the whole thing
    const body = await request.json();
    const merged = {
      code: existing.code,
      type: existing.type,
      discount: existing.discount,
      appliesOn: existing.appliesOn,
      startsAt: existing.startsAt ? existing.startsAt.toISOString() : null,
      expiry: existing.expiry ? existing.expiry.toISOString() : null,
      minOrderValue: existing.minOrderValue,
      minItems: existing.minItems,
      maxDiscount: existing.maxDiscount,
      usageLimit: existing.usageLimit,
      perUserLimit: existing.perUserLimit,
      firstOrderOnly: existing.firstOrderOnly,
      categoryIds: existing.categoryIds,
      description: existing.description,
      isActive: existing.isActive,
      showInBanner: existing.showInBanner,
      bannerText: existing.bannerText,
      enablesCod: existing.enablesCod,
      autoApply: existing.autoApply,
      ...body,
    };

    const parsed = couponFieldsSchema.safeParse(merged);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message || 'Invalid coupon data' }, { status: 400 });
    }
    const ruleError = checkCouponRules(parsed.data);
    if (ruleError) return NextResponse.json({ error: ruleError }, { status: 400 });

    if (parsed.data.code !== existing.code) {
      const clash = await prisma.coupon.findUnique({ where: { code: parsed.data.code } });
      if (clash) return NextResponse.json({ error: `A coupon with the code ${parsed.data.code} already exists.` }, { status: 409 });
    }

    const coupon = await prisma.coupon.update({ where: { id }, data: toCouponData(parsed.data) });
    return NextResponse.json({ success: true, coupon });
  } catch (error) {
    console.error('Failed to update coupon:', error);
    return NextResponse.json({ error: 'Failed to update coupon' }, { status: 500 });
  }
}

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    if (!(await requireAdmin())) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await params;
    await prisma.coupon.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Failed to delete coupon:', error);
    return NextResponse.json({ error: 'Failed to delete coupon' }, { status: 500 });
  }
}

import { NextResponse } from 'next/server';
import { getIronSession } from 'iron-session';
import { cookies } from 'next/headers';
import prisma from '@/lib/db';
import { adminSessionOptions, SessionData } from '@/lib/auth';
import { giftFieldsSchema, checkGiftRules, toGiftData, giftPhotos } from '@/lib/gift-schema';

async function requireAdmin() {
  const cookieStore = await cookies();
  const session = await getIronSession<SessionData>(cookieStore, adminSessionOptions);
  return session.isLoggedIn && session.role === 'ADMIN';
}

// Edit an offer, or pause / resume it by sending only { isActive }
export async function PUT(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    if (!(await requireAdmin())) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const { id } = await params;

    const existing = await prisma.giftOffer.findUnique({ where: { id } });
    if (!existing) return NextResponse.json({ error: 'Gift offer not found' }, { status: 404 });

    const body = await request.json();
    const merged = {
      name: existing.name,
      minOrderValue: existing.minOrderValue,
      productId: existing.productId,
      giftName: existing.giftName,
      giftImage: existing.giftImage,
      giftImages: giftPhotos(existing),
      customerChooses: existing.customerChooses,
      quantity: existing.quantity,
      isActive: existing.isActive,
      showInBanner: existing.showInBanner,
      bannerText: existing.bannerText,
      startsAt: existing.startsAt ? existing.startsAt.toISOString() : null,
      expiry: existing.expiry ? existing.expiry.toISOString() : null,
      ...body,
    };

    const parsed = giftFieldsSchema.safeParse(merged);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message || 'Invalid gift offer' }, { status: 400 });
    }
    // Pausing or resuming doesn't need the gift product to still be valid
    const onlyToggling = Object.keys(body).length === 1 && 'isActive' in body;
    if (!onlyToggling) {
      const ruleError = await checkGiftRules(parsed.data);
      if (ruleError) return NextResponse.json({ error: ruleError }, { status: 400 });
    }

    const offer = await prisma.giftOffer.update({ where: { id }, data: toGiftData(parsed.data) });
    return NextResponse.json({ success: true, offer });
  } catch (error) {
    console.error('Failed to update gift offer:', error);
    return NextResponse.json({ error: 'Failed to update gift offer' }, { status: 500 });
  }
}

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    if (!(await requireAdmin())) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const { id } = await params;
    await prisma.giftOffer.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Failed to delete gift offer:', error);
    return NextResponse.json({ error: 'Failed to delete gift offer' }, { status: 500 });
  }
}

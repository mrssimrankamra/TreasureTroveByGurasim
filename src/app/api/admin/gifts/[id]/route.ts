import { NextResponse, after } from 'next/server';
import { getIronSession } from 'iron-session';
import { cookies } from 'next/headers';
import prisma from '@/lib/db';
import { deleteRemovedMedia } from '@/lib/media-server';
import { adminSessionOptions, SessionData } from '@/lib/auth';
import { giftFieldsSchema, checkGiftRules, toGiftData, toOptionRows } from '@/lib/gift-schema';

async function requireAdmin() {
  const cookieStore = await cookies();
  const session = await getIronSession<SessionData>(cookieStore, adminSessionOptions);
  return session.isLoggedIn && session.role === 'ADMIN';
}

// Edit an offer (all fields, with its gifts), or pause / resume it by sending only { isActive }
export async function PUT(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    if (!(await requireAdmin())) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const { id } = await params;

    const existing = await prisma.giftOffer.findUnique({ where: { id } });
    if (!existing) return NextResponse.json({ error: 'Gift offer not found' }, { status: 404 });

    const body = await request.json();

    // Pausing or resuming changes nothing else (and doesn't need the gift products to still be valid)
    if (Object.keys(body).length === 1 && typeof body.isActive === 'boolean') {
      const offer = await prisma.giftOffer.update({ where: { id }, data: { isActive: body.isActive } });
      return NextResponse.json({ success: true, offer });
    }

    const parsed = giftFieldsSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message || 'Invalid gift offer' }, { status: 400 });
    }
    const ruleError = await checkGiftRules(parsed.data);
    if (ruleError) return NextResponse.json({ error: ruleError }, { status: 400 });

    const optionsBefore = await prisma.giftOption.findMany({ where: { offerId: id } });
    const offer = await prisma.$transaction(async (tx) => {
      const updated = await tx.giftOffer.update({ where: { id }, data: toGiftData(parsed.data) });
      await tx.giftOption.deleteMany({ where: { offerId: id } });
      await tx.giftOption.createMany({ data: toOptionRows(id, parsed.data.options) });
      return updated;
    });
    after(async () => deleteRemovedMedia([existing, optionsBefore], [offer, await prisma.giftOption.findMany({ where: { offerId: id } })]));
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
    const before = await prisma.giftOffer.findUnique({ where: { id }, include: { options: true } }).catch(() => null);
    await prisma.giftOffer.delete({ where: { id } });
    after(() => deleteRemovedMedia(before, null));
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Failed to delete gift offer:', error);
    return NextResponse.json({ error: 'Failed to delete gift offer' }, { status: 500 });
  }
}

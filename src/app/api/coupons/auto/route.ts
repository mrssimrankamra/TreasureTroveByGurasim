import { z } from 'zod';
import { NextRequest, NextResponse } from 'next/server';
import { getIronSession } from 'iron-session';
import { cookies } from 'next/headers';
import prisma from '@/lib/db';
import { sessionOptions, SessionData } from '@/lib/auth';
import { checkRateLimit } from '@/lib/rate-limit';
import { evaluateCoupon, type CouponUnlock } from '@/lib/coupons';
import { couponLabelFor } from '@/lib/pricing';

const schema = z.object({
  items: z.array(z.object({ productId: z.string(), quantity: z.number().int().positive() })).min(1),
  // "VAULT" when the customer is paying to add the items to their vault (free-shipping offers can't apply then)
  kind: z.enum(['STANDARD', 'VAULT']).optional(),
});

const inr = (n: number) => `₹${n.toLocaleString('en-IN')}`;

function unlockText(offer: string, u: CouponUnlock, categoryNames: string[]): string {
  const from = categoryNames.length > 0 ? ` from ${categoryNames.slice(0, 2).join(' or ')}` : '';
  switch (u.kind) {
    case 'MIN_VALUE':
      return `Add ${inr(u.amount)} more${categoryNames.length > 0 ? ` of ${categoryNames.slice(0, 2).join(' or ')}` : ''} to unlock ${offer}`;
    case 'MIN_ITEMS':
      return `Add ${u.count} more item${u.count === 1 ? '' : 's'}${from} to unlock ${offer}`;
    case 'CATEGORY':
      return `Add something${from} to unlock ${offer}`;
    case 'LOGIN':
      return `Verify your email to unlock ${offer}`;
  }
}

/**
 * The offer that applies to this cart by itself (coupons the admin marked "apply automatically"), plus what the
 * customer could add to unlock the ones they don't qualify for yet. Uses exactly the same rules as typing a code.
 */
export async function POST(request: NextRequest) {
  try {
    try {
      await checkRateLimit(request, 40, 'coupon-auto');
    } catch {
      return NextResponse.json({ applied: null, hints: [] }, { status: 429 });
    }

    const parsed = schema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return NextResponse.json({ applied: null, hints: [] }, { status: 400 });
    const { items, kind } = parsed.data;

    const session = await getIronSession<SessionData>(await cookies(), sessionOptions);
    const userId = session.isLoggedIn ? session.userId : null;

    const products = await prisma.product.findMany({
      where: { id: { in: items.map((i) => i.productId) }, isActive: true, deletedAt: null },
      select: { id: true, categoryId: true, price: true, originalPrice: true },
    });
    const cartItems = items.flatMap((i) => {
      const p = products.find((x) => x.id === i.productId);
      return p ? [{ productId: p.id, categoryId: p.categoryId, price: p.price, mrp: p.originalPrice || p.price, quantity: i.quantity }] : [];
    });
    if (cartItems.length === 0) return NextResponse.json({ applied: null, hints: [] });

    const candidates = await prisma.coupon.findMany({ where: { autoApply: true, isActive: true, enablesCod: false } });
    if (candidates.length === 0) return NextResponse.json({ applied: null, hints: [] });

    let best: { coupon: (typeof candidates)[number]; discount: number; freeShipping: boolean } | null = null;
    const unlockable: { offer: string; unlock: CouponUnlock; rank: number }[] = [];

    for (const c of candidates) {
      const ev = await evaluateCoupon({ code: c.code, items: cartItems, userId });
      if (ev.ok) {
        // A free-shipping offer has nothing to give a vault purchase (shipping is paid at delivery)
        if (kind === 'VAULT' && ev.freeShipping) continue;
        if (ev.discount <= 0 && !ev.freeShipping) continue;
        if (
          !best ||
          ev.discount > best.discount ||
          (ev.discount === best.discount && ev.freeShipping && !best.freeShipping)
        ) {
          best = { coupon: ev.coupon, discount: ev.discount, freeShipping: ev.freeShipping };
        }
      } else if (ev.unlock) {
        if (kind === 'VAULT' && c.type === 'FREE_SHIPPING') continue;
        const rank = ev.unlock.kind === 'MIN_VALUE' ? ev.unlock.amount : ev.unlock.kind === 'MIN_ITEMS' ? ev.unlock.count * 1000 : 100000;
        unlockable.push({ offer: couponLabelFor(c), unlock: ev.unlock, rank });
      }
    }

    // Names of the categories an offer is limited to, for the hints
    const catIds = Array.from(new Set(unlockable.flatMap((u) => ('categoryIds' in u.unlock ? u.unlock.categoryIds : []))));
    const cats = catIds.length ? await prisma.category.findMany({ where: { id: { in: catIds } }, select: { id: true, name: true } }) : [];
    const nameOf = (ids: string[]) => ids.map((id) => cats.find((c) => c.id === id)?.name).filter((n): n is string => !!n);

    const hints = unlockable
      .sort((a, b) => a.rank - b.rank)
      .slice(0, 2)
      .map((u) => unlockText(u.offer, u.unlock, 'categoryIds' in u.unlock ? nameOf(u.unlock.categoryIds) : []));

    return NextResponse.json({
      applied: best
        ? {
            code: best.coupon.code,
            discountAmount: best.discount,
            freeShipping: best.freeShipping,
            label: couponLabelFor(best.coupon),
          }
        : null,
      hints,
    });
  } catch (error) {
    console.error('Automatic coupon check failed:', error);
    return NextResponse.json({ applied: null, hints: [] });
  }
}

import { z } from 'zod';
import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import { NextRequest, NextResponse } from 'next/server';
import { getIronSession } from 'iron-session';
import { cookies } from 'next/headers';
import prisma from '@/lib/db';
import { sessionOptions, SessionData, defaultSession } from '@/lib/auth';

const schema = z.object({ password: z.string().min(1).max(200) });

// An order that is still being paid for or on its way to the customer
const IN_PROGRESS = ['CONFIRMED', 'PROCESSING', 'SHIPPED'];

/**
 * A customer deletes their own account. Their addresses, wishlist and reviews are removed.
 * Orders are kept for our records and invoices, so an account that has orders is anonymised
 * (name, email, phone and password wiped, which also frees the email) instead of removed.
 */
export async function POST(request: NextRequest) {
  try {
    const cookieStore = await cookies();
    const session = await getIronSession<SessionData>(cookieStore, sessionOptions);
    if (!session.isLoggedIn || !session.userId) {
      return NextResponse.json({ success: false, error: 'Not authenticated' }, { status: 401 });
    }

    const parsed = schema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) {
      return NextResponse.json({ success: false, error: 'Please enter your password to confirm.' }, { status: 400 });
    }

    const user = await prisma.user.findUnique({ where: { id: session.userId } });
    if (!user || user.role !== 'CUSTOMER') {
      return NextResponse.json({ success: false, error: 'This account cannot be deleted here.' }, { status: 403 });
    }

    const hashed = user.password.startsWith('$2a$') || user.password.startsWith('$2b$');
    const passwordOk = hashed ? await bcrypt.compare(parsed.data.password, user.password) : user.password === parsed.data.password;
    if (!passwordOk) {
      return NextResponse.json({ success: false, error: 'That password is not correct.' }, { status: 400 });
    }

    const now = new Date();
    const inProgress = await prisma.order.count({
      where: {
        customerId: user.id,
        // a vault purchase stays "confirmed" for good; what matters for it is the items still in the vault (checked below)
        kind: { not: 'VAULT' },
        OR: [{ status: { in: IN_PROGRESS } }, { status: 'PENDING_PAYMENT', stockHeldUntil: { gt: now } }],
      },
    });
    if (inProgress > 0) {
      return NextResponse.json(
        { success: false, error: 'You have an order that is still being processed or delivered. You can delete your account once it is delivered.' },
        { status: 409 }
      );
    }

    const inVault = await prisma.vaultItem.count({ where: { userId: user.id, status: { in: ['IN_VAULT', 'SHIPPING'] } } });
    if (inVault > 0) {
      return NextResponse.json(
        { success: false, error: 'Your vault still has items you have paid for. Please get them delivered first (My Vault), or contact us.' },
        { status: 409 }
      );
    }

    await prisma.$transaction(async (tx) => {
      await tx.review.deleteMany({ where: { userId: user.id } });
      await tx.wishlistItem.deleteMany({ where: { userId: user.id } });
      await tx.address.deleteMany({ where: { userId: user.id } });

      const orders = await tx.order.count({ where: { customerId: user.id } });
      if (orders === 0) {
        await tx.user.delete({ where: { id: user.id } });
      } else {
        await tx.user.update({
          where: { id: user.id },
          data: {
            name: 'Deleted customer',
            email: `deleted-${user.id}@deleted.invalid`,
            phone: null,
            password: await bcrypt.hash(crypto.randomBytes(24).toString('hex'), 10),
            twoFactorEnabled: false,
            twoFactorSecret: null,
            recoveryCodes: null,
          },
        });
      }
    });

    Object.assign(session, defaultSession);
    await session.save();
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Delete account error:', error);
    return NextResponse.json({ success: false, error: 'Something went wrong. Please try again.' }, { status: 500 });
  }
}

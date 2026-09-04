import { NextRequest, NextResponse } from 'next/server';
import { getIronSession } from 'iron-session';
import { cookies } from 'next/headers';
import prisma from '@/lib/db';
import { adminSessionOptions, SessionData } from '@/lib/auth';
import * as OTPAuth from 'otpauth';
import { z } from 'zod';
import { checkDistributedRateLimit } from '@/lib/rate-limit';

const verifySchema = z.object({
  token: z.string().min(6).max(10),
});

export async function POST(request: NextRequest) {
  try {
    const cookieStore = await cookies();
    const session = await getIronSession<SessionData>(cookieStore, adminSessionOptions);

    if (!session.isPending2FA || !session.tempUserId) {
      return NextResponse.json({ success: false, error: 'Invalid session state' }, { status: 401 });
    }

    const rl = await checkDistributedRateLimit(`admin-2fa:${session.tempUserId}`, 5, 15);
    if (!rl.success) {
      return NextResponse.json({ success: false, error: 'Too many attempts. Please try again later.' }, { status: 429 });
    }

    const body = await request.json();
    const result = verifySchema.safeParse(body);
    if (!result.success) {
      return NextResponse.json({ success: false, error: 'Invalid token format' }, { status: 400 });
    }

    const { token } = result.data;

    const user = await prisma.user.findUnique({
      where: { id: session.tempUserId },
    });

    if (!user || !user.twoFactorEnabled || !user.twoFactorSecret) {
      return NextResponse.json({ success: false, error: '2FA not properly configured' }, { status: 400 });
    }

    let isRecovery = false;
    if (user.recoveryCodes) {
      try {
        const codes: string[] = JSON.parse(user.recoveryCodes);
        if (codes.includes(token)) {
          isRecovery = true;
          const newCodes = codes.filter(c => c !== token);
          await prisma.user.update({
            where: { id: user.id },
            data: { recoveryCodes: JSON.stringify(newCodes) },
          });
        }
      } catch (e) {
      }
    }

    let isValid = isRecovery;
    if (!isRecovery) {
      let totp = new OTPAuth.TOTP({ secret: OTPAuth.Secret.fromBase32(user.twoFactorSecret) });
      isValid = totp.validate({ token, window: 1 }) !== null;
    }

    if (!isValid) {
      return NextResponse.json({ success: false, error: 'Invalid code' }, { status: 401 });
    }

    session.userId = user.id;
    session.name = user.name;
    session.email = user.email;
    session.phone = user.phone || '';
    session.role = user.role;
    session.joinedDate = user.joinedDate.toISOString().split('T')[0];
    session.isLoggedIn = true;
    session.isPending2FA = false;
    session.tempUserId = undefined;

    await session.save();

    return NextResponse.json({ success: true, user: { id: user.id, email: user.email, role: user.role } });
  } catch (error) {
    console.error('2FA Verify Error:', error);
    return NextResponse.json({ success: false, error: 'Internal server error' }, { status: 500 });
  }
}

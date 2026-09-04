import { NextRequest, NextResponse } from 'next/server';
import { getIronSession } from 'iron-session';
import { cookies } from 'next/headers';
import prisma from '@/lib/db';
import { adminSessionOptions, SessionData } from '@/lib/auth';
import * as OTPAuth from 'otpauth';
import QRCode from 'qrcode';
import { z } from 'zod';
import crypto from 'crypto';
import { checkDistributedRateLimit } from '@/lib/rate-limit';

export async function GET(request: NextRequest) {
  try {
    const cookieStore = await cookies();
    const session = await getIronSession<SessionData>(cookieStore, adminSessionOptions);
    if (!session.isLoggedIn || session.role !== 'ADMIN') return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const user = await prisma.user.findUnique({ where: { id: session.userId } });
    if (!user) return NextResponse.json({ error: 'User not found' }, { status: 404 });
    if (user.twoFactorEnabled) return NextResponse.json({ error: '2FA already enabled' }, { status: 400 });

    let secret = new OTPAuth.Secret({ size: 20 });
    let totp = new OTPAuth.TOTP({
      issuer: 'TreasureTrove Admin',
      label: user.email,
      algorithm: 'SHA1',
      digits: 6,
      period: 30,
      secret: secret
    });
    const qrCodeUrl = await QRCode.toDataURL(totp.toString());

    const recoveryCodes = Array.from({ length: 8 }, () => crypto.randomBytes(4).toString('hex'));

    await prisma.user.update({
      where: { id: user.id },
      data: {
        twoFactorSecret: secret.base32,
        recoveryCodes: JSON.stringify(recoveryCodes),
      },
    });

    return NextResponse.json({ success: true, qrCodeUrl, secret: secret.base32, recoveryCodes });
  } catch (error) {
    console.error('2FA Setup GET Error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const cookieStore = await cookies();
    const session = await getIronSession<SessionData>(cookieStore, adminSessionOptions);
    if (!session.isLoggedIn || session.role !== 'ADMIN') return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const rl = await checkDistributedRateLimit(`admin-setup-2fa:${session.userId}`, 5, 15);
    if (!rl.success) return NextResponse.json({ error: 'Too many attempts' }, { status: 429 });

    const body = await request.json();
    if (!body.token) return NextResponse.json({ error: 'Token required' }, { status: 400 });

    const user = await prisma.user.findUnique({ where: { id: session.userId } });
    if (!user || !user.twoFactorSecret) return NextResponse.json({ error: 'Setup not initiated' }, { status: 400 });

    let totp = new OTPAuth.TOTP({ secret: OTPAuth.Secret.fromBase32(user.twoFactorSecret) });
    const delta = totp.validate({ token: body.token, window: 1 });
    if (delta === null) return NextResponse.json({ error: 'Invalid code' }, { status: 400 });

    await prisma.user.update({
      where: { id: user.id },
      data: { twoFactorEnabled: true },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

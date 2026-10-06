import { NextRequest, NextResponse } from 'next/server';
import { getIronSession } from 'iron-session';
import { cookies } from 'next/headers';
import prisma from '@/lib/db';
import { sessionOptions, SessionData } from '@/lib/auth';
import { generateOtp, verifyStoredOtp } from '@/lib/otp';

import { z } from 'zod';
import { checkRateLimit } from '@/lib/rate-limit';

const verifySchema = z.object({
  otp: z.string().length(6).regex(/^\d{6}$/),
  email: z.string().email(),
  purpose: z.enum(['register', 'reset']),
});

export async function POST(request: NextRequest) {
  try {
    try {
      await checkRateLimit(request, 15, 'verify-otp');
    } catch (e) {
      return NextResponse.json({ success: false, error: 'Too many requests' }, { status: 429 });
    }

    const body = await request.json();
    const result = verifySchema.safeParse(body);
    
    if (!result.success) {
      return NextResponse.json(
        { success: false, error: 'Invalid input data' },
        { status: 400 }
      );
    }
    
    const { otp, email, purpose } = result.data;

    // Registration OTP verification
    if (purpose === 'register') {
      const entry = await verifyStoredOtp(email.toLowerCase(), otp, 'register');

      if (!entry || !entry.pendingData) {
        return NextResponse.json(
          { success: false, error: 'Invalid or expired verification code. Please request a new one.' },
          { status: 400 }
        );
      }

      const { name, email: storedEmail, hashedPassword } = entry.pendingData;

      // Double-check user doesn't exist (race condition guard)
      const existing = await prisma.user.findUnique({
        where: { email: storedEmail },
      });

      if (existing) {
        return NextResponse.json(
          { success: false, error: 'Email already registered' },
          { status: 409 }
        );
      }

      // Create user with pre-hashed password
      const newUser = await prisma.user.create({
        data: {
          name,
          email: storedEmail,
          password: hashedPassword,
          role: 'CUSTOMER',
        },
      });

      // Create session
      const cookieStore = await cookies();
      const session = await getIronSession<SessionData>(cookieStore, sessionOptions);

      session.userId = newUser.id;
      session.name = newUser.name;
      session.email = newUser.email;
      session.phone = newUser.phone || '';
      session.role = newUser.role;
      session.joinedDate = newUser.joinedDate.toISOString().split('T')[0];
      session.isLoggedIn = true;

      await session.save();

      return NextResponse.json({
        success: true,
        user: {
          id: newUser.id,
          name: newUser.name,
          email: newUser.email,
          phone: newUser.phone || '',
          joinedDate: newUser.joinedDate.toISOString().split('T')[0],
        },
      });
    }

    // Password reset OTP verification
    if (purpose === 'reset') {
      const entry = await verifyStoredOtp(email.toLowerCase(), otp, 'reset');

      if (!entry) {
        return NextResponse.json(
          { success: false, error: 'Invalid or expired verification code. Please request a new one.' },
          { status: 400 }
        );
      }

      // Remember that this code was verified so the final reset step can use it once
      await generateOtp(email.toLowerCase(), 'reset-verified', undefined, otp);

      return NextResponse.json({ success: true, message: 'OTP verified' });
    }

    return NextResponse.json(
      { success: false, error: 'Invalid request' },
      { status: 400 }
    );
  } catch (error) {
    console.error('Verify OTP error:', error);
    return NextResponse.json(
      { success: false, error: 'Internal server error' },
      { status: 500 }
    );
  }
}

import { NextRequest, NextResponse } from 'next/server';
import { getIronSession } from 'iron-session';
import { cookies } from 'next/headers';
import prisma from '@/lib/db';
import { sessionOptions, SessionData } from '@/lib/auth';
import { verifyStoredOtp } from '@/lib/otp';

export async function POST(request: NextRequest) {
  try {
    const { otp, email, purpose } = await request.json();

    // Validate OTP format
    if (!otp || otp.length !== 6 || !/^\d{6}$/.test(otp)) {
      return NextResponse.json(
        { success: false, error: 'Invalid OTP. Must be 6 digits.' },
        { status: 400 }
      );
    }

    if (!email) {
      return NextResponse.json(
        { success: false, error: 'Email is required' },
        { status: 400 }
      );
    }

    // Registration OTP verification
    if (purpose === 'register') {
      const entry = verifyStoredOtp(email.toLowerCase(), otp, 'register');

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
      const entry = verifyStoredOtp(email.toLowerCase(), otp, 'reset');

      if (!entry) {
        return NextResponse.json(
          { success: false, error: 'Invalid or expired verification code. Please request a new one.' },
          { status: 400 }
        );
      }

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

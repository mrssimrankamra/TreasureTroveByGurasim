import { NextRequest, NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import prisma from '@/lib/db';
import { generateOtp } from '@/lib/otp';
import { sendOtpEmail } from '@/lib/email';

export async function POST(request: NextRequest) {
  try {
    const { name, email, password } = await request.json();

    if (!name || !email || !password) {
      return NextResponse.json(
        { success: false, error: 'Name, email, and password are required' },
        { status: 400 }
      );
    }

    if (password.length < 6) {
      return NextResponse.json(
        { success: false, error: 'Password must be at least 6 characters' },
        { status: 400 }
      );
    }

    // Check if user already exists
    const existingUser = await prisma.user.findUnique({
      where: { email: email.toLowerCase() },
    });

    if (existingUser) {
      return NextResponse.json(
        { success: false, error: 'Email already registered' },
        { status: 409 }
      );
    }

    // Hash password immediately (never send plain password to client)
    const hashedPassword = await bcrypt.hash(password, 10);

    // Generate real OTP and store pending data server-side
    const otp = generateOtp(email.toLowerCase(), 'register', {
      name,
      email: email.toLowerCase(),
      hashedPassword,
    });

    // Send OTP email
    await sendOtpEmail(email.toLowerCase(), name, otp);

    return NextResponse.json({
      success: true,
      message: 'Verification code sent to your email',
      // Only return email (needed by client for verify-otp call) — NO password data
      email: email.toLowerCase(),
    });
  } catch (error) {
    console.error('Register error:', error);
    return NextResponse.json(
      { success: false, error: 'Internal server error' },
      { status: 500 }
    );
  }
}

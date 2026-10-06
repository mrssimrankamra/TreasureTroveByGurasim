import { NextRequest, NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import prisma from '@/lib/db';
import { generateOtp } from '@/lib/otp';
import { sendOtpEmail } from '@/lib/email';

import { z } from 'zod';
import { checkRateLimit } from '@/lib/rate-limit';

const registerSchema = z.object({
  name: z.string().min(2).max(100),
  email: z.string().email(),
  password: z.string().min(6).max(100),
});

export async function POST(request: NextRequest) {
  try {
    try {
      await checkRateLimit(request, 5, 'register');
    } catch (e) {
      return NextResponse.json({ success: false, error: 'Too many requests' }, { status: 429 });
    }

    const body = await request.json();
    const result = registerSchema.safeParse(body);
    
    if (!result.success) {
      return NextResponse.json(
        { success: false, error: 'Invalid input data. Password must be at least 6 characters.' },
        { status: 400 }
      );
    }
    
    const { name, email, password } = result.data;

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
    const otp = await generateOtp(email.toLowerCase(), 'register', {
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

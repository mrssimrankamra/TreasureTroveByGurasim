import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import prisma from '@/lib/db';
import { generateOtp } from '@/lib/otp';
import { sendOtpEmail } from '@/lib/email';
import { checkRateLimit, checkDistributedRateLimit } from '@/lib/rate-limit';

const schema = z.object({
  email: z.string().trim().email().max(200),
  name: z.string().trim().max(100).optional(),
});

// Step 1 of checking out without signing in first: email a 6-digit code to the address the customer typed.
export async function POST(request: NextRequest) {
  try {
    try {
      await checkRateLimit(request, 6, 'checkout-otp-send');
    } catch {
      return NextResponse.json({ success: false, error: 'Too many requests. Please wait a minute and try again.' }, { status: 429 });
    }

    const parsed = schema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json({ success: false, error: 'Please enter a valid email address.' }, { status: 400 });
    }
    const email = parsed.data.email.toLowerCase();

    // Stops anyone from flooding one inbox with codes
    const limit = await checkDistributedRateLimit(`checkout-otp:${email}`, 5, 15);
    if (!limit.success) {
      return NextResponse.json({ success: false, error: 'Too many codes requested for this email. Please try again in a few minutes.' }, { status: 429 });
    }

    // Store accounts only: the admin account has its own login
    const existing = await prisma.user.findUnique({ where: { email }, select: { role: true, name: true } });
    if (existing && existing.role !== 'CUSTOMER') {
      return NextResponse.json({ success: false, error: 'This email address can’t be used to place orders. Please use a different email.' }, { status: 400 });
    }

    const otp = await generateOtp(email, 'checkout');
    const sent = await sendOtpEmail(email, parsed.data.name || existing?.name || 'there', otp);
    if (!sent) {
      return NextResponse.json({ success: false, error: 'We couldn’t send the code right now. Please try again in a moment.' }, { status: 502 });
    }

    // Deliberately says nothing about whether an account already exists for this email
    return NextResponse.json({ success: true, email });
  } catch (error) {
    console.error('Checkout OTP send error:', error);
    return NextResponse.json({ success: false, error: 'Something went wrong. Please try again.' }, { status: 500 });
  }
}

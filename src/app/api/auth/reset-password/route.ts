import { NextRequest, NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import prisma from '@/lib/db';
import { generateOtp, verifyStoredOtp } from '@/lib/otp';
import { sendOtpEmail } from '@/lib/email';

import { z } from 'zod';
import { checkRateLimit } from '@/lib/rate-limit';

const resetSchema = z.object({
  email: z.string().email(),
  otp: z.string().length(6).regex(/^\d{6}$/).optional(),
  newPassword: z.string().min(6).max(100).optional(),
});

export async function POST(request: NextRequest) {
  try {
    try {
      await checkRateLimit(request, 10, 'reset-password');
    } catch (e) {
      return NextResponse.json({ success: false, error: 'Too many requests' }, { status: 429 });
    }

    const body = await request.json();
    const result = resetSchema.safeParse(body);
    
    if (!result.success) {
      return NextResponse.json(
        { success: false, error: 'Invalid input data' },
        { status: 400 }
      );
    }
    
    const { email, otp, newPassword } = result.data;

    // ─── Step 1: Request reset (send OTP) ─────────────────────────────
    if (!otp && !newPassword) {
      const user = await prisma.user.findUnique({
        where: { email: email.toLowerCase() },
      });

      if (!user) {
        return NextResponse.json(
          { success: false, error: 'No account found with this email' },
          { status: 404 }
        );
      }

      // Block admin password resets from the store
      if (user.role === 'ADMIN') {
        return NextResponse.json(
          { success: false, error: 'Admin accounts cannot reset password here.' },
          { status: 403 }
        );
      }

      // Generate and send OTP
      const otpCode = generateOtp(email.toLowerCase(), 'reset');
      await sendOtpEmail(email.toLowerCase(), user.name, otpCode);

      return NextResponse.json({
        success: true,
        message: 'Verification code sent to your email',
      });
    }

    // ─── Step 2: Verify OTP only (called from the OTP screen) ─────────
    if (otp && !newPassword) {
      const entry = verifyStoredOtp(email.toLowerCase(), otp, 'reset');

      if (!entry) {
        return NextResponse.json(
          { success: false, error: 'Invalid or expired verification code.' },
          { status: 400 }
        );
      }

      // Generate a temporary token so the password reset step can proceed
      // Re-store a short-lived entry for the reset step
      generateOtp(email.toLowerCase(), 'reset');

      return NextResponse.json({
        success: true,
        message: 'OTP verified. You can now reset your password.',
      });
    }

    // ─── Step 3: Reset password ───────────────────────────────────────
    if (newPassword) {
      if (newPassword.length < 6) {
        return NextResponse.json(
          { success: false, error: 'Password must be at least 6 characters' },
          { status: 400 }
        );
      }

      // Hash and update password
      const hashedPassword = await bcrypt.hash(newPassword, 10);

      await prisma.user.update({
        where: { email: email.toLowerCase() },
        data: { password: hashedPassword },
      });

      return NextResponse.json({
        success: true,
        message: 'Password reset successfully. You can now log in.',
      });
    }

    return NextResponse.json(
      { success: false, error: 'Invalid request' },
      { status: 400 }
    );
  } catch (error) {
    console.error('Reset password error:', error);
    return NextResponse.json(
      { success: false, error: 'Internal server error' },
      { status: 500 }
    );
  }
}

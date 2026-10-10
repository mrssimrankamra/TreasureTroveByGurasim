import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import bcrypt from 'bcryptjs';
import { getIronSession } from 'iron-session';
import { cookies } from 'next/headers';
import prisma from '@/lib/db';
import { verifyStoredOtp } from '@/lib/otp';
import { generatePassword } from '@/lib/account-password';
import { sendAccountCreatedEmail } from '@/lib/email';
import { sessionOptions, SessionData } from '@/lib/auth';
import { checkRateLimit } from '@/lib/rate-limit';

const schema = z.object({
  email: z.string().trim().email().max(200),
  otp: z.string().trim().regex(/^\d{6}$/),
  name: z.string().trim().max(100).optional(),
  phone: z.string().trim().max(20).optional(),
});

// Step 2 of checking out without signing in first: the code proves the customer owns the email.
//  - email already has a customer account  -> they are signed in to it (nothing is created or changed)
//  - email is new                           -> an account is created with a random password, which is emailed
export async function POST(request: NextRequest) {
  try {
    try {
      await checkRateLimit(request, 10, 'checkout-otp-verify');
    } catch {
      return NextResponse.json({ success: false, error: 'Too many attempts. Please wait a minute and try again.' }, { status: 429 });
    }

    const parsed = schema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json({ success: false, error: 'Enter the 6-digit code from your email.' }, { status: 400 });
    }
    const email = parsed.data.email.toLowerCase();

    const entry = await verifyStoredOtp(email, parsed.data.otp, 'checkout');
    if (!entry) {
      return NextResponse.json({ success: false, error: 'That code is incorrect or has expired. Please check it or request a new one.' }, { status: 400 });
    }

    let user = await prisma.user.findUnique({ where: { email } });
    let isNewAccount = false;

    if (user && user.role !== 'CUSTOMER') {
      return NextResponse.json({ success: false, error: 'This email address can’t be used to place orders.' }, { status: 403 });
    }

    if (!user) {
      const name = parsed.data.name || email.split('@')[0];
      const password = generatePassword();
      try {
        user = await prisma.user.create({
          data: {
            name,
            email,
            phone: parsed.data.phone || null,
            password: await bcrypt.hash(password, 10),
            role: 'CUSTOMER',
          },
        });
        isNewAccount = true;
        // The customer never chose a password, so email them the one we generated.
        // Awaited: on Vercel an un-awaited email can be dropped when the response is sent.
        const emailed = await sendAccountCreatedEmail(email, name, password);
        if (!emailed) console.error(`Account created for ${email} but the password email could not be sent`);
      } catch (error: any) {
        // Two verifications racing for the same new email: the other one created the account, so just use it
        if (error?.code !== 'P2002') throw error;
        user = await prisma.user.findUnique({ where: { email } });
        if (!user) throw error;
      }
    }

    const cookieStore = await cookies();
    const session = await getIronSession<SessionData>(cookieStore, sessionOptions);
    session.userId = user.id;
    session.name = user.name;
    session.email = user.email;
    session.phone = user.phone || '';
    session.role = user.role;
    session.joinedDate = user.joinedDate.toISOString().split('T')[0];
    session.isLoggedIn = true;
    await session.save();

    return NextResponse.json({
      success: true,
      isNewAccount,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        phone: user.phone || '',
        joinedDate: user.joinedDate.toISOString().split('T')[0],
      },
    });
  } catch (error) {
    console.error('Checkout OTP verify error:', error);
    return NextResponse.json({ success: false, error: 'Something went wrong. Please try again.' }, { status: 500 });
  }
}

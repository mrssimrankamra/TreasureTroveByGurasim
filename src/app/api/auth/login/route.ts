import { NextRequest, NextResponse } from 'next/server';
import { getIronSession } from 'iron-session';
import { cookies } from 'next/headers';
import bcrypt from 'bcryptjs';
import prisma from '@/lib/db';
import { sessionOptions, adminSessionOptions, SessionData } from '@/lib/auth';

import { z } from 'zod';
import { checkRateLimit } from '@/lib/rate-limit';

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
  source: z.string().optional(),
});

export async function POST(request: NextRequest) {
  try {
    try {
      await checkRateLimit(request, 10, 'login');
    } catch (e) {
      return NextResponse.json({ success: false, error: 'Too many requests' }, { status: 429 });
    }

    const body = await request.json();
    const result = loginSchema.safeParse(body);
    
    if (!result.success) {
      return NextResponse.json(
        { success: false, error: 'Invalid input data' },
        { status: 400 }
      );
    }
    
    const { email, password, source } = result.data;

    // Find user by email
    const user = await prisma.user.findUnique({
      where: { email: email.toLowerCase() },
    });

    if (!user) {
      return NextResponse.json(
        { success: false, error: 'Invalid email or password' },
        { status: 401 }
      );
    }

    // Check password — support both hashed and plain-text (for seeded demo users)
    let passwordMatch = false;
    if (user.password.startsWith('$2a$') || user.password.startsWith('$2b$')) {
      passwordMatch = await bcrypt.compare(password, user.password);
    } else {
      // Plain-text comparison for demo/seeded users
      passwordMatch = user.password === password;
    }

    if (!passwordMatch) {
      return NextResponse.json(
        { success: false, error: 'Invalid email or password' },
        { status: 401 }
      );
    }

    // Block admin accounts from store login (but allow from admin panel)
    if (user.role === 'ADMIN' && source !== 'admin') {
      return NextResponse.json(
        { success: false, error: 'Admin accounts cannot log in here. Please use the admin panel.' },
        { status: 403 }
      );
    }

    // Block non-admin accounts from admin login
    if (user.role !== 'ADMIN' && source === 'admin') {
      return NextResponse.json(
        { success: false, error: 'You do not have admin access.' },
        { status: 403 }
      );
    }

    // Create session — use separate cookie for admin vs customer
    const cookieStore = await cookies();
    const opts = source === 'admin' ? adminSessionOptions : sessionOptions;
    const session = await getIronSession<SessionData>(cookieStore, opts);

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
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        phone: user.phone || '',
        role: user.role,
        joinedDate: user.joinedDate.toISOString().split('T')[0],
      },
    });
  } catch (error) {
    console.error('Login error:', error);
    return NextResponse.json(
      { success: false, error: 'Internal server error' },
      { status: 500 }
    );
  }
}

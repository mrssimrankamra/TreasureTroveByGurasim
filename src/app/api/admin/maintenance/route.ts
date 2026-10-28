import { z } from 'zod';
import { NextResponse } from 'next/server';
import { getIronSession } from 'iron-session';
import { cookies } from 'next/headers';
import { adminSessionOptions, SessionData } from '@/lib/auth';
import { getMaintenance, saveMaintenance } from '@/lib/maintenance';

const schema = z.object({
  enabled: z.boolean(),
  title: z.string().max(120),
  message: z.string().max(800),
  backAt: z.string().max(80),
});

async function requireAdmin() {
  const session = await getIronSession<SessionData>(await cookies(), adminSessionOptions);
  return session.isLoggedIn && session.role === 'ADMIN';
}

export async function GET() {
  if (!(await requireAdmin())) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  return NextResponse.json(await getMaintenance({ fresh: true }));
}

export async function PUT(request: Request) {
  if (!(await requireAdmin())) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: 'Invalid settings' }, { status: 400 });
  return NextResponse.json(await saveMaintenance(parsed.data));
}

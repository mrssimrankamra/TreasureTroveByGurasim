import { getIronSession } from 'iron-session';
import { cookies } from 'next/headers';
import { adminSessionOptions, SessionData } from '@/lib/auth';

/** True when the request comes from a signed-in admin. */
export async function isAdminRequest(): Promise<boolean> {
  const session = await getIronSession<SessionData>(await cookies(), adminSessionOptions);
  return !!session.isLoggedIn && session.role === 'ADMIN';
}

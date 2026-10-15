import { getIronSession } from 'iron-session';
import { cookies } from 'next/headers';
import prisma from '@/lib/db';
import { sessionOptions, SessionData } from '@/lib/auth';

export interface SignedInCustomer {
  id: string;
  name: string;
  email: string;
  phone: string | null;
}

/** The signed-in customer, or null. The account must still exist (an old session of a deleted account is refused). */
export async function getSignedInCustomer(): Promise<SignedInCustomer | null> {
  const session = await getIronSession<SessionData>(await cookies(), sessionOptions);
  if (!session.isLoggedIn || !session.userId) return null;
  const user = await prisma.user.findUnique({
    where: { id: session.userId },
    select: { id: true, name: true, email: true, phone: true, role: true },
  });
  if (!user || user.role !== 'CUSTOMER') return null;
  return { id: user.id, name: user.name, email: user.email, phone: user.phone };
}

import { z } from 'zod';
import { NextRequest, NextResponse } from 'next/server';
import { getIronSession } from 'iron-session';
import { cookies } from 'next/headers';
import { revalidatePath } from 'next/cache';
import { adminSessionOptions, SessionData } from '@/lib/auth';
import { getShippingRates, saveShippingRates, MAX_SHIPPING_FEE } from '@/lib/shipping-rates';
import { INDIAN_STATES_AND_UTS } from '@/data/states';

async function isAdmin() {
  const session = await getIronSession<SessionData>(await cookies(), adminSessionOptions);
  return session.isLoggedIn && session.role === 'ADMIN';
}

const fee = z.number({ message: 'Enter a shipping charge for every state' }).int('Shipping charges must be whole rupees').min(0, 'A shipping charge cannot be negative').max(MAX_SHIPPING_FEE, `A shipping charge can be at most ₹${MAX_SHIPPING_FEE}`);

const schema = z.object({
  byState: z.record(z.string(), fee),
  other: fee,
  sirsa: fee.optional(),
});

export async function GET() {
  if (!(await isAdmin())) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  return NextResponse.json({ rates: await getShippingRates(), states: INDIAN_STATES_AND_UTS });
}

export async function PUT(request: NextRequest) {
  try {
    if (!(await isAdmin())) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const parsed = schema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message || 'Invalid shipping charges' }, { status: 400 });
    }

    // Every state must have a charge, and unknown names are ignored
    const byState: Record<string, number> = {};
    for (const state of INDIAN_STATES_AND_UTS) {
      const value = parsed.data.byState[state];
      if (value === undefined) {
        return NextResponse.json({ error: `Enter a shipping charge for ${state}` }, { status: 400 });
      }
      byState[state] = value;
    }

    await saveShippingRates({ byState, other: parsed.data.other, sirsa: parsed.data.sirsa ?? (await getShippingRates()).sirsa });

    revalidatePath('/faq');
    revalidatePath('/cart');
    revalidatePath('/checkout');
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Failed to save shipping rates:', error);
    return NextResponse.json({ error: 'Failed to save shipping charges' }, { status: 500 });
  }
}

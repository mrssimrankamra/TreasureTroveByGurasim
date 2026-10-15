import { NextResponse } from 'next/server';
import { getSignedInCustomer } from '@/lib/customer-session';
import { getVaultOverview } from '@/lib/vault';

export const dynamic = 'force-dynamic';

/** What the signed-in customer has in their vault, and their delivery requests. */
export async function GET() {
  try {
    const customer = await getSignedInCustomer();
    if (!customer) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const { items, deliveries } = await getVaultOverview(customer.id);
    return NextResponse.json({ items, deliveries });
  } catch (error) {
    console.error('Failed to load the vault:', error);
    return NextResponse.json({ error: 'Failed to load your vault' }, { status: 500 });
  }
}

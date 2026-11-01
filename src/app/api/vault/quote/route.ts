import { z } from 'zod';
import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/db';
import { getSignedInCustomer } from '@/lib/customer-session';
import { deliveryFee, hasNoFreeShippingItem, itemsValue } from '@/lib/vault';
import { VAULT_STATUS } from '@/lib/vault-items';
import { MIN_ORDER_VALUE, deliveryMinMessage } from '@/data/policies';

const schema = z.object({
  itemIds: z.array(z.string()).min(1).max(200),
  state: z.string().max(100).default(''),
  city: z.string().max(100).default(''),
});

/** The delivery charge for delivering some items to a state and city (so the page shows the exact amount before paying). */
export async function POST(request: NextRequest) {
  try {
    const customer = await getSignedInCustomer();
    if (!customer) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const parsed = schema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return NextResponse.json({ error: 'Invalid request' }, { status: 400 });
    const { itemIds, state, city } = parsed.data;

    const items = await prisma.vaultItem.findMany({
      where: { id: { in: Array.from(new Set(itemIds)) }, userId: customer.id, status: VAULT_STATUS.IN_VAULT },
    });
    if (items.length === 0) return NextResponse.json({ error: 'These items are not in your vault.' }, { status: 404 });

    const fee = await deliveryFee(items, state, city);
    const value = itemsValue(items);
    return NextResponse.json({ fee, value, noFreeShipping: hasNoFreeShippingItem(items), count: items.length, minimum: MIN_ORDER_VALUE, belowMinimum: value < MIN_ORDER_VALUE, message: value < MIN_ORDER_VALUE ? deliveryMinMessage(value) : null });
  } catch (error) {
    console.error('Vault delivery quote failed:', error);
    return NextResponse.json({ error: 'Could not work out the delivery charge' }, { status: 500 });
  }
}

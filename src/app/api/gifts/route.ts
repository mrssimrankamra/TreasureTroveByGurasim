import { NextResponse } from 'next/server';
import { listStoreGiftOffers } from '@/lib/gifts';

export const dynamic = 'force-dynamic';

// Free-gift offers that can be given right now, so the cart and checkout can show the gift
// and how much more the customer needs to spend to unlock it.
export async function GET() {
  try {
    return NextResponse.json({ offers: await listStoreGiftOffers() });
  } catch (error) {
    console.error('Failed to load gift offers:', error);
    return NextResponse.json({ offers: [] });
  }
}

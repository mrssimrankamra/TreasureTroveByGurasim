import { NextResponse } from 'next/server';
import { getShippingRates } from '@/lib/shipping-rates';

export const dynamic = 'force-dynamic';

/** The shipping charge of each state, for the cart and checkout pages. */
export async function GET() {
  const rates = await getShippingRates();
  return NextResponse.json({ rates }, { headers: { 'Cache-Control': 'no-store' } });
}

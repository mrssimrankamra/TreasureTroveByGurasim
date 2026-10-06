import { NextRequest, NextResponse } from 'next/server';
import { releaseExpiredHolds } from '@/lib/stock-reservation';
import { retryPendingRefunds } from '@/lib/payment-confirmation';

export const dynamic = 'force-dynamic';

// Scheduled by Vercel Cron (vercel.json). Vercel sends "Authorization: Bearer <CRON_SECRET>".
// Backup for the sweeps that already run on order creation and storefront reads.
export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get('authorization') !== `Bearer ${secret}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const released = await releaseExpiredHolds(500);
    const refunded = await retryPendingRefunds();
    return NextResponse.json({ released, refunded });
  } catch (error) {
    console.error('Cron release-holds failed:', error);
    return NextResponse.json({ error: 'Failed' }, { status: 500 });
  }
}

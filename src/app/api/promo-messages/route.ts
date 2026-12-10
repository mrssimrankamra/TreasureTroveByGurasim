import { NextResponse } from 'next/server';
import { buildBannerMessages } from '@/lib/banner-messages';
import { getPromoSettings, activeFirstOrderPercent } from '@/lib/promo-settings';
import { DEFAULT_FREE_SHIPPING_THRESHOLD } from '@/data/policies';
import { PUBLIC_DATA_CACHE } from '@/lib/http-cache';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const settings = await getPromoSettings();
    const messages = await buildBannerMessages();

    return NextResponse.json({
      // text for the rotating announcement bar (empty = the bar shows just the shop name)
      messages,
      // what the cart and checkout need: 0 when the first-order offer is switched off
      firstOrderDiscount: activeFirstOrderPercent(settings),
      freeShippingThreshold: settings.freeShippingThreshold,
      freeShippingEnabled: settings.freeShippingEnabled,
    }, { headers: PUBLIC_DATA_CACHE });
  } catch (error) {
    console.error('Failed to fetch promo messages:', error);
    return NextResponse.json({
      messages: [],
      firstOrderDiscount: 10,
      freeShippingThreshold: DEFAULT_FREE_SHIPPING_THRESHOLD,
      freeShippingEnabled: true,
    });
  }
}

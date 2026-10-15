import type { Prisma } from '@prisma/client';
import prisma from '@/lib/db';
import { DEFAULT_SHIPPING_RATES, SHIPPING_FEE_SIRSA, type ShippingRates } from '@/data/policies';
import { INDIAN_STATES_AND_UTS } from '@/data/states';

type Db = Prisma.TransactionClient | typeof prisma;

const KEY = 'shipping_rates';
export const MAX_SHIPPING_FEE = 5000;

const validFee = (n: unknown): n is number => typeof n === 'number' && Number.isInteger(n) && n >= 0 && n <= MAX_SHIPPING_FEE;

/**
 * The shipping charge of every state, as set by the admin (Admin → Shipping charges).
 * Until the admin saves anything, the original fees apply (₹60 Haryana, ₹70 Punjab, ₹80 elsewhere).
 */
export async function getShippingRates(db: Db = prisma): Promise<ShippingRates> {
  try {
    const row = await db.siteSettings.findUnique({ where: { key: KEY } });
    if (!row) return DEFAULT_SHIPPING_RATES;
    const parsed = JSON.parse(row.value);
    const byState: Record<string, number> = {};
    for (const state of INDIAN_STATES_AND_UTS) {
      if (validFee(parsed?.byState?.[state])) byState[state] = parsed.byState[state];
    }
    return {
      byState,
      other: validFee(parsed?.other) ? parsed.other : DEFAULT_SHIPPING_RATES.other,
      sirsa: validFee(parsed?.sirsa) ? parsed.sirsa : SHIPPING_FEE_SIRSA,
    };
  } catch (error) {
    console.error('Failed to read shipping rates, using the defaults:', error);
    return DEFAULT_SHIPPING_RATES;
  }
}

export async function saveShippingRates(rates: ShippingRates, db: Db = prisma): Promise<void> {
  const value = JSON.stringify(rates);
  await db.siteSettings.upsert({ where: { key: KEY }, update: { value }, create: { key: KEY, value } });
}

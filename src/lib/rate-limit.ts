import { NextRequest } from 'next/server';
import { LRUCache } from 'lru-cache';

const tokenCache = new LRUCache<string, number>({
  max: 500,
  ttl: 60000, // 1 minute
});

export async function checkRateLimit(
  request: NextRequest,
  limit: number = 10,
  identifier: string = 'global'
) {
  // Fallback to x-forwarded-for (safe behind Vercel).
  const ip = request.headers.get('x-forwarded-for')?.split(',')[0].trim() ?? '127.0.0.1';
  const token = `${ip}:${identifier}`;

  const currentUsage = (tokenCache.get(token) || 0) + 1;
  tokenCache.set(token, currentUsage);

  if (currentUsage > limit) {
    throw new Error('RATE_LIMIT_EXCEEDED');
  }
}

import prisma from '@/lib/db';

/**
 * Distributed rate limiter for sensitive operations like Admin Auth.
 * Uses the database so rate limits persist across Vercel instances.
 */
export async function checkDistributedRateLimit(
  identifier: string,
  limit: number = 5,
  windowMinutes: number = 15
): Promise<{ success: boolean; current: number }> {
  const now = new Date();
  
  // Cleanup expired records (fire and forget)
  prisma.rateLimit.deleteMany({ where: { expireAt: { lt: now } } }).catch(() => {});

  const record = await prisma.rateLimit.upsert({
    where: { key: identifier },
    update: {
      points: { increment: 1 },
    },
    create: {
      key: identifier,
      points: 1,
      expireAt: new Date(now.getTime() + windowMinutes * 60000),
    },
  });

  if (record.expireAt < now) {
    // Reset if expired but didn't get cleaned up
    const reset = await prisma.rateLimit.update({
      where: { key: identifier },
      data: {
        points: 1,
        expireAt: new Date(now.getTime() + windowMinutes * 60000),
      }
    });
    return { success: true, current: 1 };
  }

  return { 
    success: record.points <= limit, 
    current: record.points 
  };
}

/**
 * Reset rate limit (e.g., after successful login)
 */
export async function resetDistributedRateLimit(identifier: string) {
  try {
    await prisma.rateLimit.delete({ where: { key: identifier } });
  } catch (e) {
    // ignore if it doesn't exist
  }
}

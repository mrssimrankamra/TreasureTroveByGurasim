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

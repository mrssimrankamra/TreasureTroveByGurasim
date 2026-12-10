/**
 * Cache headers for public data that is the same for every visitor (products, categories, announcement bar).
 * The visitor's browser keeps it for a minute and Vercel's network keeps it for a minute (then serves the old copy while
 * fetching a new one, for up to 5 more minutes), so most requests are answered without running the server at all.
 * A change made in admin therefore shows within about a minute.
 */
export const PUBLIC_DATA_CACHE = {
  'Cache-Control': 'public, max-age=60, s-maxage=60, stale-while-revalidate=300',
} as const;

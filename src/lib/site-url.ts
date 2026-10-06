/**
 * Public address of the store, without a trailing slash.
 * Used for absolute links (emails, social-share metadata).
 *
 * A localhost value (e.g. copied from a local .env) is ignored in production,
 * falling back to the Vercel production domain.
 */
export function getSiteUrl(): string {
  const candidates = [
    process.env.NEXT_PUBLIC_APP_URL,
    process.env.NEXT_PUBLIC_SITE_URL,
    process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : undefined,
  ];

  for (const candidate of candidates) {
    if (!candidate) continue;
    if (process.env.NODE_ENV === "production" && /localhost|127\.0\.0\.1/.test(candidate)) continue;
    return candidate.replace(/\/$/, "");
  }

  return "https://treasuretrovebygurasim.vercel.app";
}

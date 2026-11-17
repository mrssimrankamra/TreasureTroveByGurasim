/** Which page buttons to show: the first, the last, the current one and its neighbours, with "…" where pages are skipped. */
export function pageList(current: number, total: number): (number | "…")[] {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
  const pages = new Set<number>([1, total, current - 1, current, current + 1]);
  // near the ends, show a few more so the row doesn't jump around
  if (current <= 3) [2, 3, 4].forEach((n) => pages.add(n));
  if (current >= total - 2) [total - 1, total - 2, total - 3].forEach((n) => pages.add(n));
  const sorted = [...pages].filter((n) => n >= 1 && n <= total).sort((a, b) => a - b);
  const out: (number | "…")[] = [];
  sorted.forEach((n, i) => {
    if (i > 0 && n - sorted[i - 1] > 1) out.push(n - sorted[i - 1] === 2 ? sorted[i - 1] + 1 : "…");
    out.push(n);
  });
  return out;
}

/** Reads ?page= and ?pageSize= from a request. Returns null when no page was asked for (the caller then returns everything, as before). */
export function readPaging(searchParams: URLSearchParams, defaultSize = 20, maxSize = 100): { page: number; pageSize: number } | null {
  if (!searchParams.has("page")) return null;
  const page = Math.max(1, parseInt(searchParams.get("page") || "1", 10) || 1);
  const pageSize = Math.min(maxSize, Math.max(1, parseInt(searchParams.get("pageSize") || String(defaultSize), 10) || defaultSize));
  return { page, pageSize };
}

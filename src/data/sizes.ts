// Bracelet / bangle sizes. Sizes only apply to the bracelet categories listed in SIZE_CONFIG:
// the admin product form, the bulk "Set sizes" action and the shop all follow this one file.

/** Every size the store uses, in display order (also used to sort and group sizes). */
export const PRODUCT_SIZES = ["1.8", "2.0", "2.2", "2.4", "2.6", "2.8", "2.10"];

export interface SizeConfig {
  /** Sizes the category normally comes in */
  regular: string[];
  /** Occasional sizes the client can still tick on a product (shown separately in the admin) */
  exceptions: string[];
}

/** Category slug → sizes offered for products in that category. Categories not listed have no sizes. */
export const SIZE_CONFIG: Record<string, SizeConfig> = {
  // Thin wrists: 1.8 to 2.2 — 2.4 and 2.6 can be added for the odd piece that fits a bit bigger
  "thin-wrist-bracelets": { regular: ["1.8", "2.0", "2.2"], exceptions: ["2.4", "2.6"] },
  // Standard: 2.4 to 2.6 — 2.8 is an exception for the odd bigger piece
  "standard-size-bracelets": { regular: ["2.4", "2.6"], exceptions: ["2.8"] },
};

/** The size options for a category, or null when sizes don't apply to it. */
export function sizeConfigFor(categorySlug?: string | null): SizeConfig | null {
  return (categorySlug && SIZE_CONFIG[categorySlug]) || null;
}

/** The sizes pre-ticked for a new product in this category (its regular sizes); none if sizes don't apply. */
export function defaultSizesFor(categorySlug?: string | null): string[] {
  return sizeConfigFor(categorySlug)?.regular ?? [];
}

export function categoryUsesSizes(categorySlug?: string | null): boolean {
  return sizeConfigFor(categorySlug) !== null;
}

const rank = (size: string) => {
  const i = PRODUCT_SIZES.indexOf(size);
  return i === -1 ? PRODUCT_SIZES.length : i;
};

/** Sizes in the order they appear in PRODUCT_SIZES (unknown sizes last). */
export function sortSizes(sizes: string[] = []): string[] {
  return [...sizes].sort((a, b) => rank(a) - rank(b) || a.localeCompare(b));
}

/** Compact label for cards, e.g. "2.4 – 2.8" for a run of sizes, or "2.4 · 2.8" for gaps. */
export function formatSizes(sizes: string[] = []): string {
  const sorted = sortSizes(sizes);
  if (sorted.length === 0) return "";
  if (sorted.length === 1) return sorted[0];
  const idx = sorted.map(rank);
  const contiguous = idx.every((v, i) => i === 0 || v === idx[i - 1] + 1);
  return contiguous && sorted.length > 2 ? `${sorted[0]} – ${sorted[sorted.length - 1]}` : sorted.join(" · ");
}

// Whether a piece can still be bought. Pure functions, used by the server pages and the shop screens alike.

interface StockLike {
  stock?: number | null;
  hasVariants?: boolean | null;
  variants?: { stock?: number | null }[] | null;
}

/** Sold out: no stock left, or (for pieces with options such as sizes) every option has none left. */
export function isSoldOut(p: StockLike): boolean {
  const variants = p.variants ?? [];
  if (p.hasVariants && variants.length > 0) return variants.every((v) => (v.stock ?? 0) <= 0);
  return (p.stock ?? 0) <= 0;
}

/** The same list with sold-out pieces moved to the end. Everything else keeps its order. */
export function inStockFirst<T extends StockLike>(list: T[]): T[] {
  return [...list.filter((p) => !isSoldOut(p)), ...list.filter((p) => isSoldOut(p))];
}

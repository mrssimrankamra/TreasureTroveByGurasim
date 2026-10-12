// One list of everything in an order for display (order page, invoices, emails):
// the purchased items, plus free gifts. Gifts that are catalogue products are stored as order items
// (flagged isGift); custom gifts are stored in the order's `gifts` list.

export interface OrderLine {
  key: string;
  /** catalogue product this line is for (not set for custom gifts) */
  productId?: string | null;
  /** the product's page on the store, when known */
  productSlug?: string | null;
  name: string;
  variantName?: string | null;
  image?: string | null;
  quantity: number;
  /** price paid per unit (0 for a free gift) */
  price: number;
  /** original (MRP) price per unit, when known */
  mrp?: number | null;
  isGift: boolean;
}

export function getOrderLines(order: { items?: any[] | null; gifts?: unknown }): OrderLine[] {
  const lines: OrderLine[] = (order.items ?? []).map((item: any) => ({
    key: item.id,
    productId: item.productId ?? null,
    productSlug: item.product?.slug ?? null,
    name: item.name,
    variantName: item.variantName,
    image: item.image,
    quantity: item.quantity,
    price: item.isGift ? 0 : item.price,
    mrp: item.mrp ?? null,
    isGift: !!item.isGift,
  }));

  if (Array.isArray(order.gifts)) {
    (order.gifts as any[]).forEach((g, i) => {
      if (!g || typeof g.name !== 'string') return;
      lines.push({ key: `gift-${i}`, name: g.name, image: g.image ?? null, quantity: Number(g.quantity) || 1, price: 0, mrp: null, isGift: true });
    });
  }
  // Purchased items first, free gifts last
  return [...lines.filter((l) => !l.isGift), ...lines.filter((l) => l.isGift)];
}

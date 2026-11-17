import { isSoldOut } from '@/lib/stock';

/** The few fields the admin product pickers need (name, photo, price, whether it can still be bought). */
export function toPickerProduct(p: any) {
  return {
    id: p.id as string,
    name: p.name as string,
    category: (p.category?.name ?? '') as string,
    price: p.price as number,
    image: ((p.images ?? [])[0] ?? null) as string | null,
    soldOut: isSoldOut(p),
  };
}

export type PickerProduct = ReturnType<typeof toPickerProduct>;

export const pickerInclude = { category: { select: { name: true } }, variants: { select: { stock: true } } } as const;

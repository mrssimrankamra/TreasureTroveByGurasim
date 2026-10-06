import type { Product } from "@/data/products";

/**
 * Convert a Prisma product row (with `category` and `variants` included)
 * into the plain shape the storefront components expect.
 */
export function toStoreProduct(p: any): Product & { variants: any[]; hasVariants: boolean; variantLabel?: string } {
  return {
    id: p.id,
    name: p.name,
    slug: p.slug,
    category: p.category?.name ?? "",
    categoryId: p.categoryId,
    subcategoryId: p.subcategoryId,
    price: p.price,
    originalPrice: p.originalPrice ?? undefined,
    discount: p.discount ?? undefined,
    description: p.description,
    shortDescription: p.shortDescription ?? "",
    images: p.images ?? [],
    rating: p.rating,
    reviewCount: p.reviewCount,
    badge: p.badge ?? undefined,
    isNew: p.isNew,
    isBestSeller: p.isBestSeller,
    isFeatured: p.isFeatured,
    stock: p.stock,
    hasVariants: p.hasVariants,
    variantLabel: p.variantLabel ?? undefined,
    // Only plain fields — keeps the data serializable for client components
    variants: (p.variants ?? []).map((v: any) => ({ id: v.id, name: v.name, stock: v.stock })),
    features: p.features ?? [],
    material: p.material ?? "",
    careInstructions: p.careInstructions ?? "",
  };
}

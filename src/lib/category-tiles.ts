import prisma from "@/lib/db";

/**
 * Categories whose subcategories are shown as separate tiles instead of the category itself.
 * Matched by category slug.
 */
const SHOW_SUBCATEGORIES_FOR = ["bangle-bracelet"];

export interface CategoryTile {
  key: string;
  name: string;
  /** Parent category name, set when the tile is a subcategory */
  parentName?: string;
  description?: string | null;
  href: string;
  image: string | null;
}

interface CategoryWithSubs {
  id: string;
  name: string;
  slug: string;
  image: string | null;
  description?: string | null;
  subcategories: { id: string; name: string; slug: string }[];
}

/**
 * Turn categories into display tiles. For the categories listed above, each subcategory
 * becomes its own tile, using a photo of one of its products (subcategories have no image).
 */
export async function buildCategoryTiles(categories: CategoryWithSubs[]): Promise<CategoryTile[]> {
  const tiles: CategoryTile[] = [];

  for (const cat of categories) {
    if (SHOW_SUBCATEGORIES_FOR.includes(cat.slug) && cat.subcategories.length > 0) {
      for (const sub of cat.subcategories) {
        const sample = await prisma.product.findFirst({
          where: { subcategoryId: sub.id, isActive: true, deletedAt: null, images: { isEmpty: false } },
          orderBy: [{ isFeatured: "desc" }, { createdAt: "desc" }],
          select: { images: true },
        });
        tiles.push({
          key: `sub-${sub.id}`,
          name: sub.name,
          parentName: cat.name,
          href: `/shop?category=${encodeURIComponent(cat.slug)}&sub=${encodeURIComponent(sub.slug)}`,
          image: sample?.images[0] ?? cat.image,
        });
      }
      continue;
    }

    tiles.push({
      key: cat.id,
      name: cat.name,
      description: cat.description,
      href: `/shop?category=${encodeURIComponent(cat.slug)}`,
      image: cat.image,
    });
  }

  return tiles;
}

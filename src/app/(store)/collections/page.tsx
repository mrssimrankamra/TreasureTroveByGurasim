import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import prisma from "@/lib/db";
import { buildCategoryTiles } from "@/lib/category-tiles";
import { resizeCloudinary } from "@/lib/cloudinary-url";

// Built once and reused for 5 minutes (saving a category in admin refreshes it sooner)
export const revalidate = 300;

export const metadata: Metadata = {
  title: "Collections",
  description:
    "Explore jewelry collections from Treasure Trove by Gurasim: anti-tarnish, water-resistant pieces for everyday elegance.",
  alternates: { canonical: "/collections" },
};

export default async function CollectionsPage() {
  const categories = await prisma.category.findMany({
    orderBy: { name: 'asc' },
    include: { subcategories: { orderBy: { name: 'asc' } } },
  });
  // Bangle Bracelet is shown as its subcategories (see lib/category-tiles.ts)
  const tiles = await buildCategoryTiles(categories);

  return (
    <div className="pt-12 md:pt-16 pb-24 bg-base-light min-h-screen">
      <div className="container mx-auto px-6 md:px-12">
        <div className="text-center mb-16">
          <span className="eyebrow text-gold-highlight mb-4 block tracking-[0.4em]">DISCOVER</span>
          <h1 className="font-serif text-4xl md:text-6xl text-base-dark font-light mb-6">Our Collections</h1>
          <p className="font-sans text-base-dark/70 max-w-xl mx-auto">
            Explore our thoughtfully curated categories, designed to bring radiant elegance to every part of your everyday story.
          </p>
        </div>

        {tiles.length > 0 ? (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-8 md:gap-12 max-w-6xl mx-auto">
            {tiles.map((tile) => (
              <Link prefetch={false} 
                key={tile.key} 
                href={tile.href} 
                className="group flex flex-col items-center gap-6"
              >
                <div className="w-40 h-40 md:w-56 md:h-56 rounded-full overflow-hidden relative shadow-sm group-hover:shadow-soft transition-all duration-500 border border-gold-mid p-2 bg-white">
                  <div className="w-full h-full rounded-full overflow-hidden relative">
                    <div 
                      className="absolute inset-0 bg-cover bg-center group-hover:scale-110 transition-transform duration-700"
                      style={{ 
                        backgroundImage: tile.image ? `url('${resizeCloudinary(tile.image, 640)}')` : undefined, 
                        background: !tile.image ? 'linear-gradient(135deg, #fdfbf7 0%, #f3ead3 100%)' : undefined 
                      }}
                    ></div>
                  </div>
                </div>
                <div className="text-center">
                  <h3 className="font-serif text-xl text-base-dark mb-1 group-hover:text-gold-highlight transition-colors">{tile.name}</h3>
                  {tile.parentName && (
                    <p className="font-sans text-xs uppercase tracking-[0.2em] text-base-dark/60 mb-1">{tile.parentName}</p>
                  )}
                  {tile.description && (
                    <p className="font-sans text-sm text-base-dark/60 line-clamp-2 max-w-[200px]">
                      {tile.description}
                    </p>
                  )}
                </div>
              </Link>
            ))}
          </div>
        ) : (
          <div className="text-center text-text-light-muted py-20">
            No collections found.
          </div>
        )}
      </div>
    </div>
  );
}

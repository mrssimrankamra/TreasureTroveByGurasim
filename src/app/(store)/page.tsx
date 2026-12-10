import Link from "next/link";
import Image from "next/image";
import prisma from "@/lib/db";
import { TestimonialsCarousel } from "@/components/home/TestimonialsCarousel";
import { ProductRail } from "@/components/ui/ProductRail";
import { resizeCloudinary } from "@/lib/cloudinary-url";
import { toStoreProduct } from "@/lib/product-mapper";
import { buildCategoryTiles, CategoryTile } from "@/lib/category-tiles";
import { inStockFirst } from "@/lib/stock";

// The homepage is built once and reused for a minute, instead of being rebuilt (with a dozen database reads) for every
// visitor. Saving homepage settings, products or the Most Loved picks in admin refreshes it straight away.
export const revalidate = 60;

export default async function Home() {
  let categories: any[] = [];
  let categoryTiles: CategoryTile[] = [];
  let bestSellers: any[] = [];
  let newArrivals: any[] = [];
  let settings: Record<string, string> = {};

  try {
    const settingsRows = await prisma.siteSettings.findMany();
    settingsRows.forEach((s: { key: string, value: string }) => { 
      settings[s.key] = s.value; 
    });

    let featuredCategoryIds: string[] = [];
    if (settings.featured_categories) {
      try { featuredCategoryIds = JSON.parse(settings.featured_categories); } catch { }
    }

    if (featuredCategoryIds.length > 0) {
      categories = await prisma.category.findMany({
        where: { id: { in: featuredCategoryIds } },
        include: { subcategories: { orderBy: { name: 'asc' } } },
        take: 8,
      });
      // Sort them to match the order they were selected in the admin panel
      categories.sort((a, b) => featuredCategoryIds.indexOf(a.id) - featuredCategoryIds.indexOf(b.id));
    } else {
      categories = await prisma.category.findMany({ include: { subcategories: { orderBy: { name: 'asc' } } }, take: 8 });
    }

    // Bangle Bracelet is shown as its subcategories (see lib/category-tiles.ts)
    categoryTiles = await buildCategoryTiles(categories);
    
    // Most Loved: the products picked in Admin → Homepage → Most Loved (any number, in that order).
    // Until something is picked there, the products tagged Best Seller are shown.
    let pickedIds: string[] = [];
    try { pickedIds = settings.home_bestsellers ? JSON.parse(settings.home_bestsellers) : []; } catch { }
    if (Array.isArray(pickedIds) && pickedIds.length > 0) {
      const picked = await prisma.product.findMany({
        where: { id: { in: pickedIds }, isActive: true, deletedAt: null },
        include: { category: true, variants: true },
      });
      picked.sort((x, y) => pickedIds.indexOf(x.id) - pickedIds.indexOf(y.id));
      bestSellers = picked;
    } else {
      bestSellers = await prisma.product.findMany({
        where: { isBestSeller: true, isActive: true, deletedAt: null },
        orderBy: { createdAt: 'desc' },
        take: 40,
        include: { category: true, variants: true },
      });
    }
    // Sold-out pieces are shown too, with a Sold Out tag, after the ones that can still be bought
    bestSellers = inStockFirst(bestSellers);

    newArrivals = await prisma.product.findMany({
      where: { isActive: true, deletedAt: null },
      orderBy: { createdAt: 'desc' },
      take: 16,
      include: { category: true, variants: true },
    });
    newArrivals = inStockFirst(newArrivals);
  } catch (error) {
    console.error("Database fetch failed", error);
  }

  // Parse hero banners from settings (stored as JSON array of URLs)
  let heroBannerImages: string[] = [];
  try { heroBannerImages = settings.hero_banners ? JSON.parse(settings.hero_banners) : []; } catch { }

  const bannerImages = heroBannerImages.length > 0 
    ? heroBannerImages
    : [
        "https://images.unsplash.com/photo-1599643478524-fb66f7ca066b?q=80&w=1200",
        "https://images.unsplash.com/photo-1611591437281-460bfbe1220a?q=80&w=1200",
        "https://images.unsplash.com/photo-1605100804763-247f6612d540?q=80&w=1200",
        "https://images.unsplash.com/photo-1535632066927-ab7c9ab60908?q=80&w=1200",
        "https://images.unsplash.com/photo-1515562141207-7a88fb7ce338?q=80&w=1200"
      ];
  
  const duplicatedBannerImages = [...bannerImages, ...bannerImages];

  // Hero overlay text from settings
  const heroEyebrow = settings.hero_eyebrow || "The Signature Collection";
  const heroHeading = settings.hero_heading || "Radiant Elegance";
  const heroSubtitle = settings.hero_subtitle || "Discover pieces crafted with uncompromising quality. Designed to be the golden thread in your everyday story.";
  const heroButtonText = settings.hero_button_text || "Explore Collection";
  const heroButtonLink = settings.hero_button_link || "/shop";

  // Testimonial images from settings
  let testimonialImages: string[] = [];
  try { testimonialImages = settings.testimonial_images ? JSON.parse(settings.testimonial_images) : []; } catch { }

  return (
    <>
      {/* 1. Hero banner: short on phones, so the products below are already in view when the site opens; full size on larger screens */}
      <section className="relative w-full h-[38vh] min-h-[300px] md:h-[90vh] md:min-h-[600px] bg-base-dark overflow-hidden">

        {/* Moving Background Marquee */}
        <div className="absolute inset-0 flex h-full min-w-max animate-marquee opacity-80 pointer-events-none">
          {duplicatedBannerImages.map((img, i) => (
            <div
              key={i}
              className="h-full w-[80vw] md:w-[40vw] bg-cover bg-center shrink-0 border-r border-base-dark/20"
              style={{ backgroundImage: `url('${resizeCloudinary(img, 1080)}')` }}
            ></div>
          ))}
        </div>

        {/* Stronger gradient overlay to make white text pop against the moving images */}
        <div className="absolute inset-0 bg-black/50 backdrop-blur-[2px]"></div>

        <div className="relative z-20 h-full flex flex-col items-center justify-center text-center px-4 sm:px-6 max-w-5xl mx-auto">
          {/* Brand name: the first thing visitors see */}
          <div className="animate-fade-up mb-3 md:mb-14" aria-label="Treasure Trove by Gurasim">
            <p className="font-serif font-medium uppercase text-white/90 tracking-[0.3em] leading-none whitespace-nowrap drop-shadow-md text-[clamp(0.8rem,3.6vw,1.6rem)] md:text-[2.25rem] pl-[0.3em]">
              Treasure Trove
            </p>
            <div className="mt-2 md:mt-4 flex items-center justify-center gap-3 md:gap-5">
              <span className="h-px w-8 md:w-24 bg-gold-mid/70" />
              <span className="font-serif italic text-xs md:text-xl text-white/80">by</span>
              <span className="h-px w-8 md:w-24 bg-gold-mid/70" />
            </div>
            {/* "Gurasim" is the highlighted part of the brand name */}
            <p
              className="-mt-1 md:mt-0 font-script leading-[1.2] md:leading-[1.25] whitespace-nowrap px-4 text-[clamp(2.8rem,12vw,6rem)] md:text-[clamp(3.6rem,18vw,9rem)]"
              style={{
                backgroundImage: "linear-gradient(180deg, #F3E5AB 0%, #D4AF37 55%, #B8892B 100%)",
                WebkitBackgroundClip: "text",
                backgroundClip: "text",
                color: "transparent",
                filter: "drop-shadow(0 2px 10px rgba(212, 175, 55, 0.35))",
              }}
            >
              Gurasim
            </p>
          </div>

          <span className="eyebrow text-gold-highlight mb-2 md:mb-4 block tracking-[0.35em] md:tracking-[0.4em] max-md:text-[10px]">{heroEyebrow}</span>
          <h1 className="font-serif text-2xl md:text-6xl lg:text-7xl text-white mb-3 md:mb-8 leading-[1.1] tracking-tight drop-shadow-sm">
            {heroHeading.split(' ').map((word, i, arr) =>
              i === arr.length - 1 ? <span key={i} className="italic text-gold-highlight font-light">{word}</span> : word + " "
            )}
          </h1>
          <p className="hidden sm:block font-sans text-sm md:text-base text-white/90 mb-5 md:mb-10 max-w-md leading-relaxed drop-shadow-sm">
            {heroSubtitle}
          </p>
          <Link prefetch={false} href={heroButtonLink} className="btn-pill-light border-white bg-transparent text-white hover:bg-white hover:text-base-dark backdrop-blur-sm !py-2.5 !px-7 md:!py-3 md:!px-10">
            {heroButtonText}
          </Link>
        </div>
      </section>

      {/* 2. Value Props / Trust Strip */}
      <section className="bg-base-light py-3 md:py-4 border-b border-gold-mid/30">
        <div className="container mx-auto px-6">
          <div className="flex flex-row justify-around md:justify-center items-start md:items-center gap-2 md:gap-24 text-center">
            <div className="flex flex-col items-center gap-1.5">
              <svg className="w-5 h-5 text-gold-mid" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.364 6.364l-.707-.707M6.343 6.343l-.707-.707m12.728 0l-.707.707M6.343 17.657l-.707.707M16 12a4 4 0 11-8 0 4 4 0 018 0z" /></svg>
              <span className="font-sans text-[10px] sm:text-xs md:text-sm font-medium tracking-wider md:tracking-widest uppercase text-base-dark">Tarnish Free</span>
            </div>
            <div className="hidden md:block w-px h-8 bg-gold-mid/30"></div>
            <div className="flex flex-col items-center gap-1.5">
              <svg className="w-5 h-5 text-gold-mid" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" /></svg>
              <span className="font-sans text-[10px] sm:text-xs md:text-sm font-medium tracking-wider md:tracking-widest uppercase text-base-dark">Hypoallergenic</span>
            </div>
            <div className="hidden md:block w-px h-8 bg-gold-mid/30"></div>
            <div className="flex flex-col items-center gap-1.5">
              <svg className="w-5 h-5 text-gold-mid" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M3 15a4 4 0 004 4h9a5 5 0 10-.1-9.999 5.002 5.002 0 10-9.78 2.096A4.001 4.001 0 003 15z" /></svg>
              <span className="font-sans text-[10px] sm:text-xs md:text-sm font-medium tracking-wider md:tracking-widest uppercase text-base-dark">Water Resistant</span>
            </div>
          </div>
        </div>
      </section>

      {/* 3. Most Loved: one sideways-scrolling row (dark section) */}
      {bestSellers.length > 0 && (
      <section className="py-8 md:py-14 bg-base-dark text-base-light">
        <div className="container mx-auto px-4 md:px-12">
          <div className="flex flex-col items-center text-center mb-5 md:mb-8">
            <svg className="w-4 h-4 text-gold-mid/60 mb-2" viewBox="0 0 24 24" fill="currentColor">
              <path d="M12 2L14.8 9.2L22 12L14.8 14.8L12 22L9.2 14.8L2 12L9.2 9.2L12 2Z"/>
            </svg>
            <h2 className="font-serif text-2xl md:text-4xl text-base-light tracking-wide font-light">Most Loved</h2>
          </div>
          <ProductRail
            products={bestSellers.map((p: any) => toStoreProduct(p))}
            theme="dark"
            viewAllHref="/shop?filter=best-seller"
            viewAllLabel="View all"
          />
        </div>
      </section>
      )}

      {/* 4. Shop by Category: a sideways row of circles on phones, a grid on larger screens */}
      <section className="py-8 md:py-14 bg-base-light relative">
        <div className="absolute inset-0 bg-[url('https://www.transparenttextures.com/patterns/cream-paper.png')] opacity-20 pointer-events-none"></div>
        <div className="container mx-auto px-4 md:px-12 text-center relative z-10">
          <div className="flex flex-col items-center mb-5 md:mb-8">
            <svg className="w-4 h-4 text-gold-mid/60 mb-2" viewBox="0 0 24 24" fill="currentColor">
              <path d="M12 2L14.8 9.2L22 12L14.8 14.8L12 22L9.2 14.8L2 12L9.2 9.2L12 2Z"/>
            </svg>
            <h2 className="font-serif text-2xl md:text-4xl text-base-dark tracking-wide font-light">Shop by Category</h2>
          </div>

          <div className="flex md:grid md:grid-cols-4 gap-5 md:gap-10 overflow-x-auto md:overflow-visible snap-x hide-scrollbar -mx-4 px-4 md:mx-auto md:px-0 max-w-5xl">
            {categoryTiles.length > 0 ? categoryTiles.map((tile) => (
              <Link prefetch={false} key={tile.key} href={tile.href} className="group flex flex-col items-center gap-3 md:gap-5 shrink-0 w-24 md:w-auto snap-start">
                <div className="w-24 h-24 md:w-44 md:h-44 rounded-full overflow-hidden relative shadow-sm group-hover:shadow-soft transition-all duration-500 border border-gold-mid p-1.5 md:p-2">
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
                <span className="flex flex-col items-center gap-1 text-center">
                  <span className="font-sans text-[11px] md:text-sm tracking-[0.12em] md:tracking-[0.2em] uppercase text-text-light-muted group-hover:text-base-dark transition-colors leading-tight">{tile.name}</span>
                  {tile.parentName && (
                    <span className="font-sans text-[9px] md:text-[10px] tracking-[0.15em] uppercase text-text-light-muted/70">{tile.parentName}</span>
                  )}
                </span>
              </Link>
            )) : (
              <div className="w-full md:col-span-4 text-center text-text-light-muted font-sans py-10">
                No categories found.
              </div>
            )}
          </div>

          <Link prefetch={false} href="/collections" className="mt-6 md:mt-8 inline-block px-10 py-3 text-xs md:text-sm uppercase tracking-[0.25em] border border-base-dark text-base-dark hover:bg-base-dark hover:text-base-light transition-colors">
            View all collections
          </Link>
        </div>
      </section>

      {/* 5. New Arrivals: one sideways-scrolling row */}
      {newArrivals.length > 0 && (
      <section className="py-8 md:py-14 bg-base-light text-base-dark">
        <div className="container mx-auto px-4 md:px-12">
          <div className="flex flex-col items-center text-center mb-5 md:mb-8">
            <svg className="w-4 h-4 text-gold-mid/60 mb-2" viewBox="0 0 24 24" fill="currentColor">
              <path d="M12 2L14.8 9.2L22 12L14.8 14.8L12 22L9.2 14.8L2 12L9.2 9.2L12 2Z"/>
            </svg>
            <h2 className="font-serif text-2xl md:text-4xl text-base-dark tracking-wide font-light">New Arrivals</h2>
          </div>
          <ProductRail
            products={newArrivals.map((p: any) => toStoreProduct(p))}
            viewAllHref="/shop?filter=new"
            viewAllLabel="View all"
          />
        </div>
      </section>
      )}

      {/* 7. Testimonials Carousel */}
      <TestimonialsCarousel images={testimonialImages} />

    </>
  );
}

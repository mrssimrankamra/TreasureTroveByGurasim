import Link from "next/link";
import Image from "next/image";
import prisma from "@/lib/db";
import { TestimonialsCarousel } from "@/components/home/TestimonialsCarousel";

export const dynamic = "force-dynamic";

export default async function Home() {
  let categories: any[] = [];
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
        take: 8,
      });
      // Sort them to match the order they were selected in the admin panel
      categories.sort((a, b) => featuredCategoryIds.indexOf(a.id) - featuredCategoryIds.indexOf(b.id));
    } else {
      categories = await prisma.category.findMany({ take: 8 });
    }
    
    bestSellers = await prisma.product.findMany({
      where: { isBestSeller: true, stock: { gt: 0 }, isActive: true, deletedAt: null },
      take: 4,
      include: { category: true, variants: true },
    });
    
    newArrivals = await prisma.product.findMany({
      where: { stock: { gt: 0 }, isActive: true, deletedAt: null },
      orderBy: { createdAt: 'desc' },
      take: 8,
      include: { category: true, variants: true },
    });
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
      {/* 1. Premium Hero Banner - Moving Marquee Background */}
      <section className="relative w-full h-[90vh] min-h-[600px] bg-base-dark overflow-hidden">
        
        {/* Moving Background Marquee */}
        <div className="absolute inset-0 flex h-full min-w-max animate-marquee opacity-80 pointer-events-none">
          {duplicatedBannerImages.map((img, i) => (
            <div 
              key={i} 
              className="h-full w-[80vw] md:w-[40vw] bg-cover bg-center shrink-0 border-r border-base-dark/20" 
              style={{ backgroundImage: `url('${img}')` }}
            ></div>
          ))}
        </div>
        
        {/* Stronger gradient overlay to make white text pop against the moving images */}
        <div className="absolute inset-0 bg-black/50 backdrop-blur-[2px]"></div>

        <div className="relative z-20 h-full flex flex-col items-center justify-center text-center px-6 max-w-4xl mx-auto">
          <span className="eyebrow text-gold-highlight mb-6 block tracking-[0.4em]">{heroEyebrow}</span>
          <h1 className="font-serif text-5xl md:text-7xl lg:text-8xl text-white mb-8 leading-[1.1] tracking-tight drop-shadow-sm">
            {heroHeading.split(' ').map((word, i, arr) => 
              i === arr.length - 1 ? <span key={i} className="italic text-gold-highlight font-light">{word}</span> : word + " "
            )}
          </h1>
          <p className="font-sans text-sm md:text-base text-white/90 mb-10 max-w-md leading-relaxed drop-shadow-sm">
            {heroSubtitle}
          </p>
          <Link href={heroButtonLink} className="btn-pill-light border-white bg-transparent text-white hover:bg-white hover:text-base-dark backdrop-blur-sm">
            {heroButtonText}
          </Link>
        </div>
      </section>

      {/* 2. Value Props / Trust Strip */}
      <section className="bg-base-light py-10 border-b border-gold-mid/30">
        <div className="container mx-auto px-6">
          <div className="flex flex-col md:flex-row justify-center items-center gap-8 md:gap-24 text-center">
            <div className="flex flex-col items-center gap-3">
              <svg className="w-6 h-6 text-gold-mid" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.364 6.364l-.707-.707M6.343 6.343l-.707-.707m12.728 0l-.707.707M6.343 17.657l-.707.707M16 12a4 4 0 11-8 0 4 4 0 018 0z" /></svg>
              <span className="font-sans text-sm font-medium tracking-widest uppercase text-base-dark">Tarnish Free</span>
            </div>
            <div className="w-16 h-px md:w-px md:h-10 bg-gold-mid/30"></div>
            <div className="flex flex-col items-center gap-3">
              <svg className="w-6 h-6 text-gold-mid" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" /></svg>
              <span className="font-sans text-sm font-medium tracking-widest uppercase text-base-dark">Hypoallergenic</span>
            </div>
            <div className="w-16 h-px md:w-px md:h-10 bg-gold-mid/30"></div>
            <div className="flex flex-col items-center gap-3">
              <svg className="w-6 h-6 text-gold-mid" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M3 15a4 4 0 004 4h9a5 5 0 10-.1-9.999 5.002 5.002 0 10-9.78 2.096A4.001 4.001 0 003 15z" /></svg>
              <span className="font-sans text-sm font-medium tracking-widest uppercase text-base-dark">Water Resistant</span>
            </div>
          </div>
        </div>
      </section>

      {/* 3. Shop by Category - Delicate Circles */}
      <section className="py-24 md:py-32 bg-base-light relative">
        <div className="absolute inset-0 bg-[url('https://www.transparenttextures.com/patterns/cream-paper.png')] opacity-20 pointer-events-none"></div>
        <div className="container mx-auto px-6 md:px-12 text-center relative z-10">
          
          <div className="flex justify-center mb-6">
            <svg className="w-5 h-5 text-gold-mid/60" viewBox="0 0 24 24" fill="currentColor">
              <path d="M12 2L14.8 9.2L22 12L14.8 14.8L12 22L9.2 14.8L2 12L9.2 9.2L12 2Z"/>
            </svg>
          </div>

          <div className="flex flex-col items-center mb-20">
            <h2 className="font-serif text-3xl md:text-5xl text-base-dark mb-6 tracking-wide font-light">Shop by Category</h2>
            <Link href="/collections" className="text-sm uppercase tracking-[0.25em] text-gold-mid hover:text-gold-highlight transition-colors border-b border-transparent hover:border-gold-highlight pb-1">
              View All Collections
            </Link>
          </div>
          
          <div className="grid grid-cols-2 md:grid-cols-4 gap-8 md:gap-12 max-w-5xl mx-auto">
            {categories.length > 0 ? categories.map((cat: { id: string, slug: string, image: string | null, name: string }) => (
              <Link key={cat.id} href={`/shop?category=${cat.slug}`} className="group flex flex-col items-center gap-6">
                <div className="w-32 h-32 md:w-48 md:h-48 rounded-full overflow-hidden relative shadow-sm group-hover:shadow-soft transition-all duration-500 border border-gold-mid p-2">
                  <div className="w-full h-full rounded-full overflow-hidden relative">
                    <div 
                      className="absolute inset-0 bg-cover bg-center group-hover:scale-110 transition-transform duration-700"
                      style={{ 
                        backgroundImage: cat.image ? `url('${cat.image}')` : undefined, 
                        background: !cat.image ? 'linear-gradient(135deg, #fdfbf7 0%, #f3ead3 100%)' : undefined 
                      }}
                    ></div>
                  </div>
                </div>
                <span className="font-sans text-sm tracking-[0.2em] uppercase text-text-light-muted group-hover:text-base-dark transition-colors">{cat.name}</span>
              </Link>
            )) : (
              <div className="col-span-2 md:col-span-4 text-center text-text-light-muted font-sans py-10">
                No categories found.
              </div>
            )}
          </div>
        </div>
      </section>

      {/* 4. Best Sellers Grid (High Contrast Dark Section) */}
      <section className="py-24 md:py-32 bg-base-dark text-base-light">
        <div className="container mx-auto px-6 md:px-12">
          
          <div className="flex justify-center mb-6">
            <svg className="w-5 h-5 text-gold-mid/60" viewBox="0 0 24 24" fill="currentColor">
              <path d="M12 2L14.8 9.2L22 12L14.8 14.8L12 22L9.2 14.8L2 12L9.2 9.2L12 2Z"/>
            </svg>
          </div>

          <div className="flex flex-col items-center text-center mb-20">
            <h2 className="font-serif text-3xl md:text-5xl text-base-light mb-6 tracking-wide font-light">Most Loved</h2>
            <Link href="/shop?filter=best-seller" className="text-sm uppercase tracking-[0.25em] text-gold-mid hover:text-gold-highlight transition-colors border-b border-transparent hover:border-gold-highlight pb-1">
              Shop All
            </Link>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-x-6 gap-y-12">
            {bestSellers.map((product: any) => (
              <Link href={`/product/${product.slug}`} key={product.id} className="group cursor-pointer flex flex-col">
                <div className="relative aspect-[3/4] bg-base-light mb-4 overflow-hidden shadow-soft rounded-sm border border-gold-mid/30">
                  <div 
                    className="absolute inset-0 bg-cover bg-center group-hover:scale-105 transition-transform duration-700"
                    style={{ backgroundImage: `url('${product.images?.[0] || '/placeholder.png'}')` }}
                  ></div>
                  <div className="absolute inset-x-0 bottom-0 p-4 opacity-0 translate-y-4 group-hover:opacity-100 group-hover:translate-y-0 transition-all duration-300 hidden md:block">
                    <button className="w-full bg-base-dark/95 backdrop-blur-md text-base-light text-sm uppercase tracking-widest py-3 hover:bg-gold-metallic hover:text-base-dark transition-all border border-gold-mid/30 shadow-md">Add to Cart</button>
                  </div>
                </div>
                <div className="flex flex-col items-center text-center px-2">
                  <h3 className="font-serif text-lg text-base-light mb-1 group-hover:text-gold-highlight transition-colors">{product.name}</h3>
                  <span className="font-sans text-sm text-gold-mid">₹{product.price.toLocaleString('en-IN')}</span>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* 5. New Arrivals Grid */}
      <section className="py-24 md:py-32 bg-base-light text-base-dark">
        <div className="container mx-auto px-6 md:px-12">
          
          <div className="flex justify-center mb-6">
            <svg className="w-5 h-5 text-gold-mid/60" viewBox="0 0 24 24" fill="currentColor">
              <path d="M12 2L14.8 9.2L22 12L14.8 14.8L12 22L9.2 14.8L2 12L9.2 9.2L12 2Z"/>
            </svg>
          </div>

          <div className="flex flex-col items-center text-center mb-20">
            <h2 className="font-serif text-3xl md:text-5xl text-base-dark mb-6 tracking-wide font-light">New Arrivals</h2>
            <Link href="/shop?filter=new" className="text-sm uppercase tracking-[0.25em] text-text-light-muted hover:text-base-dark transition-colors border-b border-transparent hover:border-base-dark pb-1">
              View All
            </Link>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-x-6 gap-y-12">
            {newArrivals.map((product: any) => (
              <Link href={`/product/${product.slug}`} key={product.id} className="group cursor-pointer flex flex-col">
                <div className="relative aspect-[3/4] bg-base-light mb-4 overflow-hidden shadow-soft rounded-sm border border-gold-mid/30">
                  <div 
                    className="absolute inset-0 bg-cover bg-center group-hover:scale-105 transition-transform duration-700"
                    style={{ backgroundImage: `url('${product.images?.[0] || '/placeholder.png'}')` }}
                  ></div>
                  <div className="absolute inset-x-0 bottom-0 p-4 opacity-0 translate-y-4 group-hover:opacity-100 group-hover:translate-y-0 transition-all duration-300 hidden md:block">
                    <button className="w-full bg-white/95 backdrop-blur-md text-base-dark text-sm uppercase tracking-widest py-3 hover:bg-gold-metallic transition-all border border-gold-mid/30 shadow-md">Add to Cart</button>
                  </div>
                </div>
                <div className="flex flex-col items-center text-center px-2">
                  <h3 className="font-serif text-lg text-base-dark mb-1 group-hover:text-gold-highlight transition-colors">{product.name}</h3>
                  <span className="font-sans text-sm text-text-light-muted">₹{product.price.toLocaleString('en-IN')}</span>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>




      {/* 7. Testimonials Carousel */}
      <TestimonialsCarousel images={testimonialImages} />

    </>
  );
}

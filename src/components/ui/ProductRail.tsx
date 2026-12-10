"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { Product } from "@/data/products";
import { ProductCard } from "@/components/ui/ProductCard";
import { cn } from "@/lib/utils";

interface ProductRailProps {
  products: Product[];
  /** "dark" is for the dark brown homepage section */
  theme?: "light" | "dark";
  viewAllHref?: string;
  viewAllLabel?: string;
}

/**
 * Products in one sideways-scrolling row: swipe on a phone, arrows on a computer.
 * The next card peeks in at the edge so it is obvious there is more, and a "3/14" counter shows where you are.
 */
export function ProductRail({ products, theme = "light", viewAllHref, viewAllLabel = "View all" }: ProductRailProps) {
  const scroller = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(1);
  const [canPrev, setCanPrev] = useState(false);
  const [canNext, setCanNext] = useState(products.length > 1);
  const dark = theme === "dark";

  const update = useCallback(() => {
    const el = scroller.current;
    if (!el) return;
    const first = el.firstElementChild as HTMLElement | null;
    const second = first?.nextElementSibling as HTMLElement | null;
    // distance from one card to the next (card width plus the gap)
    const step = first && second ? second.offsetLeft - first.offsetLeft : first?.offsetWidth || 1;
    const atEnd = el.scrollLeft + el.clientWidth >= el.scrollWidth - 4;
    // at the very end the last cards are all in view, so show the last number
    setIndex(atEnd && el.scrollLeft > 4 ? products.length : Math.min(products.length, Math.max(1, Math.round(el.scrollLeft / step) + 1)));
    setCanPrev(el.scrollLeft > 4);
    setCanNext(!atEnd);
  }, [products.length]);

  useEffect(() => {
    update();
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, [update]);

  const scrollByCards = (direction: 1 | -1) => {
    const el = scroller.current;
    if (!el) return;
    // move by about the number of cards that fit, leaving one in view for context
    const first = el.firstElementChild as HTMLElement | null;
    const card = first?.offsetWidth || 200;
    const perView = Math.max(1, Math.floor(el.clientWidth / card));
    el.scrollBy({ left: direction * card * Math.max(1, perView - 1) * 1.05, behavior: "smooth" });
  };

  const arrow = cn(
    "w-10 h-10 rounded-full border flex items-center justify-center transition-all disabled:opacity-30 disabled:pointer-events-none",
    dark
      ? "border-gold-mid/60 text-gold-mid hover:bg-gold-mid hover:text-base-dark"
      : "border-base-dark/30 text-base-dark hover:bg-base-dark hover:text-base-light"
  );

  return (
    <div>
      <div
        ref={scroller}
        onScroll={update}
        className="flex gap-3 md:gap-6 overflow-x-auto snap-x snap-mandatory scroll-smooth hide-scrollbar -mx-4 px-4 scroll-px-4 md:-mx-12 md:px-12 md:scroll-px-12 pb-2"
        aria-label="Products, scroll sideways for more"
      >
        {products.map((product, i) => (
          <div key={product.id} className="snap-start shrink-0 w-[44%] sm:w-[31%] md:w-[23.5%] lg:w-[19%]">
            <ProductCard product={product} theme={theme} priority={i < 2} />
          </div>
        ))}
      </div>

      <div className="mt-6 md:mt-8 flex flex-col items-center gap-5">
        {products.length > 1 && (
          <div className="flex items-center gap-4">
            <button type="button" className={arrow} onClick={() => scrollByCards(-1)} disabled={!canPrev} aria-label="Previous products">
              <ChevronLeft className="w-5 h-5" />
            </button>
            <span className={cn("text-sm tracking-widest tabular-nums min-w-[3.5rem] text-center", dark ? "text-base-light/80" : "text-base-dark/70")}>
              {index}/{products.length}
            </span>
            <button type="button" className={arrow} onClick={() => scrollByCards(1)} disabled={!canNext} aria-label="Next products">
              <ChevronRight className="w-5 h-5" />
            </button>
          </div>
        )}
        {viewAllHref && (
          <Link prefetch={false}
            href={viewAllHref}
            className={cn(
              "px-10 py-3 text-xs md:text-sm uppercase tracking-[0.25em] border transition-colors",
              dark
                ? "border-gold-mid text-gold-mid hover:bg-gold-mid hover:text-base-dark"
                : "border-base-dark text-base-dark hover:bg-base-dark hover:text-base-light"
            )}
          >
            {viewAllLabel}
          </Link>
        )}
      </div>
    </div>
  );
}

"use client";

import { useState } from "react";
import { isSoldOut } from "@/lib/stock";
import Link from "next/link";
import Image from "next/image";
import { Product } from "@/data/products";
import { Heart, Star } from "lucide-react";
import { useCart } from "@/context/CartContext";
import { useWishlist } from "@/context/WishlistContext";
import { cn } from "@/lib/utils";
import { formatSizes } from "@/data/sizes";

interface ProductCardProps {
  product: Product;
  priority?: boolean;
  /** "dark" is for cards shown on the dark brown homepage section */
  theme?: "light" | "dark";
}

const formatPrice = (value: number) => `₹${value.toLocaleString("en-IN")}`;

export function ProductCard({ product, priority = false, theme = "light" }: ProductCardProps) {
  const { addToCart } = useCart();
  const { toggleWishlist, isInWishlist } = useWishlist();

  // The second (hover) picture is only downloaded once someone points at the card, and used once it has arrived.
  // Phones never hover, so they never download it: that halves the pictures loaded for every card.
  const [hoverWanted, setHoverWanted] = useState(false);
  const [hoverLoaded, setHoverLoaded] = useState(false);

  const isWishlisted = isInWishlist(product.id);
  const dark = theme === "dark";

  const hasVariants = !!(product as any).hasVariants;
  const isOutOfStock = isSoldOut(product as any);

  const hasDiscount = !!product.originalPrice && product.originalPrice > product.price;
  const discountPercent = hasDiscount
    ? Math.round(((product.originalPrice! - product.price) / product.originalPrice!) * 100)
    : 0;

  const primaryImage = product.images?.[0];
  const hoverImage = product.images?.[1];

  return (
    <div className="group flex flex-col">
      {/* Image Container */}
      <div
        className={cn(
          "relative aspect-[4/5] mb-4 overflow-hidden rounded-sm",
          dark ? "bg-base-dark/40 border border-gold-mid/30" : "bg-brand-champagne"
        )}
        onMouseEnter={() => setHoverWanted(true)}
        onFocusCapture={() => setHoverWanted(true)}
      >
        {/* Badges */}
        <div className="absolute top-3 left-3 z-10 flex flex-col items-start gap-1.5">
          {isOutOfStock && (
            <span className="bg-brand-charcoal text-white text-[10px] px-2.5 py-1 font-semibold tracking-[0.2em] uppercase">
              Sold Out
            </span>
          )}
          {hasDiscount && !isOutOfStock && (
            <span className="bg-red-600 text-white text-[10px] px-2 py-1 font-semibold tracking-wide">
              {discountPercent}% OFF
            </span>
          )}
          {product.badge && !isOutOfStock && (
            <span className="bg-brand-charcoal text-white text-[10px] px-2 py-1 tracking-widest font-medium">
              {product.badge}
            </span>
          )}
        </div>

        <button
          type="button"
          aria-label={isWishlisted ? "Remove from wishlist" : "Add to wishlist"}
          onClick={(e) => {
            e.preventDefault();
            toggleWishlist(product);
          }}
          className={cn(
            "absolute top-3 right-3 z-10 p-2 rounded-full bg-white/80 backdrop-blur-sm transition-opacity hover:bg-white",
            isWishlisted ? "opacity-100" : "md:opacity-0 md:group-hover:opacity-100"
          )}
        >
          <Heart
            className={cn(
              "w-4 h-4 transition-colors",
              isWishlisted ? "fill-brand-charcoal text-brand-charcoal" : "text-brand-charcoal"
            )}
          />
        </button>

        <Link href={`/product/${product.slug}`} prefetch={false} className="block w-full h-full overflow-hidden">
          {primaryImage && (
            <Image
              src={primaryImage}
              alt={product.name}
              fill
              sizes="(max-width: 768px) 50vw, (max-width: 1024px) 33vw, 25vw"
              priority={priority}
              className={cn(
                "object-cover transition-all duration-700 ease-in-out",
                hoverImage && hoverLoaded ? "group-hover:opacity-0" : "group-hover:scale-105",
                isOutOfStock && "opacity-60 grayscale-[40%]"
              )}
            />
          )}
          {hoverImage && hoverWanted && (
            <Image
              src={hoverImage}
              alt={`${product.name} alternate view`}
              fill
              sizes="(max-width: 768px) 50vw, (max-width: 1024px) 33vw, 25vw"
              onLoad={() => setHoverLoaded(true)}
              className="object-cover opacity-0 transition-opacity duration-700 ease-in-out group-hover:opacity-100"
            />
          )}
        </Link>

        {/* Quick Add Button (desktop hover) */}
        {!isOutOfStock && (
          hasVariants ? (
            <Link
              href={`/product/${product.slug}`}
              prefetch={false}
              className="hidden md:block absolute bottom-0 left-0 w-full bg-brand-charcoal/90 backdrop-blur-sm text-white py-3 text-xs tracking-widest uppercase font-medium text-center translate-y-full group-hover:translate-y-0 transition-transform duration-300"
            >
              Select Options
            </Link>
          ) : (
            <button
              type="button"
              onClick={(e) => {
                e.preventDefault();
                addToCart(product);
              }}
              className="hidden md:block absolute bottom-0 left-0 w-full bg-brand-charcoal/90 backdrop-blur-sm text-white py-3 text-xs tracking-widest uppercase font-medium translate-y-full group-hover:translate-y-0 transition-transform duration-300"
            >
              Add to Cart
            </button>
          )
        )}
      </div>

      {/* Details */}
      <div className="flex flex-col gap-1.5">
        {product.category && (
          <span
            className={cn(
              "text-[11px] uppercase tracking-[0.2em]",
              dark ? "text-gold-mid" : "text-text-light-muted"
            )}
          >
            {product.category}
          </span>
        )}

        <Link href={`/product/${product.slug}`} prefetch={false}>
          <h3
            className={cn(
              "font-serif text-lg leading-snug line-clamp-2 transition-colors",
              dark
                ? "text-base-light group-hover:text-gold-highlight"
                : "text-brand-charcoal group-hover:text-brand-gold"
            )}
          >
            {product.name}
          </h3>
        </Link>

        {product.sizes && product.sizes.length > 0 && (
          <p className={cn("text-xs", dark ? "text-base-light/70" : "text-gray-500")}>
            Size {formatSizes(product.sizes)}
          </p>
        )}

        {product.reviewCount > 0 && (
          <div className="flex items-center gap-1.5">
            <Star className="w-3.5 h-3.5 fill-brand-gold text-brand-gold" />
            <span className={cn("text-xs", dark ? "text-base-light/80" : "text-gray-600")}>
              {product.rating.toFixed(1)} <span className="opacity-60">({product.reviewCount})</span>
            </span>
          </div>
        )}

        <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
          <span className={cn("text-base font-semibold", isOutOfStock ? "opacity-60" : "", dark ? "text-gold-mid" : "text-brand-charcoal")}>
            {formatPrice(product.price)}
          </span>
          {hasDiscount && (
            <>
              <span className={cn("text-sm line-through", dark ? "text-base-light/50" : "text-gray-400")}>
                {formatPrice(product.originalPrice!)}
              </span>
              <span className={cn("text-xs font-semibold", dark ? "text-red-300" : "text-red-600")}>
                {discountPercent}% off
              </span>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

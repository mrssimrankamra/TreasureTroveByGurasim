"use client";

import { useState, useEffect } from "react";
import Image from "next/image";
import { Product } from "@/data/products";
import { useCart } from "@/context/CartContext";
import { useWishlist } from "@/context/WishlistContext";
import { useAuth } from "@/context/AuthContext";
import { QuantitySelector } from "@/components/ui/QuantitySelector";
import { Accordion } from "@/components/ui/Accordion";
import { ProductGrid } from "@/components/ui/ProductGrid";
import { ProductCard } from "@/components/ui/ProductCard";
import { Breadcrumb } from "@/components/ui/Breadcrumb";
import { Heart, Star, CheckCircle2, ChevronLeft, ChevronRight, ShieldCheck, Truck, RotateCcw, Archive } from "lucide-react";
import { DEFAULT_FREE_SHIPPING_THRESHOLD } from "@/data/policies";
import { sortSizes } from "@/data/sizes";
import { ShareButton } from "@/components/product/ShareButton";

const CARE_INSTRUCTIONS = [
  "Keep away from water, perfume, lotion and other chemicals; put jewellery on last and take it off first.",
  "Remove before bathing, swimming, exercising or sleeping.",
  "Wipe gently with a soft, dry cloth after each wear to remove sweat and oils.",
  "Store in an airtight pouch or box, separate from other pieces, to prevent scratches and tangling.",
  "Avoid pulling, bending or twisting the piece, and handle delicate stones and pearls with care.",
];

export function ProductClient({
  product,
  relatedProducts = [],
  freeShippingThreshold = DEFAULT_FREE_SHIPPING_THRESHOLD,
}: {
  product: Product & { categorySlug?: string; subcategory?: { name: string; slug: string } };
  relatedProducts?: Product[];
  freeShippingThreshold?: number | null;
}) {
  const [selectedImage, setSelectedImage] = useState(0);
  const [quantity, setQuantity] = useState(1);
  const [selectedVariantId, setSelectedVariantId] = useState<string | null>(null);
  const { addToCart } = useCart();
  const { toggleWishlist, isInWishlist } = useWishlist();
  const { isAuthenticated, user } = useAuth();
  const [reviews, setReviews] = useState<any[]>([]);
  const [reviewRating, setReviewRating] = useState(0);
  const [reviewComment, setReviewComment] = useState("");
  const [reviewTitle, setReviewTitle] = useState("");
  const [reviewLoading, setReviewLoading] = useState(false);
  const [reviewError, setReviewError] = useState("");
  const [hoverRating, setHoverRating] = useState(0);

  useEffect(() => {
    fetch(`/api/products/${product.slug}/reviews`)
      .then(res => res.json())
      .then(data => setReviews(data.reviews || []))
      .catch(err => console.error('Failed to load reviews:', err));
  }, [product.slug]);

  const submitReview = async () => {
    if (reviewRating === 0) { setReviewError("Please select a rating"); return; }
    if (!reviewComment.trim()) { setReviewError("Please write a comment"); return; }
    setReviewLoading(true);
    setReviewError("");
    try {
      const res = await fetch(`/api/products/${product.slug}/reviews`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rating: reviewRating, title: reviewTitle, comment: reviewComment }),
      });
      const data = await res.json();
      if (data.success) {
        setReviews(prev => [data.review, ...prev]);
        setReviewRating(0);
        setReviewComment("");
        setReviewTitle("");
      } else {
        setReviewError(data.error || 'Failed to submit review');
      }
    } catch (err) {
      setReviewError('Failed to submit review');
    } finally {
      setReviewLoading(false);
    }
  };

  const deleteReview = async (reviewId: string) => {
    try {
      await fetch(`/api/products/${product.slug}/reviews/${reviewId}`, { method: 'DELETE' });
      setReviews(prev => prev.filter(r => r.id !== reviewId));
    } catch (err) {
      console.error('Failed to delete review');
    }
  };

  const userReview = reviews.find((r: any) => r.userId === (user as any)?.id);

  const isWishlisted = isInWishlist(product.id);
  
  // Variant & stock logic
  const variants = (product as any).variants || [];
  const hasVariants = (product as any).hasVariants && variants.length > 0;
  const variantLabel = (product as any).variantLabel || "Variant";
  
  const selectedVariant = hasVariants
    ? variants.find((v: any) => v.id === selectedVariantId)
    : null;

  const isOutOfStock = hasVariants
    ? variants.every((v: any) => v.stock === 0)
    : product.stock === 0;

  const isSelectedVariantOutOfStock = hasVariants && selectedVariant
    ? selectedVariant.stock === 0
    : false;

  const canAddToCart = hasVariants
    ? !!selectedVariant && selectedVariant.stock > 0
    : product.stock > 0;

  // Discount calculation
  const discountPercent = product.originalPrice && product.originalPrice > product.price
    ? Math.round(((product.originalPrice - product.price) / product.originalPrice) * 100)
    : null;

  const accordionItems = [
    {
      title: "Description",
      content: product.description,
    },
    {
      title: "Materials",
      content: product.material,
    },
    {
      title: "Care Instructions",
      content: (
        <ul className="list-disc pl-5 space-y-1.5">
          {CARE_INSTRUCTIONS.map((tip) => (
            <li key={tip}>{tip}</li>
          ))}
        </ul>
      ),
    },
  ];

  const images = product.images || [];
  const showArrows = images.length > 1;
  const goToImage = (delta: number) =>
    setSelectedImage((i) => (i + delta + images.length) % images.length);

  const savings = discountPercent && product.originalPrice ? product.originalPrice - product.price : 0;
  const lowStock = !hasVariants && product.stock > 0 && product.stock <= 5;
  const productFeatures: string[] = (product.features || []).filter(Boolean);
  // Shop page matches the category param by slug or name
  const categoryParam = product.categorySlug ?? product.category.toLowerCase();

  return (
    <div className="container mx-auto px-4 md:px-8 py-8 md:py-12">
     <div className="max-w-6xl mx-auto">
      <Breadcrumb
        items={[
          { label: "Home", href: "/" },
          { label: "Shop", href: "/shop" },
          { label: product.category, href: `/shop?category=${encodeURIComponent(categoryParam)}` },
          ...(product.subcategory
            ? [{
                label: product.subcategory.name,
                href: `/shop?category=${encodeURIComponent(categoryParam)}&sub=${encodeURIComponent(product.subcategory.slug)}`,
              }]
            : []),
          { label: product.name },
        ]}
      />

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8 md:gap-12 lg:gap-16 mb-20">
        {/* Left: Gallery */}
        <div className="flex flex-col gap-4 md:sticky md:top-28 self-start w-full max-w-[520px] mx-auto md:max-w-none">
          <div className="relative aspect-[4/5] md:max-h-[620px] w-full bg-brand-champagne overflow-hidden rounded-sm border border-gold-mid/20 group">
            {images[selectedImage] && (
              <Image
                src={images[selectedImage]}
                alt={product.name}
                fill
                priority
                sizes="(max-width: 768px) 100vw, 50vw"
                className="object-cover"
              />
            )}

            {discountPercent && !isOutOfStock && (
              <span className="absolute top-3 left-3 bg-red-600 text-white text-[11px] px-2.5 py-1 font-semibold tracking-wide">
                {discountPercent}% OFF
              </span>
            )}

            {showArrows && (
              <>
                <button
                  type="button"
                  aria-label="Previous image"
                  onClick={() => goToImage(-1)}
                  className="absolute left-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-white/85 hover:bg-white shadow flex items-center justify-center text-brand-charcoal md:opacity-0 md:group-hover:opacity-100 transition-opacity"
                >
                  <ChevronLeft className="w-5 h-5" />
                </button>
                <button
                  type="button"
                  aria-label="Next image"
                  onClick={() => goToImage(1)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-white/85 hover:bg-white shadow flex items-center justify-center text-brand-charcoal md:opacity-0 md:group-hover:opacity-100 transition-opacity"
                >
                  <ChevronRight className="w-5 h-5" />
                </button>
              </>
            )}

            {isOutOfStock && (
              <div className="absolute inset-0 bg-black/40 flex items-center justify-center">
                <span className="bg-white text-brand-charcoal text-sm font-bold px-6 py-2 tracking-widest uppercase">
                  Sold Out
                </span>
              </div>
            )}
          </div>

          {showArrows && (
            <div className="flex gap-3 overflow-x-auto hide-scrollbar">
              {images.map((img, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setSelectedImage(idx)}
                  aria-label={`Show image ${idx + 1}`}
                  className={`relative w-16 h-20 flex-shrink-0 bg-brand-champagne rounded-sm overflow-hidden transition-all ${
                    selectedImage === idx ? "ring-2 ring-brand-charcoal" : "opacity-60 hover:opacity-100"
                  }`}
                >
                  <Image src={img} alt={`${product.name} view ${idx + 1}`} fill sizes="64px" className="object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Right: Info */}
        <div className="flex flex-col">
          <div className="flex items-center gap-3 mb-3">
            <span className="text-[11px] uppercase tracking-[0.25em] text-text-light-muted">{product.category}</span>
            {product.badge && (
              <span className="bg-brand-charcoal text-white text-[10px] px-2 py-1 tracking-widest font-medium">
                {product.badge}
              </span>
            )}
          </div>

          <h1 className="font-serif text-3xl md:text-4xl font-medium leading-tight mb-3">{product.name}</h1>

          {product.reviewCount > 0 && (
          <a href="#reviews" className="flex items-center gap-3 mb-5 self-start">
            <div className="flex items-center">
              {[...Array(5)].map((_, i) => (
                <Star
                  key={i}
                  className={`w-4 h-4 ${
                    i < Math.round(product.rating) ? "fill-brand-gold text-brand-gold" : "text-gray-300"
                  }`}
                />
              ))}
            </div>
            <span className="text-sm text-gray-500 hover:underline">
              {`${product.rating.toFixed(1)} · ${product.reviewCount} ${product.reviewCount === 1 ? "review" : "reviews"}`}
            </span>
          </a>
          )}

          <div className="mb-6 pb-6 border-b border-brand-sand">
            <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <span className="font-serif text-3xl text-brand-charcoal">₹{product.price.toLocaleString("en-IN")}</span>
              {product.originalPrice && product.originalPrice > product.price && (
                <span className="text-lg text-gray-400 line-through">₹{product.originalPrice.toLocaleString("en-IN")}</span>
              )}
              {discountPercent && (
                <span className="text-xs font-semibold text-red-600 bg-red-50 px-2 py-1 rounded-sm">{discountPercent}% OFF</span>
              )}
            </div>
            <p className="text-xs text-gray-500 mt-2">
              Inclusive of all taxes
              {savings > 0 && <span className="text-green-700 font-medium"> · You save ₹{savings.toLocaleString("en-IN")}</span>}
            </p>
            {lowStock && (
              <p className="text-sm text-amber-700 font-medium mt-3">Hurry — only {product.stock} left in stock</p>
            )}
          </div>

          {/* Sizes this piece fits */}
          {product.sizes && product.sizes.length > 0 && (
            <div className="mb-8">
              <p className="block text-xs font-medium text-gray-700 uppercase tracking-widest mb-3">Fits sizes</p>
              <div className="flex flex-wrap gap-2">
                {sortSizes(product.sizes).map((size) => (
                  <span key={size} className="min-w-[52px] px-4 py-2 border border-gray-300 text-sm text-center text-gray-800">
                    {size}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Variant Selector */}
          {hasVariants && (
            <div className="mb-8">
              <label className="block text-xs font-medium text-gray-700 uppercase tracking-widest mb-3">
                {variantLabel}
              </label>
              <div className="flex flex-wrap gap-3">
                {variants.map((v: any) => {
                  const isSelected = selectedVariantId === v.id;
                  const isVarOutOfStock = v.stock === 0;
                  return (
                    <button
                      key={v.id}
                      onClick={() => !isVarOutOfStock && setSelectedVariantId(v.id)}
                      disabled={isVarOutOfStock}
                      className={`min-w-[56px] px-5 py-2.5 border text-sm font-medium transition-all duration-200 ${
                        isSelected
                          ? "border-[#2d2d2d] bg-[#2d2d2d] text-white shadow-md"
                          : isVarOutOfStock
                          ? "border-gray-200 text-gray-300 cursor-not-allowed line-through bg-gray-50"
                          : "border-gray-300 text-gray-800 hover:border-[#2d2d2d] hover:shadow-sm"
                      }`}
                    >
                      {v.name}
                    </button>
                  );
                })}
              </div>
              {hasVariants && !selectedVariantId && !isOutOfStock && (
                <p className="text-xs text-amber-600 mt-2">Please select a {variantLabel.toLowerCase()}</p>
              )}
            </div>
          )}

          {/* Add to Cart / Buy Now */}
          <div className="flex flex-col gap-3 mb-8">
            {isOutOfStock && (
              <p className="text-sm font-medium text-red-700 bg-red-50 border border-red-200 px-3 py-2" role="status">
                This piece is sold out right now, so it can&apos;t be ordered.
              </p>
            )}
            <div className="flex gap-3 items-stretch">
              <QuantitySelector
                quantity={quantity}
                onIncrease={() => setQuantity(q => q + 1)}
                onDecrease={() => setQuantity(q => q > 1 ? q - 1 : 1)}
              />
              <button
                onClick={() => addToCart(product, quantity, selectedVariant?.id, selectedVariant?.name)}
                disabled={!canAddToCart}
                className="flex-1 h-12 bg-[#2d2d2d] text-white text-xs font-semibold tracking-[0.2em] uppercase hover:bg-[#1a1a1a] transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
              >
                {isOutOfStock ? "Sold Out" : "Add to Cart"}
              </button>
              <button
                onClick={() => toggleWishlist(product)}
                className={`w-12 h-12 border-2 flex items-center justify-center transition-all duration-200 ${
                  isWishlisted
                    ? "bg-[#2d2d2d] border-[#2d2d2d] text-white"
                    : "border-[#2d2d2d] text-[#2d2d2d] hover:bg-gray-100"
                }`}
              >
                <Heart className={`w-5 h-5 ${isWishlisted ? "fill-current" : ""}`} />
              </button>
            </div>
            <button
              onClick={() => {
                addToCart(product, quantity, selectedVariant?.id, selectedVariant?.name);
                window.location.href = "/checkout";
              }}
              disabled={!canAddToCart}
              className="w-full h-12 border-2 border-[#2d2d2d] text-[#2d2d2d] text-xs font-semibold tracking-[0.2em] uppercase hover:bg-[#2d2d2d] hover:text-white transition-all duration-200 disabled:opacity-40 disabled:cursor-not-allowed"
            >
              {isOutOfStock ? "Sold Out" : "Buy it Now"}
            </button>
            <button
              onClick={() => {
                addToCart(product, quantity, selectedVariant?.id, selectedVariant?.name);
                window.location.href = "/checkout?mode=vault";
              }}
              disabled={!canAddToCart}
              className="w-full h-12 border border-gray-300 text-[#2d2d2d] text-xs font-semibold tracking-[0.2em] uppercase hover:border-[#2d2d2d] transition-all duration-200 flex items-center justify-center gap-2 disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <Archive className="w-4 h-4" />
              {isOutOfStock ? "Sold Out" : "Add to Vault"}
            </button>
            <p className="text-[11px] text-gray-500 -mt-1">
              Pay now and we keep it safe for you. Ship it later together with other pieces and pay shipping just once.
            </p>
            <div className="pt-1">
              <ShareButton title={product.name} path={`/product/${product.slug}`} />
            </div>
          </div>

          {productFeatures.length > 0 && (
            <div className="flex flex-wrap gap-x-5 gap-y-3 text-xs font-medium tracking-wide uppercase text-gray-600 mb-6">
              {productFeatures.map((feature) => (
                <div key={feature} className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-brand-gold" /> {feature}
                </div>
              ))}
            </div>
          )}

          <div className="grid grid-cols-3 gap-3 mb-8 py-5 border-y border-brand-sand text-center">
            <div className="flex flex-col items-center gap-1.5">
              <ShieldCheck className="w-5 h-5 text-text-light-muted" />
              <span className="text-[11px] uppercase tracking-wider text-gray-600">Secure Payments</span>
            </div>
            <div className="flex flex-col items-center gap-1.5">
              <Truck className="w-5 h-5 text-text-light-muted" />
              <span className="text-[11px] uppercase tracking-wider text-gray-600">Tracked Delivery</span>
            </div>
            <div className="flex flex-col items-center gap-1.5">
              <RotateCcw className="w-5 h-5 text-text-light-muted" />
              <span className="text-[11px] uppercase tracking-wider text-gray-600">Easy Support</span>
            </div>
          </div>

          <Accordion items={accordionItems} />
        </div>
      </div>

      {/* Customer Reviews */}
      <section id="reviews" className="border-t border-brand-sand pt-16 mb-20 scroll-mt-28">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 sm:gap-4 mb-8">
          <h2 className="font-serif text-2xl sm:text-3xl">Customer Reviews</h2>
          {reviews.length > 0 && (
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-gray-500">
            <div className="flex">
              {[1,2,3,4,5].map(i => (
                <Star key={i} className={`w-4 h-4 ${i <= Math.round(product.rating) ? 'fill-[#b8860b] text-[#b8860b]' : 'text-gray-300'}`} />
              ))}
            </div>
            <span>{product.rating.toFixed(1)} out of 5</span>
            <span aria-hidden="true">·</span>
            <span>{reviews.length} {reviews.length === 1 ? 'review' : 'reviews'}</span>
          </div>
          )}
        </div>

        {/* Write a Review */}
        {isAuthenticated ? (
          !userReview ? (
            <div className="bg-[#f5f0eb]/50 p-6 mb-8 border border-gray-200">
              <h3 className="font-medium text-lg mb-4">Write a Review</h3>
              
              {/* Star Rating */}
              <div className="flex items-center gap-1 mb-4">
                <span className="text-sm text-gray-600 mr-2">Your Rating:</span>
                {[1,2,3,4,5].map(i => (
                  <button
                    key={i}
                    type="button"
                    onMouseEnter={() => setHoverRating(i)}
                    onMouseLeave={() => setHoverRating(0)}
                    onClick={() => setReviewRating(i)}
                    className="p-0.5"
                  >
                    <Star className={`w-6 h-6 transition-colors ${
                      i <= (hoverRating || reviewRating)
                        ? 'fill-[#b8860b] text-[#b8860b]'
                        : 'text-gray-300 hover:text-[#b8860b]/50'
                    }`} />
                  </button>
                ))}
              </div>

              <input
                type="text"
                value={reviewTitle}
                onChange={e => setReviewTitle(e.target.value)}
                placeholder="Review title (optional)"
                className="w-full p-3 border border-gray-300 mb-3 text-sm focus:outline-none focus:border-[#2d2d2d]"
              />
              <textarea
                value={reviewComment}
                onChange={e => setReviewComment(e.target.value)}
                placeholder="Share your experience with this product..."
                rows={3}
                className="w-full p-3 border border-gray-300 mb-3 text-sm resize-none focus:outline-none focus:border-[#2d2d2d]"
              />
              {reviewError && <p className="text-red-500 text-sm mb-3">{reviewError}</p>}
              <button
                onClick={submitReview}
                disabled={reviewLoading}
                className="bg-[#2d2d2d] text-white px-6 py-2.5 text-xs font-semibold tracking-[0.15em] uppercase hover:bg-[#1a1a1a] transition-colors disabled:opacity-50"
              >
                {reviewLoading ? 'Submitting...' : 'Submit Review'}
              </button>
            </div>
          ) : (
            <div className="bg-green-50 border border-green-200 p-4 mb-8 text-sm text-green-700">
              You've already reviewed this product.
            </div>
          )
        ) : (
          <div className="bg-[#f5f0eb]/50 p-6 mb-8 border border-gray-200 text-center">
            <p className="text-gray-600 mb-3">Want to share your thoughts?</p>
            <a
              href={`/login?redirect=/product/${product.slug}`}
              className="inline-block bg-[#2d2d2d] text-white px-6 py-2.5 text-xs font-semibold tracking-[0.15em] uppercase hover:bg-[#1a1a1a] transition-colors"
            >
              Log in to Write a Review
            </a>
          </div>
        )}

        {/* Reviews List */}
        {reviews.length === 0 ? null : (
          <div className="divide-y divide-gray-200">
            {reviews.map((review: any) => (
              <div key={review.id} className="py-6">
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-full bg-[#2d2d2d] text-white flex items-center justify-center text-sm font-semibold">
                      {review.user?.name?.charAt(0)?.toUpperCase() || '?'}
                    </div>
                    <div>
                      <span className="font-medium text-sm">{review.user?.name || 'Anonymous'}</span>
                      <div className="flex items-center gap-1">
                        {[1,2,3,4,5].map(i => (
                          <Star key={i} className={`w-3 h-3 ${i <= review.rating ? 'fill-[#b8860b] text-[#b8860b]' : 'text-gray-300'}`} />
                        ))}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-xs text-gray-400">{new Date(review.createdAt).toLocaleDateString('en-IN', { year: 'numeric', month: 'short', day: 'numeric' })}</span>
                    {(user as any)?.id === review.userId && (
                      <button onClick={() => deleteReview(review.id)} className="text-xs text-red-400 hover:text-red-600">
                        Delete
                      </button>
                    )}
                  </div>
                </div>
                {review.title && <h4 className="font-medium mb-1">{review.title}</h4>}
                <p className="text-gray-600 text-sm leading-relaxed">{review.comment}</p>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Related Products */}
      {relatedProducts.length > 0 && (
        <section className="border-t border-brand-sand pt-16">
          <div className="text-center mb-12">
            <h2 className="font-serif text-3xl mb-4">You May Also Like</h2>
          </div>
          <ProductGrid>
            {relatedProducts.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </ProductGrid>
        </section>
      )}
     </div>
    </div>
  );
}

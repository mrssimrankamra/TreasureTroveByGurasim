"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { Gift } from "lucide-react";
import { cn } from "@/lib/utils";

export interface GiftOfferView {
  id: string;
  minOrderValue: number;
  giftName: string;
  image: string | null;
  /** every photo of the gift (one per colour or design) */
  images?: { url: string; label: string | null }[];
  /** the customer picks which photo they get */
  customerChooses?: boolean;
  quantity: number;
}

/** The free-gift offers that are on right now (set by the store owner on the Free Gifts page). */
export function useGiftOffers(enabled = true): GiftOfferView[] {
  const [offers, setOffers] = useState<GiftOfferView[]>([]);
  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    fetch("/api/gifts", { cache: "no-store" })
      .then((res) => res.json())
      .then((data) => {
        if (!cancelled) setOffers(Array.isArray(data.offers) ? data.offers : []);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [enabled]);
  return offers;
}

function GiftThumb({ image, name, size, ring }: { image: string | null; name: string; size: number; ring?: boolean }) {
  return (
    <div
      className={cn("relative flex-shrink-0 overflow-hidden bg-white border rounded-sm", ring ? "border-[#2d2d2d] ring-2 ring-[#2d2d2d]" : "border-gray-200")}
      style={{ width: size, height: size }}
    >
      {image ? (
        <Image src={image} alt={name} fill sizes={`${size}px`} className="object-cover" />
      ) : (
        <Gift className="absolute inset-0 m-auto w-1/2 h-1/2 text-[#b8860b]" />
      )}
    </div>
  );
}

const photosOf = (o: GiftOfferView) => (o.images && o.images.length > 0 ? o.images : o.image ? [{ url: o.image, label: null }] : []);

/** A row of the photos of a gift that comes in several colours or designs */
function PhotoStrip({ photos, name, size, max = 5 }: { photos: { url: string; label: string | null }[]; name: string; size: number; max?: number }) {
  const shown = photos.slice(0, max);
  const more = photos.length - shown.length;
  return (
    <div className="flex items-center gap-1.5 flex-wrap">
      {shown.map((p, i) => (
        <GiftThumb key={`${p.url}-${i}`} image={p.url} name={p.label || `${name} design ${i + 1}`} size={size} />
      ))}
      {more > 0 && <span className="text-xs text-gray-500">+{more} more</span>}
    </div>
  );
}

/**
 * Free gifts for the order value: the gift(s) already unlocked, shown with their photo, and for the next one how much more to
 * add (with a progress bar). A gift that comes in several colours or designs shows them all; at checkout (when `onChoose` is
 * given) the customer can pick the one they want.
 */
export function GiftProgress({
  offers,
  subtotal,
  compact = false,
  className,
  choices = {},
  onChoose,
}: {
  offers: GiftOfferView[];
  subtotal: number;
  compact?: boolean;
  className?: string;
  choices?: Record<string, number>;
  onChoose?: (offerId: string, index: number) => void;
}) {
  const unlocked = offers.filter((o) => subtotal >= o.minOrderValue);
  const next = offers.find((o) => subtotal < o.minOrderValue);
  if (unlocked.length === 0 && !next) return null;
  const thumb = compact ? 40 : 56;
  const inr = (n: number) => `₹${n.toLocaleString("en-IN")}`;

  return (
    <div className={cn("space-y-3", className)}>
      {unlocked.length > 0 && (
        <div className="bg-green-50 border border-green-200 p-3 text-sm">
          <p className="flex items-center gap-2 font-medium text-green-700 mb-2">
            <Gift className="w-4 h-4" /> Free gift unlocked!
          </p>
          <ul className="space-y-3">
            {unlocked.map((o) => {
              const photos = photosOf(o);
              const picked = Math.min(Math.max(choices[o.id] ?? 0, 0), Math.max(photos.length - 1, 0));
              const canChoose = !!o.customerChooses && photos.length > 1 && !!onChoose;
              const shown = o.customerChooses && photos.length > 1 ? photos[picked] : photos[0];
              const label = o.customerChooses && photos.length > 1 ? shown?.label || `design ${picked + 1}` : null;
              return (
                <li key={o.id}>
                  <div className="flex items-center gap-3">
                    <GiftThumb image={shown?.url ?? null} name={o.giftName} size={thumb} />
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-green-900 leading-snug">
                        {o.giftName}
                        {label ? ` (${label})` : ""}
                        {o.quantity > 1 ? ` × ${o.quantity}` : ""}
                      </p>
                      <p className="text-xs text-green-700">Added free to your order</p>
                    </div>
                    <span className="text-[10px] font-semibold uppercase tracking-wider bg-green-600 text-white px-2 py-1 rounded-sm">Free</span>
                  </div>

                  {canChoose && (
                    <div className="mt-2.5">
                      <p className="text-xs font-medium text-green-800 mb-1.5">Choose your colour or design</p>
                      <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={`Choose your ${o.giftName}`}>
                        {photos.map((p, i) => (
                          <button
                            key={`${p.url}-${i}`}
                            type="button"
                            role="radio"
                            aria-checked={picked === i}
                            onClick={() => onChoose!(o.id, i)}
                            className="flex flex-col items-center gap-1 focus:outline-none"
                          >
                            <GiftThumb image={p.url} name={p.label || `Design ${i + 1}`} size={52} ring={picked === i} />
                            <span className={cn("text-[11px] leading-none", picked === i ? "font-semibold text-green-900" : "text-green-700")}>{p.label || `Design ${i + 1}`}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                  {!canChoose && photos.length > 1 && (
                    <div className="mt-2.5">
                      <p className="text-xs text-green-800 mb-1.5">
                        {o.customerChooses ? "Available colours and designs (you choose at checkout)" : "Comes in these colours and designs. We pick one for you."}
                      </p>
                      <PhotoStrip photos={photos} name={o.giftName} size={thumb - 12} />
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      )}

      {next && (
        <div className="bg-white/70 border border-dashed border-gray-300 p-3 text-sm">
          <div className="flex items-center gap-3">
            <GiftThumb image={photosOf(next)[0]?.url ?? null} name={next.giftName} size={thumb} />
            <div className="flex-1 min-w-0">
              <p className="text-gray-800 leading-snug">
                Add <strong>{inr(next.minOrderValue - subtotal)}</strong> more to get a <strong>free {next.giftName}</strong> 🎁
              </p>
              <div className="mt-2 h-1.5 bg-gray-200 rounded-full overflow-hidden" role="progressbar" aria-valuemin={0} aria-valuemax={next.minOrderValue} aria-valuenow={Math.min(subtotal, next.minOrderValue)}>
                <div className="h-full bg-[#b8860b] rounded-full transition-all" style={{ width: `${Math.max(4, Math.min(100, (subtotal / next.minOrderValue) * 100))}%` }} />
              </div>
              <p className="text-[11px] text-gray-500 mt-1">
                {inr(subtotal)} of {inr(next.minOrderValue)}
              </p>
            </div>
          </div>
          {photosOf(next).length > 1 && (
            <div className="mt-2.5">
              <p className="text-xs text-gray-600 mb-1.5">
                {next.customerChooses ? "Available in these colours and designs. You choose." : "Comes in these colours and designs."}
              </p>
              <PhotoStrip photos={photosOf(next)} name={next.giftName} size={compact ? 32 : 40} />
            </div>
          )}
        </div>
      )}
    </div>
  );
}

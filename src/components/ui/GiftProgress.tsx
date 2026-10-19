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

function GiftThumb({ image, name, size }: { image: string | null; name: string; size: number }) {
  return (
    <div className="relative flex-shrink-0 overflow-hidden bg-white border border-gray-200 rounded-sm" style={{ width: size, height: size }}>
      {image ? (
        <Image src={image} alt={name} fill sizes={`${size}px`} className="object-cover" />
      ) : (
        <Gift className="absolute inset-0 m-auto w-1/2 h-1/2 text-[#b8860b]" />
      )}
    </div>
  );
}

/**
 * Free gifts for the order value: the gift(s) already unlocked, shown with their photo, and for the next one
 * how much more to add (with a progress bar) so the customer can see what they are working towards.
 */
export function GiftProgress({ offers, subtotal, compact = false, className }: { offers: GiftOfferView[]; subtotal: number; compact?: boolean; className?: string }) {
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
          <ul className="space-y-2">
            {unlocked.map((o) => (
              <li key={o.id} className="flex items-center gap-3">
                <GiftThumb image={o.image} name={o.giftName} size={thumb} />
                <div className="flex-1 min-w-0">
                  <p className="font-medium text-green-900 leading-snug">
                    {o.giftName}
                    {o.quantity > 1 ? ` × ${o.quantity}` : ""}
                  </p>
                  <p className="text-xs text-green-700">Added free to your order</p>
                </div>
                <span className="text-[10px] font-semibold uppercase tracking-wider bg-green-600 text-white px-2 py-1 rounded-sm">Free</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {next && (
        <div className="bg-white/70 border border-dashed border-gray-300 p-3 text-sm">
          <div className="flex items-center gap-3">
            <GiftThumb image={next.image} name={next.giftName} size={thumb} />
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
        </div>
      )}
    </div>
  );
}

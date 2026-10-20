"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { Check, Gift } from "lucide-react";
import { cn } from "@/lib/utils";
import { GiftDetailModal, type GiftOptionView } from "@/components/ui/GiftDetailModal";

export type { GiftOptionView };

export interface GiftOfferView {
  id: string;
  minOrderValue: number;
  /** what to call the gift: its name, or "gift of your choice" when there are several */
  giftName: string;
  image: string | null;
  /** the gifts the customer can get: one fixed gift, or several to choose from */
  options: GiftOptionView[];
  customerChooses: boolean;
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

function Thumb({ option, size, ring }: { option: GiftOptionView; size: number; ring?: boolean }) {
  const image = option.images[0]?.url ?? null;
  return (
    <div
      className={cn("relative flex-shrink-0 overflow-hidden bg-white border rounded-sm", ring ? "border-[#2d2d2d] ring-2 ring-[#2d2d2d]" : "border-gray-200")}
      style={{ width: size, height: size }}
    >
      {image ? <Image src={image} alt={option.name} fill sizes={`${size}px`} className="object-cover" /> : <Gift className="absolute inset-0 m-auto w-1/2 h-1/2 text-[#b8860b]" />}
    </div>
  );
}

const inr = (n: number) => `₹${n.toLocaleString("en-IN")}`;

/**
 * Free gifts for the order value. A gift already unlocked is shown with its photo, and tapping it opens it like a small product page. When
 * an offer has several gifts to choose from, they are shown side by side and (at checkout, when `onChoose` is given) the customer picks one.
 * For the next gift not unlocked yet it shows how much more to add, with a progress bar and the gifts on offer.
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
  /** { offerId: giftId } of what the customer picked */
  choices?: Record<string, string>;
  onChoose?: (offerId: string, optionId: string) => void;
}) {
  const [detail, setDetail] = useState<{ offer: GiftOfferView; option: GiftOptionView } | null>(null);
  const unlocked = offers.filter((o) => subtotal >= o.minOrderValue);
  const next = offers.find((o) => subtotal < o.minOrderValue);
  if (unlocked.length === 0 && !next) return null;
  const thumb = compact ? 40 : 56;
  const pickedFor = (o: GiftOfferView) => o.options.find((x) => x.id === choices[o.id]) ?? o.options[0];

  return (
    <div className={cn("space-y-3", className)}>
      {unlocked.length > 0 && (
        <div className="bg-green-50 border border-green-200 p-3 text-sm">
          <p className="flex items-center gap-2 font-medium text-green-700 mb-2">
            <Gift className="w-4 h-4" /> Free gift unlocked!
          </p>
          <ul className="space-y-3">
            {unlocked.map((o) => {
              const picked = pickedFor(o);
              const several = o.options.length > 1;
              return (
                <li key={o.id}>
                  {several ? (
                    <>
                      <p className="text-xs font-medium text-green-800 mb-2">
                        {onChoose ? "Choose your free gift. Tap one to pick it, or \"See details\" to look closer." : "Choose from these free gifts (you pick at checkout). Tap one to see more."}
                      </p>
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2" role={onChoose ? "radiogroup" : undefined} aria-label="Free gift choices">
                        {o.options.map((opt) => {
                          const isPicked = picked.id === opt.id;
                          return (
                            <div key={opt.id} className={cn("relative bg-white border p-2 flex flex-col items-center text-center", isPicked && onChoose ? "border-[#2d2d2d] ring-2 ring-[#2d2d2d]" : "border-gray-200")}>
                              <button
                                type="button"
                                role={onChoose ? "radio" : undefined}
                                aria-checked={onChoose ? isPicked : undefined}
                                onClick={() => (onChoose ? onChoose(o.id, opt.id) : setDetail({ offer: o, option: opt }))}
                                className="flex flex-col items-center gap-1.5 focus:outline-none w-full"
                              >
                                <Thumb option={opt} size={compact ? 56 : 72} />
                                <span className="text-xs font-medium text-gray-900 leading-snug line-clamp-2">{opt.name}</span>
                              </button>
                              {onChoose && isPicked && (
                                <span className="absolute top-1 right-1 w-5 h-5 rounded-full bg-[#2d2d2d] text-white flex items-center justify-center">
                                  <Check className="w-3 h-3" />
                                </span>
                              )}
                              <button type="button" onClick={() => setDetail({ offer: o, option: opt })} className="mt-1 text-[11px] underline underline-offset-2 text-gray-600 hover:text-gray-900">
                                See details
                              </button>
                            </div>
                          );
                        })}
                      </div>
                      {onChoose && (
                        <p className="text-xs text-green-800 mt-2">
                          Your free gift: <strong>{picked.name}</strong>
                          {o.quantity > 1 ? ` × ${o.quantity}` : ""}
                        </p>
                      )}
                    </>
                  ) : (
                    <button type="button" onClick={() => setDetail({ offer: o, option: picked })} className="flex items-center gap-3 w-full text-left cursor-pointer focus:outline-none">
                      <Thumb option={picked} size={thumb} />
                      <div className="flex-1 min-w-0">
                        <p className="font-medium text-green-900 leading-snug">
                          {picked.name}
                          {o.quantity > 1 ? ` × ${o.quantity}` : ""}
                        </p>
                        <p className="text-xs text-green-700">Added free to your order</p>
                        <p className="text-[11px] text-green-700/80 underline underline-offset-2">Tap to see it</p>
                      </div>
                      <span className="text-[10px] font-semibold uppercase tracking-wider bg-green-600 text-white px-2 py-1 rounded-sm">Free</span>
                    </button>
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
            <Thumb option={next.options[0]} size={thumb} />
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
          {next.options.length > 1 ? (
            <div className="mt-2.5">
              <p className="text-xs text-gray-600 mb-1.5">Choose from {next.options.length} gifts. Tap one to see it.</p>
              <div className="flex items-start gap-2 flex-wrap">
                {next.options.map((opt) => (
                  <button key={opt.id} type="button" onClick={() => setDetail({ offer: next, option: opt })} className="flex flex-col items-center gap-1 w-[64px] focus:outline-none cursor-pointer" aria-label={`See ${opt.name}`}>
                    <Thumb option={opt} size={compact ? 40 : 48} />
                    <span className="text-[10px] leading-tight text-gray-600 line-clamp-2 text-center">{opt.name}</span>
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <button type="button" onClick={() => setDetail({ offer: next, option: next.options[0] })} className="mt-2 text-[11px] underline underline-offset-2 text-gray-600 hover:text-gray-900">
              See the gift
            </button>
          )}
        </div>
      )}

      {detail && (
        <GiftDetailModal
          option={detail.option}
          minOrderValue={detail.offer.minOrderValue}
          onClose={() => setDetail(null)}
          canChoose={!!onChoose && detail.offer.options.length > 1 && subtotal >= detail.offer.minOrderValue}
          selected={pickedFor(detail.offer).id === detail.option.id}
          onChoose={() => onChoose?.(detail.offer.id, detail.option.id)}
        />
      )}
    </div>
  );
}

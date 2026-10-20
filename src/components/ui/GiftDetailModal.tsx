"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import Image from "next/image";
import { Check, ChevronLeft, ChevronRight, ExternalLink, Gift, X } from "lucide-react";

export interface GiftOptionView {
  id: string;
  name: string;
  description: string | null;
  images: { url: string; label: string | null }[];
  /** set when the gift is a product from the store: its page can be opened */
  productSlug: string | null;
  /** the normal price of a product gift */
  worth: number | null;
}

const inr = (n: number) => `₹${n.toLocaleString("en-IN")}`;

/**
 * A free gift shown like a small product page: photos, name, what it is worth, a description, and (for a product from the store)
 * a link to its full page. When the customer can choose between gifts it also has the button to pick this one.
 */
export function GiftDetailModal({
  option,
  minOrderValue,
  onClose,
  canChoose,
  selected,
  onChoose,
}: {
  option: GiftOptionView;
  minOrderValue: number;
  onClose: () => void;
  canChoose: boolean;
  selected: boolean;
  onChoose: () => void;
}) {
  const [index, setIndex] = useState(0);
  const photos = option.images;
  const many = photos.length > 1;
  const photo = photos[Math.min(index, Math.max(photos.length - 1, 0))];

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (photos.length > 1 && e.key === "ArrowRight") setIndex((i) => (i + 1) % photos.length);
      if (photos.length > 1 && e.key === "ArrowLeft") setIndex((i) => (i - 1 + photos.length) % photos.length);
    };
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [photos.length, onClose]);

  // Rendered at the top level of the page so nothing (like the sticky header) can paint over it
  return createPortal(
    <div className="fixed inset-0 z-[100] bg-black/70 flex items-end sm:items-center justify-center sm:p-4" role="dialog" aria-modal="true" aria-label={option.name} onClick={onClose}>
      <div className="relative bg-white w-full sm:max-w-md max-h-[94vh] overflow-y-auto rounded-t-2xl sm:rounded-xl shadow-xl" onClick={(e) => e.stopPropagation()}>
        <button type="button" aria-label="Close" onClick={onClose} className="absolute top-3 right-3 z-10 w-9 h-9 rounded-full bg-white/95 text-gray-800 flex items-center justify-center shadow hover:bg-white">
          <X className="w-5 h-5" />
        </button>

        <div className="relative aspect-square bg-gray-100">
          {photo ? (
            <Image src={photo.url} alt={photo.label || option.name} fill sizes="(max-width: 640px) 100vw, 448px" className="object-contain" priority />
          ) : (
            <Gift className="absolute inset-0 m-auto w-16 h-16 text-[#b8860b]" />
          )}
          {many && (
            <>
              <button type="button" aria-label="Previous photo" onClick={() => setIndex((i) => (i - 1 + photos.length) % photos.length)} className="absolute left-2 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-white/90 flex items-center justify-center shadow hover:bg-white">
                <ChevronLeft className="w-5 h-5" />
              </button>
              <button type="button" aria-label="Next photo" onClick={() => setIndex((i) => (i + 1) % photos.length)} className="absolute right-2 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-white/90 flex items-center justify-center shadow hover:bg-white">
                <ChevronRight className="w-5 h-5" />
              </button>
              <span className="absolute bottom-2 right-2 text-[11px] bg-black/60 text-white px-2 py-0.5 rounded-full">
                {index + 1} / {photos.length}
              </span>
            </>
          )}
        </div>

        {many && (
          <div className="flex gap-2 px-4 pt-3 overflow-x-auto">
            {photos.map((p, i) => (
              <button
                key={`${p.url}-${i}`}
                type="button"
                aria-label={`Show photo ${i + 1}`}
                aria-current={i === index}
                onClick={() => setIndex(i)}
                className={`relative w-14 h-14 flex-shrink-0 rounded border overflow-hidden ${i === index ? "border-[#2d2d2d] ring-2 ring-[#2d2d2d]" : "border-gray-200"}`}
              >
                <Image src={p.url} alt="" fill sizes="56px" className="object-cover" />
              </button>
            ))}
          </div>
        )}

        <div className="p-5">
          <p className="inline-block text-[10px] font-semibold uppercase tracking-wider bg-green-600 text-white px-2 py-1 rounded-sm mb-2">Free gift</p>
          <h3 className="font-serif text-2xl text-[#2d2d2d] leading-snug">{option.name}</h3>
          <p className="text-sm text-gray-600 mt-1">
            {option.worth ? (
              <>
                <span className="line-through text-gray-400">{inr(option.worth)}</span> <span className="font-semibold text-green-700">FREE</span> with orders of {inr(minOrderValue)} or more
              </>
            ) : (
              <>
                <span className="font-semibold text-green-700">FREE</span> with orders of {inr(minOrderValue)} or more
              </>
            )}
          </p>
          {option.description && <p className="text-sm text-gray-700 leading-relaxed mt-3 whitespace-pre-line">{option.description}</p>}
          {option.productSlug && (
            <a href={`/product/${option.productSlug}`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 text-sm underline underline-offset-4 text-[#2d2d2d] mt-3">
              View the full product page <ExternalLink className="w-3.5 h-3.5" />
            </a>
          )}

          {canChoose && (
            <button
              type="button"
              onClick={() => {
                onChoose();
                onClose();
              }}
              className={`mt-5 w-full py-3 text-sm font-semibold tracking-[0.1em] uppercase flex items-center justify-center gap-2 ${selected ? "bg-green-600 text-white" : "bg-[#2d2d2d] text-white hover:bg-[#1a1a1a]"}`}
            >
              {selected ? (
                <>
                  <Check className="w-4 h-4" /> Your free gift
                </>
              ) : (
                "Choose this gift"
              )}
            </button>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
}

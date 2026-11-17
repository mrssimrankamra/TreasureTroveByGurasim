"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { Check, Plus } from "lucide-react";
import type { Product } from "@/data/products";
import { useCart } from "@/context/CartContext";

type Suggestion = Product & { hasVariants?: boolean };

const price = (n: number) => `₹${n.toLocaleString("en-IN")}`;

/**
 * "Frequently bought together" on the checkout page: a sideways row of pieces that go with what is in the bag,
 * each with a one-tap Add button. Pieces that come in options (sizes, colours) open their page to choose.
 */
export function CheckoutSuggestions() {
  const { items, addToCart } = useCart();
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [justAdded, setJustAdded] = useState<Set<string>>(new Set());
  const fetched = useRef(false);

  // Fetch once, when the bag has loaded. After that the list is only filtered, so cards don't jump around as items are added.
  useEffect(() => {
    if (fetched.current || items.length === 0) return;
    fetched.current = true;
    fetch("/api/products/suggestions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ids: Array.from(new Set(items.map((i) => i.product.id))) }),
    })
      .then((r) => r.json())
      .then((data: { products?: Suggestion[] }) => setSuggestions(data.products ?? []))
      .catch(() => {});
  }, [items]);

  const inBag = new Set(items.map((i) => i.product.id));
  // keep a piece on screen for a moment after it is added, showing "Added", then it leaves the list
  const visible = suggestions.filter((p) => !inBag.has(p.id) || justAdded.has(p.id));
  if (visible.length === 0) return null;

  const add = (p: Suggestion) => {
    addToCart(p, 1, undefined, undefined, false);
    setJustAdded((prev) => new Set(prev).add(p.id));
    setTimeout(() => {
      setJustAdded((prev) => {
        const next = new Set(prev);
        next.delete(p.id);
        return next;
      });
    }, 1600);
  };

  return (
    <section className="mb-10" aria-label="Frequently bought together">
      <div className="flex items-end justify-between mb-4">
        <div>
          <h2 className="font-serif text-xl md:text-2xl font-medium">Frequently bought together</h2>
          <p className="text-xs text-gray-500 mt-0.5">Pieces that go well with your bag. Tap Add to include one.</p>
        </div>
      </div>

      <div className="flex gap-3 overflow-x-auto snap-x snap-mandatory hide-scrollbar -mx-4 px-4 sm:mx-0 sm:px-0 pb-1">
        {visible.map((p) => {
          const added = justAdded.has(p.id);
          const hasOff = !!p.originalPrice && p.originalPrice > p.price;
          const off = hasOff ? Math.round(((p.originalPrice! - p.price) / p.originalPrice!) * 100) : 0;
          return (
            <div key={p.id} className="snap-start shrink-0 w-[42%] sm:w-[30%] md:w-[23%] border border-gray-200 bg-white flex flex-col">
              <Link href={`/product/${p.slug}`} className="relative block aspect-[4/5] bg-[#f5f0eb] overflow-hidden">
                <Image src={p.images[0]} alt={p.name} fill sizes="(max-width: 640px) 42vw, 200px" className="object-cover" />
                {hasOff && (
                  <span className="absolute top-2 left-2 bg-red-600 text-white text-[10px] px-1.5 py-0.5 font-semibold">{off}% OFF</span>
                )}
              </Link>
              <div className="p-2.5 flex flex-col gap-1.5 flex-1">
                <Link href={`/product/${p.slug}`} className="text-[13px] leading-snug line-clamp-2 min-h-[2.5em] hover:underline">
                  {p.name}
                </Link>
                <div className="flex items-baseline gap-1.5 flex-wrap">
                  <span className="text-sm font-semibold">{price(p.price)}</span>
                  {hasOff && <span className="text-xs text-gray-400 line-through">{price(p.originalPrice!)}</span>}
                </div>
                {p.hasVariants ? (
                  <Link
                    href={`/product/${p.slug}`}
                    className="mt-auto text-center border border-[#2d2d2d] text-[#2d2d2d] text-[11px] tracking-[0.15em] uppercase py-2 hover:bg-[#2d2d2d] hover:text-white transition-colors"
                  >
                    Choose options
                  </Link>
                ) : (
                  <button
                    type="button"
                    onClick={() => add(p)}
                    disabled={added}
                    className={`mt-auto flex items-center justify-center gap-1.5 text-[11px] tracking-[0.15em] uppercase py-2 border transition-colors ${
                      added ? "bg-green-600 border-green-600 text-white" : "border-[#2d2d2d] text-[#2d2d2d] hover:bg-[#2d2d2d] hover:text-white"
                    }`}
                  >
                    {added ? <><Check className="w-3.5 h-3.5" /> Added</> : <><Plus className="w-3.5 h-3.5" /> Add</>}
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}

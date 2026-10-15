"use client";

import { useState, useEffect } from "react";
import { useCart } from "@/context/CartContext";
import { DEFAULT_FREE_SHIPPING_THRESHOLD, DEFAULT_SHIPPING_RATES, type ShippingRates, shippingRange, MIN_ORDER_VALUE } from "@/data/policies";
import { INDIAN_STATES_AND_UTS } from "@/data/states";
import { percentLabel } from "@/lib/pricing";
import { Breadcrumb } from "@/components/ui/Breadcrumb";
import { Minus, Plus, X, ShoppingBag } from "lucide-react";
import Image from "next/image";
import Link from "next/link";

export default function CartPage() {
  const { items, removeFromCart, updateQuantity, subtotal } = useCart();

  // Same free-shipping rule the checkout and server use (set by the admin)
  const [freeShippingThreshold, setFreeShippingThreshold] = useState(DEFAULT_FREE_SHIPPING_THRESHOLD);
  const [freeShippingEnabled, setFreeShippingEnabled] = useState(true);
  const [shippingRates, setShippingRates] = useState<ShippingRates>(DEFAULT_SHIPPING_RATES);
  useEffect(() => {
    fetch("/api/shipping-rates")
      .then((r) => r.json())
      .then((data) => { if (data?.rates) setShippingRates(data.rates); })
      .catch(() => {});
  }, []);
  useEffect(() => {
    fetch("/api/promo-messages")
      .then((res) => res.json())
      .then((data) => {
        if (typeof data.freeShippingThreshold === "number") setFreeShippingThreshold(data.freeShippingThreshold);
        if (typeof data.freeShippingEnabled === "boolean") setFreeShippingEnabled(data.freeShippingEnabled);
      })
      .catch(() => {});
  }, []);
  // The fee depends on the delivery state, which is chosen at checkout
  const isFreeShipping = freeShippingEnabled && subtotal > freeShippingThreshold;

  // MRP vs what the customer pays
  const mrpTotal = items.reduce((sum, i) => sum + (i.product.originalPrice || i.product.price) * i.quantity, 0);
  const mrpDiscount = mrpTotal > subtotal ? mrpTotal - subtotal : 0;
  const belowMinimum = subtotal < MIN_ORDER_VALUE;

  // Free-gift offers, to show the unlocked gift or how much more to spend
  const [giftOffers, setGiftOffers] = useState<{ id: string; minOrderValue: number; giftName: string; quantity: number }[]>([]);
  useEffect(() => {
    fetch("/api/gifts")
      .then((res) => res.json())
      .then((data) => setGiftOffers(Array.isArray(data.offers) ? data.offers : []))
      .catch(() => {});
  }, []);
  const unlockedGifts = giftOffers.filter((o) => subtotal >= o.minOrderValue);
  const nextGift = giftOffers.find((o) => subtotal < o.minOrderValue);

  return (
    <div className="container mx-auto px-4 md:px-8 py-12">
      <Breadcrumb items={[{ label: "Home", href: "/" }, { label: "Your Bag" }]} />

      <h1 className="font-serif text-4xl md:text-5xl font-medium mb-12">Your Bag</h1>

      {items.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-24 text-center gap-6 bg-brand-champagne">
          <ShoppingBag className="w-16 h-16 stroke-1 text-brand-charcoal" />
          <h2 className="font-serif text-2xl font-medium">Your jewelry box is waiting.</h2>
          <p className="text-gray-600 mb-4">Discover our collection of everyday fine jewelry.</p>
          <Link href="/shop" className="btn-primary">
            Continue Shopping
          </Link>
        </div>
      ) : (
        <div className="flex flex-col lg:flex-row gap-12">
          {/* Cart Items List */}
          <div className="flex-1">
            <div className="hidden md:grid grid-cols-12 text-sm font-medium tracking-wider uppercase text-gray-500 border-b border-brand-champagne pb-4 mb-6">
              <div className="col-span-6">Product</div>
              <div className="col-span-3 text-center">Quantity</div>
              <div className="col-span-3 text-right">Total</div>
            </div>

            <div className="flex flex-col gap-6 md:gap-8">
              {items.map((item) => (
                <div key={item.product.id} className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center border-b border-brand-champagne pb-6 md:pb-8 last:border-0">
                  <div className="md:col-span-6 flex gap-4 md:gap-6">
                    <Link href={`/product/${item.product.slug}`} className="relative w-24 h-24 md:w-32 md:h-32 bg-brand-champagne flex-shrink-0 group">
                      <Image
                        src={item.product.images[0]}
                        alt={item.product.name}
                        fill
                        className="object-cover group-hover:scale-105 transition-transform duration-500"
                      />
                    </Link>
                    <div className="flex flex-col justify-center gap-2">
                      <Link href={`/product/${item.product.slug}`} className="font-medium hover:text-brand-gold transition-colors text-lg">
                        {item.product.name}
                      </Link>
                      <span className="text-sm text-gray-500">{item.product.category}</span>
                      {(() => {
                        const mrp = item.product.originalPrice && item.product.originalPrice > item.product.price ? item.product.originalPrice : null;
                        return (
                          <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
                            <span className="font-serif text-lg text-brand-charcoal">₹{item.product.price.toLocaleString('en-IN')}</span>
                            {mrp && (
                              <>
                                <span className="text-sm text-gray-400 line-through">₹{mrp.toLocaleString('en-IN')}</span>
                                <span className="text-xs font-semibold text-green-700 bg-green-50 px-1.5 py-0.5 rounded-sm">
                                  {percentLabel(mrp - item.product.price, mrp)} off
                                </span>
                              </>
                            )}
                          </div>
                        );
                      })()}
                      <button 
                        onClick={() => removeFromCart(item.product.id)}
                        className="text-sm text-gray-400 hover:text-red-500 self-start mt-2 flex items-center gap-1 transition-colors"
                      >
                        <X className="w-3 h-3" /> Remove
                      </button>
                    </div>
                  </div>
                  
                  <div className="md:col-span-3 flex md:justify-center items-center">
                    <div className="flex items-center border border-gray-300">
                      <button
                        onClick={() => updateQuantity(item.product.id, item.quantity - 1)}
                        className="px-3 py-2 text-gray-600 hover:bg-brand-champagne transition-colors"
                      >
                        <Minus className="w-3 h-3" />
                      </button>
                      <span className="px-4 py-1 text-sm font-medium">{item.quantity}</span>
                      <button
                        onClick={() => updateQuantity(item.product.id, item.quantity + 1)}
                        className="px-3 py-2 text-gray-600 hover:bg-brand-champagne transition-colors"
                      >
                        <Plus className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                  
                  <div className="hidden md:block md:col-span-3 text-right">
                    <span className="font-serif text-xl font-medium">
                      ₹{(item.product.price * item.quantity).toLocaleString('en-IN')}
                    </span>
                    {item.product.originalPrice && item.product.originalPrice > item.product.price && (
                      <span className="block text-sm text-gray-400 line-through">
                        ₹{(item.product.originalPrice * item.quantity).toLocaleString('en-IN')}
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Cart Summary */}
          <div className="w-full lg:w-96">
            <div className="bg-brand-champagne p-8 sticky top-24">
              <h2 className="font-serif text-2xl font-medium mb-6">Order Summary</h2>
              
              <div className="flex flex-col gap-4 mb-6 text-sm text-gray-600 border-b border-gray-300 pb-6">
                {mrpDiscount > 0 && (
                  <>
                    <div className="flex justify-between items-center">
                      <span>Total MRP</span>
                      <span className="font-medium text-brand-charcoal">₹{mrpTotal.toLocaleString('en-IN')}</span>
                    </div>
                    <div className="flex justify-between items-center text-green-600">
                      <span>Discount on MRP <span className="text-xs text-gray-400">({percentLabel(mrpDiscount, mrpTotal)} off)</span></span>
                      <span className="font-medium">-₹{mrpDiscount.toLocaleString('en-IN')}</span>
                    </div>
                  </>
                )}
                <div className="flex justify-between items-center">
                  <span>Subtotal</span>
                  <span className="font-medium text-brand-charcoal">₹{subtotal.toLocaleString('en-IN')}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span>Shipping</span>
                  <span className="font-medium text-brand-charcoal">{isFreeShipping ? "FREE" : "At checkout"}</span>
                </div>
                {!isFreeShipping && (
                  <p className="text-xs text-gray-500">
                    {(() => {
                      const { min, max } = shippingRange(shippingRates, INDIAN_STATES_AND_UTS);
                      return min === max ? `Shipping ₹${min.toLocaleString("en-IN")}.` : `Shipping ₹${min.toLocaleString("en-IN")} to ₹${max.toLocaleString("en-IN")}, by state.`;
                    })()}
                    {freeShippingEnabled && freeShippingThreshold > 0 && <> Add ₹{(freeShippingThreshold + 1 - subtotal).toLocaleString('en-IN')} more for free shipping.</>}
                  </p>
                )}
                {belowMinimum && (
                  <p className="text-xs text-amber-900 bg-amber-50 border border-amber-300 p-2.5" role="alert">
                    The minimum order value is ₹{MIN_ORDER_VALUE.toLocaleString('en-IN')}. Add ₹{(MIN_ORDER_VALUE - subtotal).toLocaleString('en-IN')} more to place your order.
                  </p>
                )}
                {unlockedGifts.length > 0 && (
                  <p className="text-xs text-green-700 bg-green-50 border border-green-200 p-2.5">
                    🎁 Free gift unlocked: {unlockedGifts.map((g) => `${g.giftName}${g.quantity > 1 ? ` × ${g.quantity}` : ""}`).join(", ")}
                  </p>
                )}
                {nextGift && (
                  <p className="text-xs text-gray-600">
                    🎁 Add ₹{(nextGift.minOrderValue - subtotal).toLocaleString('en-IN')} more to get a free {nextGift.giftName}.
                  </p>
                )}
              </div>

              <div className="flex justify-between items-center mb-8">
                <span className="font-medium text-lg">Total{!isFreeShipping && <span className="text-xs font-normal text-gray-500"> (excl. shipping)</span>}</span>
                <span className="font-serif text-2xl font-medium text-brand-charcoal">
                  ₹{subtotal.toLocaleString('en-IN')}
                </span>
              </div>
              
              <Link href="/checkout" className="btn-primary w-full block text-center">
                Proceed to Checkout
              </Link>
              <Link href="/checkout?mode=vault" className="btn-secondary w-full block text-center mt-3">
                Add to Vault
              </Link>
              <p className="text-center text-xs text-gray-500 mt-2">
                Vault: pay now, we keep it safe, ship later. Add more any time and pay shipping just once.
              </p>
              
              <p className="text-center text-xs text-gray-500 mt-4">
                Secure checkout. All sales are final — no returns or exchanges.{" "}
                <Link href="/refund-policy" className="underline hover:text-brand-charcoal">Learn more</Link>
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

"use client";

import { TrackingCard } from "@/components/account/TrackingCard";
import { useCallback, useEffect, useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { Archive, Loader2, Truck, Gift, MessageCircle, Phone, X } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/context/ToastContext";
import { BRAND } from "@/config/brand";
import { INDIAN_STATES_AND_UTS } from "@/data/states";
import { MIN_ORDER_VALUE, deliveryMinMessage } from "@/data/policies";

interface VaultItem {
  id: string;
  name: string;
  variantName: string | null;
  image: string | null;
  quantity: number;
  price: number;
  mrp: number | null;
  isGift: boolean;
  status: "IN_VAULT" | "SHIPPING" | "DELIVERED";
  deliveryOrderId: string | null;
  createdAt: string;
}

interface Delivery {
  id: string;
  orderNumber: string;
  date: string;
  status: string;
  total: number;
  trackingUrl: string | null;
  trackingNumber: string | null;
  deliveredVaultItems: { id: string; name: string; quantity: number; isGift: boolean }[];
}

const inr = (n: number) => `₹${n.toLocaleString("en-IN")}`;
const dateLabel = (d: string) => new Date(d).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });

const STATUS_LABEL: Record<string, string> = {
  PENDING_PAYMENT: "Waiting for payment",
  CONFIRMED: "Requested",
  PROCESSING: "Being packed",
  SHIPPED: "On the way",
  DELIVERED: "Delivered",
  CANCELLED: "Cancelled",
};

const EMPTY_ADDRESS = { name: "", phone: "", address: "", city: "", state: "", pincode: "" };

function loadRazorpayScript(): Promise<boolean> {
  return new Promise((resolve) => {
    if ((window as any).Razorpay) return resolve(true);
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

export default function VaultPage() {
  const { user } = useAuth();
  const { showToast } = useToast();

  const [items, setItems] = useState<VaultItem[]>([]);
  const [deliveries, setDeliveries] = useState<Delivery[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [showForm, setShowForm] = useState(false);
  const [address, setAddress] = useState(EMPTY_ADDRESS);
  const [savedAddresses, setSavedAddresses] = useState<any[]>([]);
  const [quote, setQuote] = useState<{ fee: number; value: number; noFreeShipping?: boolean } | null>(null);
  const [quoting, setQuoting] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState("");

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/vault", { cache: "no-store" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to load your vault");
      setItems(data.items || []);
      setDeliveries(data.deliveries || []);
      setError("");
    } catch (e: any) {
      setError(e?.message || "Failed to load your vault");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const inVault = useMemo(() => items.filter((i) => i.status === "IN_VAULT"), [items]);
  const onTheWay = useMemo(() => items.filter((i) => i.status === "SHIPPING"), [items]);
  const delivered = useMemo(() => items.filter((i) => i.status === "DELIVERED"), [items]);
  const vaultValue = inVault.reduce((sum, i) => sum + (i.isGift ? 0 : i.price * i.quantity), 0);
  const selectedItems = inVault.filter((i) => selected.has(i.id));
  const selectedKey = selectedItems.map((i) => i.id).sort().join(",");
  // A delivery needs at least the minimum order value in items (free gifts count for nothing)
  const selectedValue = selectedItems.reduce((sum, i) => sum + (i.isGift ? 0 : i.price * i.quantity), 0);
  const belowMinimum = selectedItems.length > 0 && selectedValue < MIN_ORDER_VALUE;

  // Selection can only hold items that are still in the vault
  useEffect(() => {
    setSelected((prev) => {
      const ids = new Set(inVault.map((i) => i.id));
      const next = new Set(Array.from(prev).filter((id) => ids.has(id)));
      return next.size === prev.size ? prev : next;
    });
  }, [inVault]);

  const toggle = (id: string) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  const allSelected = inVault.length > 0 && selected.size === inVault.length;
  const toggleAll = () => setSelected(allSelected ? new Set() : new Set(inVault.map((i) => i.id)));

  const openForm = async () => {
    setShowForm(true);
    setFormError("");
    setAddress((a) => ({ ...a, name: a.name || user?.name || "", phone: a.phone || user?.phone || "" }));
    if (savedAddresses.length === 0) {
      try {
        const res = await fetch("/api/account/addresses");
        const data = await res.json();
        const list = data.addresses || [];
        setSavedAddresses(list);
        const def = list.find((a: any) => a.isDefault) || list[0];
        if (def) fillFromSaved(def);
      } catch {
        /* the form can be filled in by hand */
      }
    }
  };

  const fillFromSaved = (a: any) =>
    setAddress((prev) => ({
      name: a.name || prev.name || user?.name || "",
      phone: a.phone || prev.phone || user?.phone || "",
      address: a.address || "",
      city: a.city || "",
      state: a.state || "",
      pincode: a.pincode || "",
    }));

  // The exact delivery charge for the chosen items and place
  useEffect(() => {
    if (!showForm || selectedItems.length === 0 || !address.state) {
      setQuote(null);
      return;
    }
    let cancelled = false;
    setQuoting(true);
    const t = setTimeout(async () => {
      try {
        const res = await fetch("/api/vault/quote", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ itemIds: selectedKey.split(","), state: address.state, city: address.city }),
        });
        const data = await res.json();
        if (!cancelled) setQuote(res.ok ? { fee: data.fee, value: data.value, noFreeShipping: !!data.noFreeShipping } : null);
      } catch {
        if (!cancelled) setQuote(null);
      } finally {
        if (!cancelled) setQuoting(false);
      }
    }, 300);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showForm, selectedKey, address.state, address.city]);

  const payForDelivery = async (order: { id: string; orderNumber: string }) => {
    const releaseHold = () => {
      fetch("/api/payments/cancel", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderId: order.id }),
      }).catch(() => {});
    };

    if (!(await loadRazorpayScript())) {
      releaseHold();
      setFormError("Failed to load the payment gateway. Please check your connection and try again.");
      setSubmitting(false);
      return;
    }

    const rpRes = await fetch("/api/payments/create-order", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ orderId: order.id }),
    });
    const rp = await rpRes.json();
    if (!rp.success) {
      releaseHold();
      setFormError(rp.error || "Could not start the payment. Please try again.");
      setSubmitting(false);
      load();
      return;
    }

    const rzp = new (window as any).Razorpay({
      key: rp.keyId || process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID || "",
      amount: rp.amount,
      currency: rp.currency,
      name: "Treasure Trove",
      description: `Vault delivery #${rp.orderNumber}`,
      order_id: rp.razorpayOrderId,
      handler: async (response: any) => {
        try {
          const verifyRes = await fetch("/api/payments/verify", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              razorpay_order_id: response.razorpay_order_id,
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_signature: response.razorpay_signature,
              orderId: order.id,
            }),
          });
          const verify = await verifyRes.json();
          if (verify.success) {
            showToast("Delivery requested. We will ship your items soon.");
            setShowForm(false);
            setSelected(new Set());
          } else {
            setFormError(verify.error || verify.message || "Payment verification failed. If money was deducted, please contact us.");
          }
        } catch {
          setFormError("Payment verification failed. Please check My Orders or contact us.");
        } finally {
          setSubmitting(false);
          load();
        }
      },
      prefill: { name: address.name, email: user?.email, contact: address.phone },
      theme: { color: "#2b2b2b" },
      modal: {
        ondismiss: () => {
          releaseHold();
          setFormError("Payment cancelled. Your items are still in your vault. You can request the delivery again.");
          setSubmitting(false);
          load();
        },
      },
    });
    rzp.on("payment.failed", (response: any) => {
      setFormError(`Payment failed: ${response?.error?.description || "please try again"}`);
      setSubmitting(false);
    });
    rzp.open();
  };

  const requestDelivery = async (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedItems.length === 0) return;
    setSubmitting(true);
    setFormError("");
    try {
      const res = await fetch("/api/vault/delivery", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ itemIds: selectedItems.map((i) => i.id), address }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setFormError(data.error || "Could not request the delivery. Please try again.");
        setSubmitting(false);
        if (res.status === 409) load();
        return;
      }
      if (!data.requiresPayment) {
        showToast("Delivery requested. We will ship your items soon.");
        setShowForm(false);
        setSelected(new Set());
        setSubmitting(false);
        load();
        return;
      }
      await payForDelivery(data.order);
    } catch {
      setFormError("Something went wrong. Please try again.");
      setSubmitting(false);
    }
  };

  const input = "w-full p-3 border border-gray-300 bg-white text-sm focus:outline-none focus:border-[#2d2d2d]";
  const waLink = `https://wa.me/${BRAND.contact.phone.replace(/\D/g, "")}?text=${encodeURIComponent(
    `Hi, please deliver the items in my Treasure Trove vault. My account email is ${user?.email || ""}.`
  )}`;

  if (loading) {
    return (
      <div className="flex justify-center py-16">
        <Loader2 className="w-8 h-8 animate-spin text-brand-charcoal" />
      </div>
    );
  }

  return (
    <div className="max-w-4xl pb-28">
      <div className="mb-8">
        <h1 className="font-serif text-3xl text-brand-charcoal mb-2 flex items-center gap-3">
          <Archive className="w-7 h-7" /> My Vault
        </h1>
        <p className="text-gray-600 text-sm leading-relaxed">
          Pieces you have paid for are kept safe here. Keep adding whenever you like, then ask for delivery once and pay shipping just one time.
        </p>
      </div>

      {error && <p className="text-red-600 text-sm mb-6" role="alert">{error}</p>}

      {/* In the vault */}
      <section className="mb-10">
        <div className="flex flex-wrap items-baseline justify-between gap-2 mb-4">
          <h2 className="text-lg font-medium text-brand-charcoal">
            In your vault <span className="text-gray-400 font-normal text-sm">({(() => { const n = inVault.reduce((sum, i) => sum + i.quantity, 0); return `${n} item${n === 1 ? "" : "s"}`; })()} · {inr(vaultValue)})</span>
          </h2>
          {inVault.length > 0 && (
            <button type="button" onClick={toggleAll} className="text-sm underline underline-offset-4 text-gray-600 hover:text-brand-charcoal">
              {allSelected ? "Clear selection" : "Select all"}
            </button>
          )}
        </div>

        {inVault.length === 0 ? (
          <div className="text-center py-12 bg-brand-champagne/30 border border-brand-champagne">
            <Archive className="w-10 h-10 mx-auto text-brand-gold mb-3" />
            <p className="font-serif text-xl text-brand-charcoal mb-1">Your vault is empty</p>
            <p className="text-gray-500 text-sm mb-6">Choose &quot;Add to Vault&quot; on a product or at checkout to pay now and ship later.</p>
            <Link href="/shop" className="btn-primary inline-block">Browse the shop</Link>
          </div>
        ) : (
          <ul className="space-y-3">
            {inVault.map((i) => (
              <li key={i.id}>
                <label className={`flex items-center gap-4 p-4 border cursor-pointer transition-colors ${selected.has(i.id) ? "border-[#2d2d2d] bg-[#f5f0eb]/40" : "border-gray-200 bg-white hover:border-gray-400"}`}>
                  <input type="checkbox" checked={selected.has(i.id)} onChange={() => toggle(i.id)} className="w-5 h-5 accent-[#2d2d2d] flex-shrink-0" />
                  <div className="relative w-16 h-20 bg-gray-50 border border-gray-200 flex-shrink-0">
                    {i.image ? <Image src={i.image} alt={i.name} fill className="object-cover" /> : <Gift className="w-6 h-6 absolute inset-0 m-auto text-gray-300" />}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-brand-charcoal leading-snug line-clamp-2">{i.name}</p>
                    {i.variantName && <p className="text-xs text-gray-500">{i.variantName}</p>}
                    <p className="text-xs text-gray-500 mt-1">
                      Qty {i.quantity} · added {dateLabel(i.createdAt)}
                    </p>
                  </div>
                  <div className="text-right text-sm">
                    {i.isGift ? (
                      <span className="text-[10px] font-semibold uppercase tracking-wider bg-green-100 text-green-700 px-1.5 py-0.5 rounded">Free gift</span>
                    ) : (
                      <>
                        <p className="font-medium">{inr(i.price * i.quantity)}</p>
                        {i.mrp && i.mrp > i.price && <p className="text-xs text-gray-400 line-through">{inr(i.mrp * i.quantity)}</p>}
                      </>
                    )}
                  </div>
                </label>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* On the way */}
      {deliveries.filter((d) => d.status !== "CANCELLED" && d.status !== "DELIVERED").length > 0 && (
        <section className="mb-10">
          <h2 className="text-lg font-medium text-brand-charcoal mb-4 flex items-center gap-2">
            <Truck className="w-5 h-5" /> Deliveries in progress
          </h2>
          <ul className="space-y-3">
            {deliveries
              .filter((d) => d.status !== "CANCELLED" && d.status !== "DELIVERED")
              .map((d) => (
                <li key={d.id} className="bg-white border border-gray-200 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                    <Link href={`/account/orders/${d.id}`} className="font-medium text-brand-charcoal underline underline-offset-4">#{d.orderNumber}</Link>
                    <span className="text-xs font-medium px-2 py-1 rounded bg-blue-50 text-blue-700">{STATUS_LABEL[d.status] || d.status}</span>
                  </div>
                  <p className="text-sm text-gray-600">
                    {d.deliveredVaultItems.map((i) => `${i.name}${i.quantity > 1 ? ` × ${i.quantity}` : ""}`).join(", ") || "Items from your vault"}
                  </p>
                  <p className="text-xs text-gray-500 mt-1">
                    Requested {dateLabel(d.date)} · delivery charge {d.total === 0 ? "free" : inr(d.total)}
                  </p>
                  {d.status === "PENDING_PAYMENT" && (
                    <p className="text-xs text-amber-700 mt-2">Payment is not complete. If you closed the payment window, the items return to your vault shortly.</p>
                  )}
                  {d.trackingNumber && <TrackingCard trackingNumber={d.trackingNumber} />}
                  {!d.trackingNumber && d.trackingUrl && /^https?:\/\//i.test(d.trackingUrl) && (
                    <a href={d.trackingUrl} target="_blank" rel="noopener noreferrer" className="inline-block mt-2 text-sm underline underline-offset-4 text-brand-charcoal">Track your delivery</a>
                  )}
                </li>
              ))}
          </ul>
        </section>
      )}

      {/* Delivered */}
      {delivered.length > 0 && (
        <details className="mb-10 bg-white border border-gray-200">
          <summary className="cursor-pointer p-4 text-sm font-medium text-brand-charcoal">Delivered from your vault ({delivered.length})</summary>
          <ul className="divide-y divide-gray-100 px-4 pb-2">
            {delivered.map((i) => (
              <li key={i.id} className="py-2 text-sm text-gray-600 flex justify-between gap-4">
                <span>{i.name}{i.quantity > 1 ? ` × ${i.quantity}` : ""}</span>
                <span className="text-gray-400">{dateLabel(i.createdAt)}</span>
              </li>
            ))}
          </ul>
        </details>
      )}

      {/* Ask us instead */}
      <section className="bg-gray-50 border border-gray-200 p-5">
        <h2 className="font-medium text-brand-charcoal mb-1">Prefer us to arrange the delivery?</h2>
        <p className="text-sm text-gray-600 mb-4">
          You can also just message us and we will ship the items from your vault for you, then mark it delivered.
        </p>
        <div className="flex flex-wrap gap-3">
          <a href={waLink} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 px-4 py-2 border border-gray-300 text-sm hover:border-[#2d2d2d] bg-white">
            <MessageCircle className="w-4 h-4" /> WhatsApp us
          </a>
          <a href={`tel:${BRAND.contact.phone.replace(/\s/g, "")}`} className="inline-flex items-center gap-2 px-4 py-2 border border-gray-300 text-sm hover:border-[#2d2d2d] bg-white">
            <Phone className="w-4 h-4" /> {BRAND.contact.phone}
          </a>
        </div>
      </section>

      {/* Selection bar */}
      {selectedItems.length > 0 && !showForm && (
        <div className="fixed bottom-0 inset-x-0 z-40 bg-white border-t border-gray-200 shadow-[0_-4px_16px_rgba(0,0,0,0.06)]">
          <div className="max-w-4xl mx-auto px-4 py-3 flex items-center justify-between gap-4">
            <div className="text-sm text-gray-700">
              <p>
                <strong>{selectedItems.length}</strong> {selectedItems.length === 1 ? "item" : "items"} selected
              </p>
              {belowMinimum && <p className="text-xs text-amber-800">{deliveryMinMessage(selectedValue)}</p>}
            </div>
            <button type="button" onClick={openForm} disabled={belowMinimum} className="btn-primary flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed">
              <Truck className="w-4 h-4" /> Deliver selected
            </button>
          </div>
        </div>
      )}

      {/* Delivery form */}
      {showForm && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-end sm:items-center justify-center" role="dialog" aria-modal="true" aria-label="Request delivery">
          <form onSubmit={requestDelivery} className="bg-white w-full sm:max-w-lg max-h-[92vh] overflow-y-auto p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-serif text-2xl text-brand-charcoal">Deliver my items</h2>
              <button type="button" onClick={() => !submitting && setShowForm(false)} aria-label="Close" className="p-1 text-gray-500 hover:text-brand-charcoal">
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-sm text-gray-600 mb-4">
              {selectedItems.length} {selectedItems.length === 1 ? "item" : "items"} from your vault will be shipped to this address.
            </p>

            {savedAddresses.length > 0 && (
              <div className="mb-4">
                <label className="block text-xs text-gray-500 mb-1 font-medium">Use a saved address</label>
                <select
                  className={input}
                  defaultValue=""
                  onChange={(e) => {
                    const a = savedAddresses.find((x) => x.id === e.target.value);
                    if (a) fillFromSaved(a);
                  }}
                >
                  <option value="">Choose…</option>
                  {savedAddresses.map((a) => (
                    <option key={a.id} value={a.id}>{[a.address, a.city].filter(Boolean).join(", ")}</option>
                  ))}
                </select>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-4">
              <div>
                <label className="block text-xs text-gray-500 mb-1 font-medium">Name *</label>
                <input required className={input} value={address.name} onChange={(e) => setAddress({ ...address, name: e.target.value })} />
              </div>
              <div>
                <label className="block text-xs text-gray-500 mb-1 font-medium">Phone *</label>
                <input required type="tel" className={input} value={address.phone} onChange={(e) => setAddress({ ...address, phone: e.target.value })} />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs text-gray-500 mb-1 font-medium">Address *</label>
                <input required className={input} value={address.address} onChange={(e) => setAddress({ ...address, address: e.target.value })} />
              </div>
              <div>
                <label className="block text-xs text-gray-500 mb-1 font-medium">City *</label>
                <input required className={input} value={address.city} onChange={(e) => setAddress({ ...address, city: e.target.value })} />
              </div>
              <div>
                <label className="block text-xs text-gray-500 mb-1 font-medium">PIN code *</label>
                <input required inputMode="numeric" maxLength={6} className={input} value={address.pincode} onChange={(e) => setAddress({ ...address, pincode: e.target.value.replace(/\D/g, "") })} />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs text-gray-500 mb-1 font-medium">State *</label>
                <select required className={input} value={address.state} onChange={(e) => setAddress({ ...address, state: e.target.value })}>
                  <option value="">Select state</option>
                  {INDIAN_STATES_AND_UTS.map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="bg-[#f5f0eb] p-4 mb-4 text-sm">
              <div className="flex justify-between items-center">
                <span className="text-gray-700">Delivery charge{address.state ? ` to ${address.state}` : ""}</span>
                <span className="font-semibold text-brand-charcoal">
                  {quoting ? "…" : quote ? (quote.fee === 0 ? "FREE" : inr(quote.fee)) : address.state ? "—" : "Select your state"}
                </span>
              </div>
              <p className="text-xs text-gray-500 mt-1">The items are already paid for. You only pay the delivery charge.</p>
              {quote?.noFreeShipping && quote.fee > 0 && (
                <p className="text-xs text-gray-500 mt-1">
                  Free delivery doesn't apply because one or more of these items were added while free shipping was not on offer.
                </p>
              )}
            </div>

            {belowMinimum && <p className="text-amber-800 text-sm mb-3" role="alert">{deliveryMinMessage(selectedValue)}</p>}
            {formError && <p className="text-red-600 text-sm mb-3" role="alert">{formError}</p>}

            <button type="submit" disabled={submitting || quoting || !quote || belowMinimum} className="btn-primary w-full flex items-center justify-center gap-2 disabled:opacity-60">
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" /> Please wait…
                </>
              ) : quote && quote.fee === 0 ? (
                "Request free delivery"
              ) : (
                `Pay ${quote ? inr(quote.fee) : ""} & request delivery`
              )}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}

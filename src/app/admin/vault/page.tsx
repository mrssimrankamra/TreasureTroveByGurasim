"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Archive, Loader2, Search, Truck, X, ChevronDown, ChevronUp } from "lucide-react";
import { INDIAN_STATES_AND_UTS } from "@/data/states";
import { Pagination } from "@/components/admin/Pagination";
import { TrackingInput, EMPTY_TRACKING, trackingFromOrder, trackingPayload, trackingError, type TrackingValue } from "@/components/admin/TrackingInput";

interface VaultCustomer {
  id: string;
  name: string;
  email: string;
  phone: string;
  lastAddress: { name?: string; phone?: string; address?: string; city?: string; state?: string; pincode?: string } | null;
  items: { id: string; name: string; variantName: string | null; quantity: number; price: number; mrp: number | null; isGift: boolean; addedAt: string; orderNumber: string }[];
  value: number;
  lastAdded: string;
}

interface DeliveryRow {
  id: string;
  orderNumber: string;
  date: string;
  status: string;
  fee: number;
  trackingUrl: string | null;
  trackingNumber: string | null;
  customerName: string;
  customerEmail: string;
  address: { name?: string; phone?: string; address?: string; city?: string; state?: string; pincode?: string } | null;
  paymentMethod: string | null;
  paymentStatus: string | null;
  items: { name: string; variantName: string | null; quantity: number; isGift: boolean }[];
}

interface Stats {
  customers: number;
  itemsInVault: number;
  valueInVault: number;
  toShip: number;
  onTheWay: number;
  awaitingPayment: number;
}

const inr = (n: number) => `₹${n.toLocaleString("en-IN")}`;
const dateLabel = (d: string) => new Date(d).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });

const STATUS_STYLE: Record<string, { label: string; cls: string }> = {
  PENDING_PAYMENT: { label: "Awaiting payment", cls: "bg-amber-50 text-amber-800" },
  CONFIRMED: { label: "To ship", cls: "bg-yellow-50 text-yellow-800" },
  PROCESSING: { label: "Packing", cls: "bg-yellow-50 text-yellow-800" },
  SHIPPED: { label: "On the way", cls: "bg-blue-50 text-blue-700" },
  DELIVERED: { label: "Delivered", cls: "bg-green-50 text-green-700" },
  CANCELLED: { label: "Cancelled", cls: "bg-gray-100 text-gray-600" },
};

const FILTERS = [
  { key: "TO_SHIP", label: "To ship", match: (s: string) => s === "CONFIRMED" || s === "PROCESSING" },
  { key: "ON_THE_WAY", label: "On the way", match: (s: string) => s === "SHIPPED" },
  { key: "AWAITING", label: "Awaiting payment", match: (s: string) => s === "PENDING_PAYMENT" },
  { key: "DELIVERED", label: "Delivered", match: (s: string) => s === "DELIVERED" },
  { key: "CANCELLED", label: "Cancelled", match: (s: string) => s === "CANCELLED" },
  { key: "ALL", label: "All", match: () => true },
];

const PAGE_SIZE = 10;

const EMPTY_ADDRESS = { name: "", phone: "", address: "", city: "", state: "", pincode: "" };

export default function AdminVaultPage() {
  const [stats, setStats] = useState<Stats | null>(null);
  const [customers, setCustomers] = useState<VaultCustomer[]>([]);
  const [deliveries, setDeliveries] = useState<DeliveryRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState<string>("TO_SHIP");
  const [filterTouched, setFilterTouched] = useState(false);
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState<Set<string>>(new Set());
  const [deliveryPage, setDeliveryPage] = useState(1);
  const [customerPage, setCustomerPage] = useState(1);
  const [notice, setNotice] = useState<{ type: "ok" | "error"; text: string } | null>(null);

  // status updates
  const [busyId, setBusyId] = useState<string | null>(null);
  const [trackingFor, setTrackingFor] = useState<string | null>(null);
  const [tracking, setTracking] = useState<TrackingValue>(EMPTY_TRACKING);

  // arrange a delivery
  const [arrange, setArrange] = useState<VaultCustomer | null>(null);
  const [pick, setPick] = useState<Set<string>>(new Set());
  const [address, setAddress] = useState(EMPTY_ADDRESS);
  const [fee, setFee] = useState("");
  const [feeTouched, setFeeTouched] = useState(false);
  const [notifyCustomer, setNotifyCustomer] = useState(true);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/vault", { cache: "no-store" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to load the vault");
      setStats(data.stats);
      setCustomers(data.customers);
      setDeliveries(data.deliveries);
      setError("");
    } catch (e: any) {
      setError(e?.message || "Failed to load the vault");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  // Open on the list that needs attention, unless the admin already chose one
  useEffect(() => {
    if (filterTouched || !stats) return;
    setFilter(stats.toShip > 0 ? "TO_SHIP" : stats.onTheWay > 0 ? "ON_THE_WAY" : "ALL");
  }, [stats, filterTouched]);

  const shownDeliveries = useMemo(() => {
    const f = FILTERS.find((x) => x.key === filter) || FILTERS[FILTERS.length - 1];
    return deliveries.filter((d) => f.match(d.status));
  }, [deliveries, filter]);

  const shownCustomers = useMemo(() => {
    const q = query.trim().toLowerCase();
    return customers.filter((c) => !q || c.name.toLowerCase().includes(q) || c.email.toLowerCase().includes(q) || (c.phone || "").includes(q));
  }, [customers, query]);

  // a different list or search starts again at page 1
  useEffect(() => setDeliveryPage(1), [filter]);
  useEffect(() => setCustomerPage(1), [query]);

  // one page at a time (the page number is kept within range if the list gets shorter after a refresh)
  const dPage = Math.min(deliveryPage, Math.max(1, Math.ceil(shownDeliveries.length / PAGE_SIZE)));
  const cPage = Math.min(customerPage, Math.max(1, Math.ceil(shownCustomers.length / PAGE_SIZE)));
  const pagedDeliveries = shownDeliveries.slice((dPage - 1) * PAGE_SIZE, dPage * PAGE_SIZE);
  const pagedCustomers = shownCustomers.slice((cPage - 1) * PAGE_SIZE, cPage * PAGE_SIZE);

  const updateStatus = async (d: DeliveryRow, status: string, trackingToSend?: { trackingNumber: string; trackingUrl: string }) => {
    setBusyId(d.id);
    setNotice(null);
    try {
      const res = await fetch(`/api/admin/orders/${d.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status, notifyCustomer: true, ...(trackingToSend ?? {}) }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setNotice({ type: "error", text: data.error || "Could not update the delivery" });
        return;
      }
      setNotice({
        type: "ok",
        text: `Delivery #${d.orderNumber} marked ${STATUS_STYLE[status]?.label.toLowerCase() || status.toLowerCase()}.${data.emailSent === true ? " The customer was emailed." : ""}`,
      });
      setTrackingFor(null);
      setTracking(EMPTY_TRACKING);
      await load();
    } catch {
      setNotice({ type: "error", text: "Network error. Please try again." });
    } finally {
      setBusyId(null);
    }
  };

  const toggleOpen = (id: string) =>
    setOpen((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const startArrange = (c: VaultCustomer) => {
    const a = c.lastAddress;
    setArrange(c);
    setPick(new Set(c.items.map((i) => i.id)));
    setAddress({
      name: a?.name || c.name || "",
      phone: a?.phone || c.phone || "",
      address: a?.address || "",
      city: a?.city || "",
      state: a?.state || "",
      pincode: a?.pincode || "",
    });
    setFee("");
    setFeeTouched(false);
    setNotifyCustomer(true);
    setFormError("");
  };

  // Pre-fill the charge the website would ask for, until the admin types their own
  const pickKey = Array.from(pick).sort().join(",");
  useEffect(() => {
    if (!arrange || feeTouched || pick.size === 0 || !address.state) return;
    let cancelled = false;
    const t = setTimeout(async () => {
      try {
        const qs = new URLSearchParams({ userId: arrange.id, itemIds: pickKey, state: address.state, city: address.city });
        const res = await fetch(`/api/admin/vault/deliveries?${qs.toString()}`);
        const data = await res.json();
        if (!cancelled && res.ok && typeof data.fee === "number") setFee(String(data.fee));
      } catch {
        /* the admin can type the charge */
      }
    }, 300);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [arrange, pickKey, address.state, address.city, feeTouched]);

  const submitArrange = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!arrange) return;
    if (!/^\d+$/.test(fee.trim())) {
      setFormError("Enter the delivery charge in whole rupees (0 if there is none).");
      return;
    }
    setSaving(true);
    setFormError("");
    try {
      const res = await fetch("/api/admin/vault/deliveries", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: arrange.id, itemIds: Array.from(pick), address, fee: Number(fee), notifyCustomer }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        setFormError(data.error || "Could not create the delivery");
        if (res.status === 409) load();
        return;
      }
      setNotice({ type: "ok", text: `Delivery #${data.order.orderNumber} created for ${arrange.name}. It now shows under "To ship".` });
      setArrange(null);
      setFilter("TO_SHIP");
      setFilterTouched(true);
      await load();
    } catch {
      setFormError("Network error. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[40vh]">
        <Loader2 className="w-8 h-8 animate-spin text-gray-400" />
      </div>
    );
  }

  const card = "bg-white rounded-lg border border-gray-200 shadow-sm";
  const input = "w-full px-3 py-2 border border-gray-300 rounded-md text-sm focus:outline-none focus:border-gray-900";

  return (
    <div className="max-w-6xl mx-auto space-y-8 pb-16">
      <div>
        <h1 className="text-2xl font-semibold text-gray-900 flex items-center gap-2">
          <Archive className="w-6 h-6 text-gray-500" /> Vault
        </h1>
        <p className="text-gray-500 mt-1">
          Pieces customers have paid for and are keeping with you until they ask for delivery. Stock is already deducted for them. Customers can request delivery
          on the website (they pay the delivery charge there), or you can arrange it for them below.
        </p>
      </div>

      {error && <p className="text-red-600 text-sm" role="alert">{error}</p>}
      {notice && (
        <p className={`text-sm px-4 py-3 rounded-md border ${notice.type === "ok" ? "bg-green-50 border-green-200 text-green-800" : "bg-red-50 border-red-200 text-red-700"}`} role={notice.type === "error" ? "alert" : "status"}>
          {notice.text}
        </p>
      )}

      {stats && (
        <div className="grid grid-cols-2 lg:grid-cols-6 gap-3">
          {[
            { label: "Customers with a vault", value: stats.customers },
            { label: "Items in vaults", value: stats.itemsInVault },
            { label: "Value in vaults", value: inr(stats.valueInVault) },
            { label: "Deliveries to ship", value: stats.toShip, hot: stats.toShip > 0 },
            { label: "On the way", value: stats.onTheWay },
            { label: "Awaiting payment", value: stats.awaitingPayment },
          ].map((s) => (
            <div key={s.label} className={`${card} p-4 ${s.hot ? "ring-2 ring-amber-300" : ""}`}>
              <p className="text-xs text-gray-500">{s.label}</p>
              <p className="text-xl font-semibold text-gray-900 mt-1">{s.value}</p>
            </div>
          ))}
        </div>
      )}

      {/* Delivery requests */}
      <section>
        <h2 className="text-lg font-medium text-gray-900 mb-3 flex items-center gap-2">
          <Truck className="w-5 h-5 text-gray-500" /> Delivery requests
        </h2>
        <div className="flex flex-wrap gap-2 mb-4">
          {FILTERS.map((f) => {
            const n = deliveries.filter((d) => f.match(d.status)).length;
            return (
              <button
                key={f.key}
                onClick={() => {
                  setFilter(f.key);
                  setFilterTouched(true);
                }}
                className={`px-3 py-1.5 text-xs rounded-full border transition-colors ${filter === f.key ? "bg-gray-900 text-white border-gray-900" : "bg-white text-gray-600 border-gray-300 hover:border-gray-500"}`}
              >
                {f.label} <span className="opacity-70">({n})</span>
              </button>
            );
          })}
        </div>

        {shownDeliveries.length === 0 ? (
          <div className={`${card} p-8 text-center text-sm text-gray-500`}>No deliveries here.</div>
        ) : (
          <ul className="space-y-3">
            {pagedDeliveries.map((d) => {
              const st = STATUS_STYLE[d.status] || { label: d.status, cls: "bg-gray-100 text-gray-600" };
              const busy = busyId === d.id;
              const canShip = d.status === "CONFIRMED" || d.status === "PROCESSING";
              const canDeliver = canShip || d.status === "SHIPPED";
              const canCancel = d.status !== "CANCELLED" && d.status !== "DELIVERED";
              return (
                <li key={d.id} className={`${card} p-4`}>
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <Link href={`/admin/orders/${d.id}`} className="font-medium text-gray-900 hover:underline">#{d.orderNumber}</Link>
                        <span className={`text-xs font-medium px-2 py-0.5 rounded ${st.cls}`}>{st.label}</span>
                        <span className="text-xs text-gray-400">{dateLabel(d.date)}</span>
                      </div>
                      <p className="text-sm text-gray-800 mt-1">
                        {d.customerName} <span className="text-gray-400">· {d.customerEmail}</span>
                      </p>
                      <p className="text-sm text-gray-600 mt-1">
                        {d.items.map((i) => `${i.name}${i.variantName ? ` (${i.variantName})` : ""}${i.quantity > 1 ? ` × ${i.quantity}` : ""}`).join(", ") || "Items from the vault"}
                      </p>
                      {d.address && (
                        <p className="text-xs text-gray-500 mt-1">
                          Ship to: {[d.address.name, d.address.address, d.address.city, d.address.state, d.address.pincode].filter(Boolean).join(", ")}
                          {d.address.phone ? ` · ${d.address.phone}` : ""}
                        </p>
                      )}
                      <p className="text-xs text-gray-500 mt-1">
                        Delivery charge: {d.fee === 0 ? "none" : inr(d.fee)}
                        {d.paymentMethod === "online" && ` · ${d.paymentStatus === "CAPTURED" ? "paid online" : "not paid yet"}`}
                        {d.paymentMethod === "manual" && " · arranged by you, settled outside the website"}
                        {d.paymentMethod === "free" && " · free delivery"}
                      </p>
                      {d.trackingNumber && (
                        <p className="text-xs text-gray-600 mt-1">Tracking number: <span className="font-mono font-semibold tracking-wider">{d.trackingNumber}</span></p>
                      )}
                      {!d.trackingNumber && d.trackingUrl && (
                        <a href={d.trackingUrl} target="_blank" rel="noopener noreferrer" className="text-xs underline text-blue-700">Tracking link</a>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {canShip && (
                        <button
                          disabled={busy}
                          onClick={() => {
                            setTrackingFor(trackingFor === d.id ? null : d.id);
                            setTracking(trackingFromOrder(d));
                          }}
                          className="px-3 py-1.5 text-xs font-medium border border-gray-300 rounded-md hover:bg-gray-50 disabled:opacity-50"
                        >
                          Mark shipped
                        </button>
                      )}
                      {canDeliver && (
                        <button
                          disabled={busy}
                          onClick={() => updateStatus(d, "DELIVERED")}
                          className="px-3 py-1.5 text-xs font-medium bg-gray-900 text-white rounded-md hover:bg-gray-800 disabled:opacity-50 flex items-center gap-1.5"
                        >
                          {busy && <Loader2 className="w-3 h-3 animate-spin" />} Mark delivered
                        </button>
                      )}
                      {canCancel && (
                        <button
                          disabled={busy}
                          onClick={() => {
                            if (confirm(`Cancel delivery #${d.orderNumber}? The items go back into the customer's vault.${d.paymentMethod === "online" && d.paymentStatus === "CAPTURED" ? " The delivery charge they paid is not refunded automatically; refund it from the order page if needed." : ""}`)) updateStatus(d, "CANCELLED");
                          }}
                          className="px-3 py-1.5 text-xs font-medium text-red-600 border border-red-200 rounded-md hover:bg-red-50 disabled:opacity-50"
                        >
                          Cancel
                        </button>
                      )}
                    </div>
                  </div>

                  {trackingFor === d.id && (
                    <div className="mt-3 space-y-3">
                      <TrackingInput value={tracking} onChange={setTracking} disabled={busy} />
                      <button
                        disabled={busy}
                        onClick={() => {
                          const problem = trackingError(tracking);
                          if (problem) {
                            setNotice({ type: "error", text: problem });
                            return;
                          }
                          updateStatus(d, "SHIPPED", trackingPayload(tracking));
                        }}
                        className="px-4 py-2 text-sm font-medium bg-gray-900 text-white rounded-md hover:bg-gray-800 disabled:opacity-50 whitespace-nowrap"
                      >
                        Save & mark shipped
                      </button>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
        {shownDeliveries.length > 0 && (
          <div className={`${card} mt-3 overflow-hidden`}>
            <Pagination page={dPage} pageSize={PAGE_SIZE} total={shownDeliveries.length} noun="deliveries" onPage={setDeliveryPage} />
          </div>
        )}
      </section>

      {/* Customers' vaults */}
      <section>
        <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
          <h2 className="text-lg font-medium text-gray-900">Customers&apos; vaults</h2>
          <div className="relative w-full sm:w-72">
            <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search name, email or phone…" className={`${input} pl-9`} />
          </div>
        </div>

        {shownCustomers.length === 0 ? (
          <div className={`${card} p-8 text-center text-sm text-gray-500`}>
            {customers.length === 0 ? "No customer has anything in their vault yet." : `Nobody matches “${query}”.`}
          </div>
        ) : (
          <ul className="space-y-3">
            {pagedCustomers.map((c) => {
              const isOpen = open.has(c.id);
              return (
                <li key={c.id} className={card}>
                  <div className="p-4 flex flex-wrap items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-medium text-gray-900">{c.name}</p>
                      <p className="text-xs text-gray-500">
                        {c.email}
                        {c.phone ? ` · ${c.phone}` : ""}
                      </p>
                      <p className="text-sm text-gray-700 mt-1">
                        {(() => { const n = c.items.reduce((sum, i) => sum + i.quantity, 0); return `${n} item${n === 1 ? "" : "s"}`; })()} · {inr(c.value)} · last added {dateLabel(c.lastAdded)}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button onClick={() => toggleOpen(c.id)} className="px-3 py-1.5 text-xs font-medium border border-gray-300 rounded-md hover:bg-gray-50 flex items-center gap-1">
                        {isOpen ? <>Hide items <ChevronUp className="w-3 h-3" /></> : <>View items <ChevronDown className="w-3 h-3" /></>}
                      </button>
                      <button onClick={() => startArrange(c)} className="px-3 py-1.5 text-xs font-medium bg-gray-900 text-white rounded-md hover:bg-gray-800 flex items-center gap-1.5">
                        <Truck className="w-3.5 h-3.5" /> Arrange delivery
                      </button>
                    </div>
                  </div>
                  {isOpen && (
                    <ul className="border-t border-gray-100 divide-y divide-gray-100">
                      {c.items.map((i) => (
                        <li key={i.id} className="px-4 py-2.5 flex flex-wrap justify-between gap-2 text-sm">
                          <span className="text-gray-800">
                            {i.name}
                            {i.variantName ? ` (${i.variantName})` : ""}
                            {i.quantity > 1 ? ` × ${i.quantity}` : ""}
                            {i.isGift && <span className="ml-2 text-[10px] font-semibold uppercase bg-green-100 text-green-700 px-1.5 py-0.5 rounded">Free gift</span>}
                          </span>
                          <span className="text-gray-500 text-xs">
                            {i.isGift ? "FREE" : inr(i.price * i.quantity)} · order {i.orderNumber} · {dateLabel(i.addedAt)}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </li>
              );
            })}
          </ul>
        )}
        {shownCustomers.length > 0 && (
          <div className={`${card} mt-3 overflow-hidden`}>
            <Pagination page={cPage} pageSize={PAGE_SIZE} total={shownCustomers.length} noun="customers" onPage={setCustomerPage} />
          </div>
        )}
      </section>

      {/* Arrange a delivery */}
      {arrange && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-end sm:items-center justify-center p-0 sm:p-4" role="dialog" aria-modal="true" aria-label="Arrange a delivery">
          <form onSubmit={submitArrange} className="bg-white w-full sm:max-w-xl max-h-[92vh] overflow-y-auto rounded-t-xl sm:rounded-xl p-6 space-y-4">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="text-lg font-semibold text-gray-900">Arrange a delivery</h2>
                <p className="text-sm text-gray-500">For {arrange.name} ({arrange.email})</p>
              </div>
              <button type="button" onClick={() => !saving && setArrange(null)} aria-label="Close" className="p-1 text-gray-500 hover:text-gray-900">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div>
              <p className="text-sm font-medium text-gray-700 mb-2">Items to ship</p>
              <ul className="border border-gray-200 rounded-md divide-y divide-gray-100 max-h-48 overflow-y-auto">
                {arrange.items.map((i) => (
                  <li key={i.id}>
                    <label className="flex items-center gap-3 px-3 py-2 text-sm cursor-pointer">
                      <input
                        type="checkbox"
                        checked={pick.has(i.id)}
                        onChange={() =>
                          setPick((prev) => {
                            const next = new Set(prev);
                            if (next.has(i.id)) next.delete(i.id);
                            else next.add(i.id);
                            return next;
                          })
                        }
                        className="w-4 h-4"
                      />
                      <span className="flex-1">
                        {i.name}
                        {i.variantName ? ` (${i.variantName})` : ""}
                        {i.quantity > 1 ? ` × ${i.quantity}` : ""}
                      </span>
                      <span className="text-xs text-gray-500">{i.isGift ? "FREE" : inr(i.price * i.quantity)}</span>
                    </label>
                  </li>
                ))}
              </ul>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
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

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Delivery charge (₹)</label>
              <input
                required
                inputMode="numeric"
                value={fee}
                onChange={(e) => {
                  setFee(e.target.value.replace(/\D/g, ""));
                  setFeeTouched(true);
                }}
                className={`${input} w-40`}
                aria-label="Delivery charge"
              />
              <p className="text-xs text-gray-500 mt-1">
                Pre-filled with the website charge for that state and city (see the Shipping page). Change it, or enter 0 for no charge. Collect it from the customer yourself; nothing is charged online.
              </p>
            </div>

            <label className="flex items-center gap-2 text-sm text-gray-700">
              <input type="checkbox" checked={notifyCustomer} onChange={(e) => setNotifyCustomer(e.target.checked)} className="w-4 h-4" />
              Email the customer that their delivery was arranged
            </label>

            {formError && <p className="text-red-600 text-sm" role="alert">{formError}</p>}

            <div className="flex justify-end gap-3 pt-2">
              <button type="button" onClick={() => !saving && setArrange(null)} className="px-4 py-2 text-sm border border-gray-300 rounded-md hover:bg-gray-50">Cancel</button>
              <button type="submit" disabled={saving || pick.size === 0} className="px-5 py-2 text-sm font-medium bg-gray-900 text-white rounded-md hover:bg-gray-800 disabled:opacity-50 flex items-center gap-2">
                {saving && <Loader2 className="w-4 h-4 animate-spin" />} Create delivery
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

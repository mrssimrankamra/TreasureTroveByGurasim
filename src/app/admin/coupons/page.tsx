"use client";

import { useState, useEffect } from "react";
import { Plus, Tag, Loader2, X, Trash2, Pencil, Pause, Play, Shuffle } from "lucide-react";
import { couponBannerText, BANNER_TEXT_MAX } from "@/lib/banner-text";

type CouponType = "PERCENTAGE" | "FLAT" | "FREE_SHIPPING";

interface CouponRow {
  id: string;
  code: string;
  type: CouponType;
  discount: number;
  appliesOn: "CART_VALUE" | "MRP";
  description: string | null;
  isActive: boolean;
  showInBanner: boolean;
  bannerText: string | null;
  enablesCod: boolean;
  autoApply: boolean;
  status: "Active" | "Scheduled" | "Expired" | "Used up" | "Paused";
  startsAt: string | null;
  expiry: string | null;
  minOrderValue: number | null;
  minItems: number | null;
  maxDiscount: number | null;
  usageLimit: number | null;
  perUserLimit: number | null;
  usedCount: number;
  firstOrderOnly: boolean;
  categoryIds: string[];
  categoryNames: string[];
}

interface CouponForm {
  code: string;
  type: CouponType;
  discount: string;
  appliesOn: "CART_VALUE" | "MRP";
  startsAt: string; // datetime-local value, in the browser's time zone
  expiry: string;
  minOrderValue: string;
  minItems: string;
  maxDiscount: string;
  usageLimit: string;
  perUserLimit: string;
  firstOrderOnly: boolean;
  categoryIds: string[];
  description: string;
  isActive: boolean;
  showInBanner: boolean;
  bannerText: string;
  enablesCod: boolean;
  autoApply: boolean;
}

const EMPTY_FORM: CouponForm = {
  code: "",
  type: "PERCENTAGE",
  discount: "",
  appliesOn: "CART_VALUE",
  startsAt: "",
  expiry: "",
  minOrderValue: "",
  minItems: "",
  maxDiscount: "",
  usageLimit: "",
  perUserLimit: "",
  firstOrderOnly: false,
  categoryIds: [],
  description: "",
  isActive: true,
  showInBanner: false,
  bannerText: "",
  enablesCod: false,
  autoApply: false,
};

const pad = (n: number) => String(n).padStart(2, "0");
// ISO (UTC) → value for <input type="datetime-local"> in the viewer's own time zone
const toLocalInput = (iso: string | null) => {
  if (!iso) return "";
  const d = new Date(iso);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};
const fromLocalInput = (value: string) => (value ? new Date(value).toISOString() : null);
const num = (value: string) => (value.trim() === "" ? null : Number(value));
const formatWhen = (iso: string) =>
  new Date(iso).toLocaleString("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit", hour12: true });
const inr = (n: number) => `₹${n.toLocaleString("en-IN")}`;

const STATUS_STYLES: Record<CouponRow["status"], string> = {
  Active: "bg-green-100 text-green-800",
  Scheduled: "bg-blue-100 text-blue-800",
  Expired: "bg-gray-100 text-gray-600",
  "Used up": "bg-gray-100 text-gray-600",
  Paused: "bg-amber-100 text-amber-800",
};

function offerLabel(c: CouponRow) {
  if (c.type === "FREE_SHIPPING") return "Free shipping";
  if (c.type === "FLAT") return `${inr(c.discount)} off`;
  return `${c.discount}% off${c.maxDiscount ? ` (up to ${inr(c.maxDiscount)})` : ""}`;
}

function ruleChips(c: CouponRow) {
  const chips: string[] = [];
  if (c.minOrderValue) chips.push(`Min order ${inr(c.minOrderValue)}`);
  if (c.minItems) chips.push(`Min ${c.minItems} item${c.minItems === 1 ? "" : "s"}`);
  if (c.categoryNames.length > 0) chips.push(`Only: ${c.categoryNames.join(", ")}`);
  if (c.autoApply) chips.push("Applied automatically");
  if (c.enablesCod) chips.push("Allows cash on delivery");
  if (c.firstOrderOnly) chips.push("First order only");
  if (c.perUserLimit) chips.push(`${c.perUserLimit}× per customer`);
  if (c.type === "PERCENTAGE" && c.appliesOn === "MRP") chips.push("On MRP");
  return chips;
}

function Switch({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <label className="flex items-center gap-2.5 cursor-pointer select-none">
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        onClick={() => onChange(!checked)}
        className={`relative inline-flex h-5 w-9 flex-shrink-0 items-center rounded-full transition-colors ${checked ? "bg-green-600" : "bg-gray-300"}`}
      >
        <span className={`inline-block h-4 w-4 rounded-full bg-white shadow transition-transform ${checked ? "translate-x-4" : "translate-x-0.5"}`} />
      </button>
      <span className="text-sm text-gray-700">{label}</span>
    </label>
  );
}

const inputClass =
  "w-full border border-gray-300 rounded-md p-2 text-sm focus:ring-2 focus:ring-gray-200 focus:border-brand-charcoal outline-none";
const labelClass = "block text-sm font-medium text-gray-700 mb-1";
const hintClass = "text-xs text-gray-400 mt-1";

export default function CouponsPage() {
  const [coupons, setCoupons] = useState<CouponRow[]>([]);
  const [categories, setCategories] = useState<{ id: string; name: string }[]>([]);
  const [loading, setLoading] = useState(true);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<CouponForm>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");

  const [promoFirstOrder, setPromoFirstOrder] = useState("10");
  const [promoFreeShipping, setPromoFreeShipping] = useState("1499");
  // Each built-in offer: active (applies at checkout) and shown in the announcement bar
  const [promoFirstEnabled, setPromoFirstEnabled] = useState(true);
  const [promoFirstBanner, setPromoFirstBanner] = useState(true);
  const [promoShipEnabled, setPromoShipEnabled] = useState(true);
  const [promoShipBanner, setPromoShipBanner] = useState(true);
  const [savingPromo, setSavingPromo] = useState(false);

  const fetchData = async () => {
    try {
      const [couponsRes, settingsRes, categoriesRes] = await Promise.all([
        fetch("/api/admin/coupons"),
        fetch("/api/admin/settings"),
        fetch("/api/categories?fresh=1", { cache: "no-store" }),
      ]);

      const couponsData = await couponsRes.json();
      if (couponsData.coupons) setCoupons(couponsData.coupons);

      const settingsData = await settingsRes.json();
      const s = settingsData.settings || {};
      if (s.promo_first_order_discount) setPromoFirstOrder(s.promo_first_order_discount);
      if (s.promo_free_shipping_threshold) setPromoFreeShipping(s.promo_free_shipping_threshold);
      setPromoFirstEnabled(s.promo_first_order_enabled !== "false");
      setPromoFirstBanner(s.promo_first_order_banner !== "false");
      setPromoShipEnabled(s.promo_free_shipping_enabled !== "false");
      setPromoShipBanner(s.promo_free_shipping_banner !== "false");

      const cats = await categoriesRes.json();
      if (Array.isArray(cats)) setCategories(cats.map((c: any) => ({ id: c.id, name: c.name })));
    } catch (error) {
      console.error("Failed to load data", error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleSavePromo = async () => {
    setSavingPromo(true);
    try {
      await fetch("/api/admin/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          settings: {
            promo_first_order_discount: promoFirstOrder,
            promo_free_shipping_threshold: promoFreeShipping,
            promo_first_order_enabled: String(promoFirstEnabled),
            promo_first_order_banner: String(promoFirstBanner),
            promo_free_shipping_enabled: String(promoShipEnabled),
            promo_free_shipping_banner: String(promoShipBanner),
          },
        }),
      });
      alert("Promo settings saved");
    } catch (error) {
      alert("Failed to save promo settings");
    } finally {
      setSavingPromo(false);
    }
  };

  const openCreate = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setFormError("");
    setIsModalOpen(true);
  };

  const openEdit = (c: CouponRow) => {
    setEditingId(c.id);
    setForm({
      code: c.code,
      type: c.type,
      discount: c.type === "FREE_SHIPPING" ? "" : String(c.discount),
      appliesOn: c.appliesOn,
      startsAt: toLocalInput(c.startsAt),
      expiry: toLocalInput(c.expiry),
      minOrderValue: c.minOrderValue ? String(c.minOrderValue) : "",
      minItems: c.minItems ? String(c.minItems) : "",
      maxDiscount: c.maxDiscount ? String(c.maxDiscount) : "",
      usageLimit: c.usageLimit ? String(c.usageLimit) : "",
      perUserLimit: c.perUserLimit ? String(c.perUserLimit) : "",
      firstOrderOnly: c.firstOrderOnly,
      categoryIds: c.categoryIds,
      description: c.description || "",
      isActive: c.isActive,
      showInBanner: c.showInBanner,
      bannerText: c.bannerText || "",
      enablesCod: c.enablesCod,
      autoApply: c.autoApply,
    });
    setFormError("");
    setIsModalOpen(true);
  };

  const set = <K extends keyof CouponForm>(key: K, value: CouponForm[K]) => setForm((f) => ({ ...f, [key]: value }));

  const generateCode = () => {
    const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    let suffix = "";
    for (let i = 0; i < 5; i++) suffix += chars[Math.floor(Math.random() * chars.length)];
    set("code", `GURA${suffix}`);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError("");
    setSaving(true);
    try {
      const body = {
        code: form.code,
        type: form.type,
        discount: form.type === "FREE_SHIPPING" ? 0 : Number(form.discount || 0),
        appliesOn: form.appliesOn,
        startsAt: fromLocalInput(form.startsAt),
        expiry: fromLocalInput(form.expiry),
        minOrderValue: num(form.minOrderValue),
        minItems: num(form.minItems),
        maxDiscount: form.type === "PERCENTAGE" ? num(form.maxDiscount) : null,
        usageLimit: num(form.usageLimit),
        perUserLimit: num(form.perUserLimit),
        firstOrderOnly: form.firstOrderOnly,
        categoryIds: form.categoryIds,
        description: form.description,
        isActive: form.isActive,
        showInBanner: form.showInBanner,
        bannerText: form.bannerText,
        enablesCod: form.enablesCod,
        autoApply: form.autoApply,
      };
      const res = await fetch(editingId ? `/api/admin/coupons/${editingId}` : "/api/admin/coupons", {
        method: editingId ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setFormError(data.error || "Could not save the coupon");
        return;
      }
      setIsModalOpen(false);
      fetchData();
    } catch {
      setFormError("Network error. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteCoupon = async (c: CouponRow) => {
    if (!confirm(`Delete coupon ${c.code}? This cannot be undone.`)) return;
    try {
      const res = await fetch(`/api/admin/coupons/${c.id}`, { method: "DELETE" });
      if (!res.ok) throw new Error();
      setCoupons((prev) => prev.filter((x) => x.id !== c.id));
    } catch {
      alert("Failed to delete coupon");
    }
  };

  const toggleActive = async (c: CouponRow) => {
    try {
      const res = await fetch(`/api/admin/coupons/${c.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: !c.isActive }),
      });
      if (!res.ok) throw new Error();
      fetchData();
    } catch {
      alert("Failed to update coupon");
    }
  };

  const toggleCategory = (id: string) =>
    set("categoryIds", form.categoryIds.includes(id) ? form.categoryIds.filter((x) => x !== id) : [...form.categoryIds, id]);

  if (loading) {
    return (
      <div className="flex justify-center items-center h-64">
        <Loader2 className="w-8 h-8 animate-spin text-gray-900" />
      </div>
    );
  }

  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;

  return (
    <div className="max-w-7xl mx-auto space-y-6 relative">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-gray-900">Coupons</h1>
          <p className="text-gray-500 mt-1">Create and manage discount codes.</p>
        </div>
        <button
          onClick={openCreate}
          className="bg-gray-900 text-white hover:bg-gray-800 transition-colors rounded-md text-sm font-medium px-4 py-2 flex items-center gap-2"
        >
          <Plus className="w-4 h-4" /> Create Coupon
        </button>
      </div>

      <div className="bg-white border border-gray-200 rounded-xl p-6">
        <h2 className="text-lg font-semibold text-gray-900 mb-1">Built-in offers &amp; announcement bar</h2>
        <p className="text-sm text-gray-500 mb-5">
          These two offers apply automatically, with no code. <strong>Active</strong> decides whether the offer applies at checkout; <strong>Show in announcement bar</strong>
          decides whether the rotating bar at the top of the store advertises it. Coupons and free gifts have their own &ldquo;Show in the announcement bar&rdquo; option.
        </p>

        <div className="space-y-5 max-w-3xl">
          {/* First order discount */}
          <div className={`border rounded-lg p-4 ${promoFirstEnabled ? "border-gray-200" : "border-gray-200 bg-gray-50"}`}>
            <div className="flex flex-col md:flex-row md:items-end gap-4 md:gap-8">
              <div className="md:w-56">
                <label className="block text-xs font-medium text-gray-700 mb-1">First Order Discount (%)</label>
                <input
                  type="number"
                  min="1"
                  max="100"
                  value={promoFirstOrder}
                  onChange={(e) => setPromoFirstOrder(e.target.value)}
                  disabled={!promoFirstEnabled}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm disabled:bg-gray-100 disabled:text-gray-400"
                />
              </div>
              <div className="flex flex-col sm:flex-row gap-3 sm:gap-8">
                <Switch checked={promoFirstEnabled} onChange={setPromoFirstEnabled} label="Active" />
                <div className={promoFirstEnabled ? "" : "opacity-40 pointer-events-none"}>
                  <Switch checked={promoFirstBanner} onChange={setPromoFirstBanner} label="Show in announcement bar" />
                </div>
              </div>
            </div>
            <p className="text-[11px] text-gray-400 mt-2">
              {promoFirstEnabled
                ? "Applied automatically at checkout to a customer's first order."
                : "Switched off: no first-order discount is given and it isn't advertised."}
            </p>
          </div>

          {/* Free shipping */}
          <div className={`border rounded-lg p-4 ${promoShipEnabled ? "border-gray-200" : "border-gray-200 bg-gray-50"}`}>
            <div className="flex flex-col md:flex-row md:items-end gap-4 md:gap-8">
              <div className="md:w-56">
                <label className="block text-xs font-medium text-gray-700 mb-1">Free Shipping Threshold (₹)</label>
                <input
                  type="number"
                  min="0"
                  value={promoFreeShipping}
                  onChange={(e) => setPromoFreeShipping(e.target.value)}
                  disabled={!promoShipEnabled}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm disabled:bg-gray-100 disabled:text-gray-400"
                />
              </div>
              <div className="flex flex-col sm:flex-row gap-3 sm:gap-8">
                <Switch checked={promoShipEnabled} onChange={setPromoShipEnabled} label="Active" />
                <div className={promoShipEnabled ? "" : "opacity-40 pointer-events-none"}>
                  <Switch checked={promoShipBanner} onChange={setPromoShipBanner} label="Show in announcement bar" />
                </div>
              </div>
            </div>
            <p className="text-[11px] text-gray-400 mt-2">
              {promoShipEnabled
                ? "Orders above this value get free shipping. Enter 0 to make shipping free on every order."
                : "Switched off: every order pays the shipping charge of its state (set on the Shipping page) and free shipping isn't advertised."}
            </p>
          </div>
        </div>

        <div className="mt-5 flex justify-end">
          <button
            onClick={handleSavePromo}
            disabled={savingPromo}
            className="bg-gray-900 text-white hover:bg-gray-800 transition-colors rounded-md text-sm font-medium px-4 py-2 flex items-center gap-2"
          >
            {savingPromo ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
            Save Settings
          </button>
        </div>
      </div>

      <div className="bg-white rounded-lg border border-gray-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="text-xs text-gray-500 uppercase bg-gray-50 border-b border-gray-200">
              <tr>
                <th className="px-5 py-4 font-medium">Code</th>
                <th className="px-5 py-4 font-medium">Offer</th>
                <th className="px-5 py-4 font-medium">Conditions</th>
                <th className="px-5 py-4 font-medium">Valid</th>
                <th className="px-5 py-4 font-medium">Used</th>
                <th className="px-5 py-4 font-medium">Status</th>
                <th className="px-5 py-4 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {coupons.map((c) => {
                const chips = ruleChips(c);
                return (
                  <tr key={c.id} className="hover:bg-gray-50 transition-colors align-top">
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-2 font-mono font-medium text-brand-charcoal bg-gray-100 px-2 py-1 rounded w-fit">
                        <Tag className="w-3 h-3" />
                        {c.code}
                      </div>
                      {c.description && <p className="text-xs text-gray-500 mt-1 max-w-[200px]">{c.description}</p>}
                      {c.showInBanner && (
                        <span
                          className="inline-block mt-1.5 text-[11px] font-medium bg-blue-50 text-blue-700 px-2 py-0.5 rounded-full"
                          title={c.bannerText ? `The bar says: ${c.bannerText}` : "The bar shows an automatic message"}
                        >
                          📢 In announcement bar
                        </span>
                      )}
                    </td>
                    <td className="px-5 py-4 whitespace-nowrap font-medium">{offerLabel(c)}</td>
                    <td className="px-5 py-4">
                      {chips.length > 0 ? (
                        <div className="flex flex-wrap gap-1.5 max-w-[260px]">
                          {chips.map((chip) => (
                            <span key={chip} className="text-xs bg-gray-100 text-gray-700 px-2 py-0.5 rounded-full">
                              {chip}
                            </span>
                          ))}
                        </div>
                      ) : (
                        <span className="text-gray-400">None</span>
                      )}
                    </td>
                    <td className="px-5 py-4 text-xs text-gray-600 whitespace-nowrap">
                      {c.startsAt || c.expiry ? (
                        <>
                          <div>{c.startsAt ? `From ${formatWhen(c.startsAt)}` : "Starts immediately"}</div>
                          <div>{c.expiry ? `Until ${formatWhen(c.expiry)}` : "No end date"}</div>
                        </>
                      ) : (
                        "Always"
                      )}
                    </td>
                    <td className="px-5 py-4 whitespace-nowrap">
                      {c.usedCount} / {c.usageLimit ?? "∞"}
                    </td>
                    <td className="px-5 py-4">
                      <span className={`text-xs font-medium px-2.5 py-1 rounded-full ${STATUS_STYLES[c.status]}`}>{c.status}</span>
                    </td>
                    <td className="px-5 py-4">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          onClick={() => toggleActive(c)}
                          title={c.isActive ? "Pause this coupon" : "Resume this coupon"}
                          aria-label={c.isActive ? `Pause ${c.code}` : `Resume ${c.code}`}
                          className="p-2 text-gray-400 hover:text-gray-900 transition-colors"
                        >
                          {c.isActive ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                        </button>
                        <button
                          onClick={() => openEdit(c)}
                          title="Edit"
                          aria-label={`Edit ${c.code}`}
                          className="p-2 text-gray-400 hover:text-gray-900 transition-colors"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleDeleteCoupon(c)}
                          title="Delete"
                          aria-label={`Delete ${c.code}`}
                          className="p-2 text-gray-400 hover:text-red-600 transition-colors"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
              {coupons.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-6 py-12 text-center text-gray-500">
                    No coupons yet. Click &ldquo;Create Coupon&rdquo; to add one.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {isModalOpen && (
        <div className="fixed inset-0 bg-black/50 flex justify-center z-50 p-4 overflow-y-auto">
          {/* my-auto centres the dialog when it fits and lets it start at the top (and scroll) when it is taller than the screen */}
          <div className="bg-white rounded-lg max-w-2xl w-full my-auto p-6">
            <div className="flex justify-between items-center mb-5">
              <h2 className="text-xl font-semibold">{editingId ? "Edit Coupon" : "Create New Coupon"}</h2>
              <button onClick={() => setIsModalOpen(false)} className="text-gray-400 hover:text-gray-900" aria-label="Close">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-6">
              {/* The offer */}
              <section className="space-y-4">
                <h3 className="text-sm font-semibold uppercase tracking-wider text-gray-500">The offer</h3>
                <div>
                  <label className={labelClass}>Coupon code</label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      required
                      value={form.code}
                      onChange={(e) => set("code", e.target.value.toUpperCase())}
                      className={`${inputClass} uppercase font-mono`}
                      placeholder="e.g. SUMMER20"
                      maxLength={30}
                    />
                    <button
                      type="button"
                      onClick={generateCode}
                      className="px-3 py-2 border border-gray-300 rounded-md text-sm text-gray-700 hover:bg-gray-50 flex items-center gap-1.5 whitespace-nowrap"
                    >
                      <Shuffle className="w-4 h-4" /> Generate
                    </button>
                  </div>
                  <p className={hintClass}>Letters, numbers, - and _ only. Customers type this at checkout.</p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className={labelClass}>Discount type</label>
                    <select value={form.type} onChange={(e) => set("type", e.target.value as CouponType)} className={inputClass}>
                      <option value="PERCENTAGE">Percentage off</option>
                      <option value="FLAT">Flat amount off (₹)</option>
                      <option value="FREE_SHIPPING">Free shipping</option>
                    </select>
                  </div>
                  {form.type !== "FREE_SHIPPING" && (
                    <div>
                      <label className={labelClass}>{form.type === "PERCENTAGE" ? "Percentage (%)" : "Amount (₹)"}</label>
                      <input
                        type="number"
                        required={!(form.enablesCod && form.type === "FLAT")}
                        min={form.enablesCod && form.type === "FLAT" ? "0" : "1"}
                        max={form.type === "PERCENTAGE" ? 100 : undefined}
                        value={form.discount}
                        onChange={(e) => set("discount", e.target.value)}
                        className={inputClass}
                        placeholder={form.type === "PERCENTAGE" ? "20" : "500"}
                      />
                    </div>
                  )}
                </div>

                {form.type === "PERCENTAGE" && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className={labelClass}>Maximum discount (₹) <span className="text-gray-400 font-normal">optional</span></label>
                      <input
                        type="number"
                        min="1"
                        value={form.maxDiscount}
                        onChange={(e) => set("maxDiscount", e.target.value)}
                        className={inputClass}
                        placeholder="e.g. 200"
                      />
                      <p className={hintClass}>Caps the discount, e.g. 20% off up to ₹200.</p>
                    </div>
                    <div>
                      <label className={labelClass}>Percentage is calculated on</label>
                      <select value={form.appliesOn} onChange={(e) => set("appliesOn", e.target.value as "CART_VALUE" | "MRP")} className={inputClass}>
                        <option value="CART_VALUE">Cart value (after product discounts)</option>
                        <option value="MRP">MRP (customer pays the lower of the selling price and MRP minus the %)</option>
                      </select>
                      {form.appliesOn === "MRP" && (
                        <p className={hintClass}>
                          Each item costs the <strong>lower</strong> of its selling price and the MRP minus this %. Example at 50%: MRP ₹299 sold at ₹99 stays ₹99 (the coupon adds nothing), while MRP ₹499 sold at ₹449 becomes ₹250.
                        </p>
                      )}
                    </div>
                  </div>
                )}

                <div>
                  <label className={labelClass}>Note for yourself <span className="text-gray-400 font-normal">optional</span></label>
                  <input
                    type="text"
                    value={form.description}
                    onChange={(e) => set("description", e.target.value)}
                    className={inputClass}
                    placeholder="e.g. Diwali Instagram giveaway"
                    maxLength={200}
                  />
                  <p className={hintClass}>Only you see this. It appears under the code in the list.</p>
                </div>
              </section>

              {/* When it works */}
              <section className="space-y-4 border-t border-gray-100 pt-5">
                <h3 className="text-sm font-semibold uppercase tracking-wider text-gray-500">When it works <span className="normal-case font-normal tracking-normal text-gray-400">(all optional)</span></h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className={labelClass}>Valid from</label>
                    <input type="datetime-local" value={form.startsAt} onChange={(e) => set("startsAt", e.target.value)} className={inputClass} />
                    <p className={hintClass}>Leave empty to start right away.</p>
                  </div>
                  <div>
                    <label className={labelClass}>Valid until</label>
                    <input type="datetime-local" value={form.expiry} onChange={(e) => set("expiry", e.target.value)} className={inputClass} />
                    <p className={hintClass}>Leave empty for no end date.</p>
                  </div>
                </div>
                <p className="text-xs text-gray-400 -mt-2">Times are in your local time zone ({tz}).</p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className={labelClass}>Minimum order value (₹)</label>
                    <input type="number" min="1" value={form.minOrderValue} onChange={(e) => set("minOrderValue", e.target.value)} className={inputClass} placeholder="e.g. 999" />
                  </div>
                  <div>
                    <label className={labelClass}>Minimum number of products</label>
                    <input type="number" min="1" value={form.minItems} onChange={(e) => set("minItems", e.target.value)} className={inputClass} placeholder="e.g. 2" />
                  </div>
                </div>

                <div>
                  <label className={labelClass}>Only for these categories</label>
                  <div className="flex flex-wrap gap-2">
                    {categories.map((cat) => {
                      const on = form.categoryIds.includes(cat.id);
                      return (
                        <button
                          type="button"
                          key={cat.id}
                          onClick={() => toggleCategory(cat.id)}
                          aria-pressed={on}
                          className={`px-3 py-1.5 rounded-full text-sm border transition-colors ${
                            on ? "bg-gray-900 text-white border-gray-900" : "bg-white text-gray-700 border-gray-300 hover:border-gray-900"
                          }`}
                        >
                          {cat.name}
                        </button>
                      );
                    })}
                  </div>
                  <p className={hintClass}>
                    {form.categoryIds.length === 0
                      ? "None selected = works on every product."
                      : "The discount and the minimums count only products from the selected categories."}
                  </p>
                </div>
              </section>

              {/* Limits */}
              <section className="space-y-4 border-t border-gray-100 pt-5">
                <h3 className="text-sm font-semibold uppercase tracking-wider text-gray-500">Limits <span className="normal-case font-normal tracking-normal text-gray-400">(all optional)</span></h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className={labelClass}>Total times it can be used</label>
                    <input type="number" min="1" value={form.usageLimit} onChange={(e) => set("usageLimit", e.target.value)} className={inputClass} placeholder="e.g. 100" />
                    <p className={hintClass}>Across all customers. Empty = unlimited.</p>
                  </div>
                  <div>
                    <label className={labelClass}>Times per customer</label>
                    <input type="number" min="1" value={form.perUserLimit} onChange={(e) => set("perUserLimit", e.target.value)} className={inputClass} placeholder="e.g. 1" />
                    <p className={hintClass}>Enter 1 for a one-time-per-customer code.</p>
                  </div>
                </div>
                <label className="flex items-start gap-3">
                  <input
                    type="checkbox"
                    checked={form.firstOrderOnly}
                    onChange={(e) => set("firstOrderOnly", e.target.checked)}
                    className="mt-0.5 w-4 h-4 rounded border-gray-300 text-brand-charcoal focus:ring-brand-charcoal"
                  />
                  <span className="text-sm text-gray-700">
                    New customers only
                    <span className="block text-xs text-gray-400">Works only for customers who haven&apos;t placed an order before.</span>
                  </span>
                </label>
                <label className="flex items-start gap-3">
                  <input
                    type="checkbox"
                    checked={form.autoApply}
                    onChange={(e) => set("autoApply", e.target.checked)}
                    disabled={form.enablesCod}
                    className="mt-0.5 w-4 h-4 rounded border-gray-300 text-brand-charcoal focus:ring-brand-charcoal"
                  />
                  <span className="text-sm text-gray-700">
                    Apply this coupon automatically
                    <span className="block text-xs text-gray-400">
                      Customers don&apos;t type a code. It is applied at checkout as soon as the cart qualifies (minimum amount, items, categories and the other conditions above). Until then, checkout tells them what to add to unlock it. If several automatic coupons qualify, the one that saves the most is used. Customers can still remove it or type a different code.
                      {form.enablesCod ? " Not available together with Cash on Delivery." : ""}
                    </span>
                  </span>
                </label>
                <label className="flex items-start gap-3">
                  <input
                    type="checkbox"
                    checked={form.enablesCod}
                    onChange={(e) => setForm((f) => ({ ...f, enablesCod: e.target.checked, autoApply: e.target.checked ? false : f.autoApply }))}
                    className="mt-0.5 w-4 h-4 rounded border-gray-300 text-brand-charcoal focus:ring-brand-charcoal"
                  />
                  <span className="text-sm text-gray-700">
                    Allow Cash on Delivery with this coupon
                    <span className="block text-xs text-gray-400">
                      Customers who enter this code can choose to pay when the order arrives. Without such a code, checkout is online payment only.
                      For a code that only unlocks Cash on Delivery, choose &quot;Flat amount off&quot; and enter 0. Keep the announcement bar off for it.
                    </span>
                  </span>
                </label>
                <label className="flex items-start gap-3">
                  <input
                    type="checkbox"
                    checked={form.showInBanner}
                    onChange={(e) => set("showInBanner", e.target.checked)}
                    className="mt-0.5 w-4 h-4 rounded border-gray-300 text-brand-charcoal focus:ring-brand-charcoal"
                  />
                  <span className="text-sm text-gray-700">
                    Show in the top announcement bar
                    <span className="block text-xs text-gray-400">The rotating bar will advertise this coupon while it is live (and only between its start and end time).</span>
                  </span>
                </label>
                {form.showInBanner && (
                  <div className="ml-7 -mt-1">
                    <label className={labelClass}>
                      What should the bar say? <span className="text-gray-400 font-normal">optional</span>
                    </label>
                    <input
                      type="text"
                      value={form.bannerText}
                      onChange={(e) => set("bannerText", e.target.value)}
                      maxLength={BANNER_TEXT_MAX}
                      className={inputClass}
                      aria-label="Announcement bar text"
                    />
                    <div className="flex justify-between gap-3 mt-1">
                      <p className="text-xs text-gray-400">
                        Write the full message in your own words, and include the coupon code. Leave it empty to use the automatic message below.
                      </p>
                      <span className="text-xs text-gray-400 whitespace-nowrap">{form.bannerText.length}/{BANNER_TEXT_MAX}</span>
                    </div>
                    <div className="mt-2 bg-[#2d2d2d] text-white text-[11px] tracking-widest uppercase px-3 py-2 rounded overflow-hidden whitespace-nowrap text-ellipsis" aria-label="Preview of the bar">
                      {form.bannerText.trim() ||
                        (!form.code.trim() || (form.type !== "FREE_SHIPPING" && !Number(form.discount))
                          ? "Fill in the code and the discount above to see the automatic message"
                          : couponBannerText(
                          {
                            code: form.code.trim().toUpperCase() || "CODE",
                            type: form.type,
                            discount: Number(form.discount) || 0,
                            appliesOn: form.appliesOn,
                            maxDiscount: form.type === "PERCENTAGE" ? num(form.maxDiscount) : null,
                            minOrderValue: num(form.minOrderValue),
                            minItems: num(form.minItems),
                            firstOrderOnly: form.firstOrderOnly,
                            expiry: form.expiry ? new Date(form.expiry) : null,
                          },
                          categories.filter((c) => form.categoryIds.includes(c.id)).map((c) => c.name)
                        ))}
                    </div>
                    <p className="text-[11px] text-gray-400 mt-1">This is how it will look in the bar.</p>
                  </div>
                )}
                <label className="flex items-start gap-3">
                  <input
                    type="checkbox"
                    checked={form.isActive}
                    onChange={(e) => set("isActive", e.target.checked)}
                    className="mt-0.5 w-4 h-4 rounded border-gray-300 text-brand-charcoal focus:ring-brand-charcoal"
                  />
                  <span className="text-sm text-gray-700">
                    Active
                    <span className="block text-xs text-gray-400">Untick to keep the coupon saved but switched off.</span>
                  </span>
                </label>
              </section>

              {formError && (
                <div className="bg-red-50 border border-red-200 text-red-700 text-sm rounded-md px-3 py-2" role="alert">
                  {formError}
                </div>
              )}

              <div className="flex justify-end gap-3 pt-4 border-t border-gray-100">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 border border-gray-300 rounded-md text-sm font-medium text-gray-700 hover:bg-gray-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 bg-gray-900 text-white rounded-md text-sm font-medium hover:bg-gray-800 disabled:opacity-50 flex items-center gap-2"
                >
                  {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                  {editingId ? "Save Changes" : "Create Coupon"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

"use client";

import { useState, useEffect, useMemo } from "react";
import { Plus, Gift, Loader2, X, Trash2, Pencil, Pause, Play, Upload, AlertTriangle } from "lucide-react";
import { uploadImage } from "@/lib/upload-image";
import { giftBannerText, BANNER_TEXT_MAX } from "@/lib/banner-text";

interface GiftRow {
  id: string;
  name: string;
  minOrderValue: number;
  productId: string | null;
  giftName: string | null;
  giftImage: string | null;
  giftImages: { url: string; label: string | null }[];
  customerChooses: boolean;
  isCustom: boolean;
  quantity: number;
  isActive: boolean;
  showInBanner: boolean;
  bannerText: string | null;
  status: "Active" | "Scheduled" | "Expired" | "Paused";
  startsAt: string | null;
  expiry: string | null;
  problem: string | null;
}

interface ProductOption {
  id: string;
  name: string;
  price: number;
  stock: number;
  isActive: boolean;
  hasVariants: boolean;
  images: string[];
}

interface GiftForm {
  name: string;
  minOrderValue: string;
  kind: "PRODUCT" | "CUSTOM";
  productId: string;
  giftName: string;
  giftImages: { url: string; label: string }[];
  customerChooses: boolean;
  quantity: string;
  startsAt: string;
  expiry: string;
  isActive: boolean;
  showInBanner: boolean;
  bannerText: string;
}

const EMPTY_FORM: GiftForm = {
  name: "",
  minOrderValue: "",
  kind: "PRODUCT",
  productId: "",
  giftName: "",
  giftImages: [],
  customerChooses: false,
  quantity: "1",
  startsAt: "",
  expiry: "",
  isActive: true,
  showInBanner: false,
  bannerText: "",
};

const pad = (n: number) => String(n).padStart(2, "0");
const toLocalInput = (iso: string | null) => {
  if (!iso) return "";
  const d = new Date(iso);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};
const fromLocalInput = (value: string) => (value ? new Date(value).toISOString() : null);
const formatWhen = (iso: string) =>
  new Date(iso).toLocaleString("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit", hour12: true });
const inr = (n: number) => `₹${n.toLocaleString("en-IN")}`;
const clean = (s: string) => s.replace(/\s+/g, " ").trim();

const STATUS_STYLES: Record<GiftRow["status"], string> = {
  Active: "bg-green-100 text-green-800",
  Scheduled: "bg-blue-100 text-blue-800",
  Expired: "bg-gray-100 text-gray-600",
  Paused: "bg-amber-100 text-amber-800",
};

const inputClass =
  "w-full border border-gray-300 rounded-md p-2 text-sm focus:ring-2 focus:ring-gray-200 focus:border-brand-charcoal outline-none";
const labelClass = "block text-sm font-medium text-gray-700 mb-1";
const hintClass = "text-xs text-gray-400 mt-1";

export default function GiftsPage() {
  const [offers, setOffers] = useState<GiftRow[]>([]);
  const [products, setProducts] = useState<ProductOption[]>([]);
  const [loading, setLoading] = useState(true);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<GiftForm>(EMPTY_FORM);
  const [productSearch, setProductSearch] = useState("");
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [formError, setFormError] = useState("");

  const fetchData = async () => {
    try {
      const [offersRes, productsRes] = await Promise.all([fetch("/api/admin/gifts"), fetch("/api/admin/products")]);
      const offersData = await offersRes.json();
      if (offersData.offers) setOffers(offersData.offers);
      const productsData = await productsRes.json();
      if (Array.isArray(productsData)) setProducts(productsData);
    } catch (error) {
      console.error("Failed to load gift offers", error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  // Products that can be a free gift: live and without options (variants)
  const giftProducts = useMemo(
    () => products.filter((p) => p.isActive && !p.hasVariants).sort((a, b) => clean(a.name).localeCompare(clean(b.name))),
    [products]
  );
  // Nothing is listed until at least 3 letters are typed; then only the matching products (max 8)
  const MIN_SEARCH = 3;
  const searchTerm = productSearch.trim().toLowerCase();
  const searchMatches = useMemo(() => {
    if (searchTerm.length < MIN_SEARCH) return [];
    return giftProducts.filter((p) => clean(p.name).toLowerCase().includes(searchTerm)).slice(0, 8);
  }, [giftProducts, searchTerm]);
  const selectedProduct = giftProducts.find((p) => p.id === form.productId);

  const set = <K extends keyof GiftForm>(key: K, value: GiftForm[K]) => setForm((f) => ({ ...f, [key]: value }));

  const openCreate = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setProductSearch("");
    setFormError("");
    setIsModalOpen(true);
  };

  const openEdit = (o: GiftRow) => {
    setEditingId(o.id);
    setForm({
      name: o.name,
      minOrderValue: String(o.minOrderValue),
      kind: o.isCustom ? "CUSTOM" : "PRODUCT",
      productId: o.productId || "",
      giftName: o.isCustom ? o.giftName || "" : "",
      giftImages: o.isCustom ? (o.giftImages || []).map((i) => ({ url: i.url, label: i.label || "" })) : [],
      customerChooses: o.isCustom ? o.customerChooses : false,
      quantity: String(o.quantity),
      startsAt: toLocalInput(o.startsAt),
      expiry: toLocalInput(o.expiry),
      isActive: o.isActive,
      showInBanner: o.showInBanner,
      bannerText: o.bannerText || "",
    });
    setProductSearch("");
    setFormError("");
    setIsModalOpen(true);
  };

  // Upload one or more photos (e.g. the same earrings in several colours)
  const handleImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    e.target.value = "";
    if (files.length === 0) return;
    setUploading(true);
    setFormError("");
    try {
      const room = Math.max(0, 8 - form.giftImages.length);
      const added: { url: string; label: string }[] = [];
      for (const file of files.slice(0, room)) {
        added.push({ url: await uploadImage(file), label: "" });
      }
      setForm((f) => ({ ...f, giftImages: [...f.giftImages, ...added] }));
      if (files.length > room) setFormError("A gift can have at most 8 photos. The extra ones were not added.");
    } catch (error: any) {
      setFormError(error?.message || "Could not upload the image");
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError("");
    if (form.kind === "PRODUCT" && !form.productId) return setFormError("Pick the product to give as the free gift.");
    if (form.kind === "CUSTOM" && !form.giftName.trim()) return setFormError("Enter the name of the free item.");
    if (form.kind === "CUSTOM" && form.customerChooses && form.giftImages.length < 2) return setFormError("Add at least two photos to let the customer choose, or switch that option off.");

    setSaving(true);
    try {
      const body = {
        name: form.name,
        minOrderValue: Number(form.minOrderValue),
        productId: form.kind === "PRODUCT" ? form.productId : null,
        giftName: form.kind === "CUSTOM" ? form.giftName : null,
        giftImage: form.kind === "CUSTOM" ? form.giftImages[0]?.url ?? null : null,
        giftImages: form.kind === "CUSTOM" ? form.giftImages.map((i) => ({ url: i.url, label: i.label })) : [],
        customerChooses: form.kind === "CUSTOM" && form.giftImages.length > 1 && form.customerChooses,
        quantity: Number(form.quantity || 1),
        isActive: form.isActive,
        showInBanner: form.showInBanner,
        bannerText: form.bannerText,
        startsAt: fromLocalInput(form.startsAt),
        expiry: fromLocalInput(form.expiry),
      };
      const res = await fetch(editingId ? `/api/admin/gifts/${editingId}` : "/api/admin/gifts", {
        method: editingId ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setFormError(data.error || "Could not save the offer");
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

  const toggleActive = async (o: GiftRow) => {
    try {
      const res = await fetch(`/api/admin/gifts/${o.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: !o.isActive }),
      });
      if (!res.ok) throw new Error();
      fetchData();
    } catch {
      alert("Failed to update the offer");
    }
  };

  const handleDelete = async (o: GiftRow) => {
    if (!confirm(`Delete the offer "${o.name}"? This cannot be undone.`)) return;
    try {
      const res = await fetch(`/api/admin/gifts/${o.id}`, { method: "DELETE" });
      if (!res.ok) throw new Error();
      setOffers((prev) => prev.filter((x) => x.id !== o.id));
    } catch {
      alert("Failed to delete the offer");
    }
  };

  if (loading) {
    return (
      <div className="flex justify-center items-center h-64">
        <Loader2 className="w-8 h-8 animate-spin text-gray-900" />
      </div>
    );
  }

  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;

  return (
    <div className="max-w-6xl mx-auto space-y-6 relative">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-gray-900">Free Gifts</h1>
          <p className="text-gray-500 mt-1">
            Give customers a free item automatically when their order reaches a set value. No code needed.
          </p>
        </div>
        <button
          onClick={openCreate}
          className="bg-gray-900 text-white hover:bg-gray-800 transition-colors rounded-md text-sm font-medium px-4 py-2 flex items-center gap-2 self-start"
        >
          <Plus className="w-4 h-4" /> Add Gift Offer
        </button>
      </div>

      <div className="bg-brand-champagne/50 border border-brand-sand rounded-lg p-4 text-sm text-gray-700 space-y-1">
        <p>
          <strong>How it works:</strong> when the value of the items in a customer&apos;s cart reaches the amount you set (before any coupon),
          the gift is added to their order for free. It shows in their cart and checkout, on the order, the invoice and the confirmation email.
        </p>
        <p className="text-gray-500">
          If you have several offers, every offer the order qualifies for is given. A gift that is a product reduces that product&apos;s stock; if it is out of stock, the gift is skipped.
        </p>
      </div>

      <div className="bg-white rounded-lg border border-gray-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="text-xs text-gray-500 uppercase bg-gray-50 border-b border-gray-200">
              <tr>
                <th className="px-5 py-4 font-medium">Offer</th>
                <th className="px-5 py-4 font-medium">Order value</th>
                <th className="px-5 py-4 font-medium">Free gift</th>
                <th className="px-5 py-4 font-medium">Valid</th>
                <th className="px-5 py-4 font-medium">Status</th>
                <th className="px-5 py-4 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {offers.map((o) => (
                <tr key={o.id} className="hover:bg-gray-50 transition-colors align-top">
                  <td className="px-5 py-4 font-medium text-gray-900">
                    {o.name}
                    {o.showInBanner && (
                      <span className="block w-fit mt-1.5 text-[11px] font-medium bg-blue-50 text-blue-700 px-2 py-0.5 rounded-full">📢 In announcement bar</span>
                    )}
                  </td>
                  <td className="px-5 py-4 whitespace-nowrap">{inr(o.minOrderValue)} or more</td>
                  <td className="px-5 py-4">
                    <div className="flex items-center gap-3">
                      <div className="w-12 h-12 rounded border border-gray-200 bg-gray-50 overflow-hidden flex items-center justify-center flex-shrink-0">
                        {o.giftImage ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={o.giftImage} alt={o.giftName || "Gift"} className="w-full h-full object-cover" />
                        ) : (
                          <Gift className="w-5 h-5 text-gray-300" />
                        )}
                      </div>
                      <div>
                        <div className="text-gray-900">
                          {o.giftName ? clean(o.giftName) : "—"}
                          {o.quantity > 1 && <span className="text-gray-500"> × {o.quantity}</span>}
                        </div>
                        <div className="text-xs text-gray-500">
                          {o.isCustom ? "Custom item" : "Product from your catalogue"}
                          {o.isCustom && o.giftImages.length > 1 && ` · ${o.giftImages.length} photos${o.customerChooses ? ", customer chooses" : ""}`}
                        </div>
                      </div>
                    </div>
                    {o.problem && (
                      <p className="text-xs text-amber-700 mt-2 flex items-start gap-1 max-w-[260px]">
                        <AlertTriangle className="w-3.5 h-3.5 mt-0.5 flex-shrink-0" /> {o.problem}
                      </p>
                    )}
                  </td>
                  <td className="px-5 py-4 text-xs text-gray-600 whitespace-nowrap">
                    {o.startsAt || o.expiry ? (
                      <>
                        <div>{o.startsAt ? `From ${formatWhen(o.startsAt)}` : "Starts immediately"}</div>
                        <div>{o.expiry ? `Until ${formatWhen(o.expiry)}` : "No end date"}</div>
                      </>
                    ) : (
                      "Always"
                    )}
                  </td>
                  <td className="px-5 py-4">
                    <span className={`text-xs font-medium px-2.5 py-1 rounded-full ${STATUS_STYLES[o.status]}`}>{o.status}</span>
                  </td>
                  <td className="px-5 py-4">
                    <div className="flex items-center justify-end gap-1">
                      <button
                        onClick={() => toggleActive(o)}
                        title={o.isActive ? "Pause this offer" : "Resume this offer"}
                        aria-label={o.isActive ? `Pause ${o.name}` : `Resume ${o.name}`}
                        className="p-2 text-gray-400 hover:text-gray-900 transition-colors"
                      >
                        {o.isActive ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                      </button>
                      <button onClick={() => openEdit(o)} title="Edit" aria-label={`Edit ${o.name}`} className="p-2 text-gray-400 hover:text-gray-900 transition-colors">
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button onClick={() => handleDelete(o)} title="Delete" aria-label={`Delete ${o.name}`} className="p-2 text-gray-400 hover:text-red-600 transition-colors">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {offers.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-6 py-12 text-center text-gray-500">
                    No gift offers yet. Click &ldquo;Add Gift Offer&rdquo; to create one.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {isModalOpen && (
        <div className="fixed inset-0 bg-black/50 flex justify-center z-50 p-4 overflow-y-auto">
          <div className="bg-white rounded-lg max-w-xl w-full my-auto p-6">
            <div className="flex justify-between items-center mb-5">
              <h2 className="text-xl font-semibold">{editingId ? "Edit Gift Offer" : "New Gift Offer"}</h2>
              <button onClick={() => setIsModalOpen(false)} className="text-gray-400 hover:text-gray-900" aria-label="Close">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-5">
              <div>
                <label className={labelClass}>Offer name</label>
                <input
                  type="text"
                  required
                  value={form.name}
                  onChange={(e) => set("name", e.target.value)}
                  className={inputClass}
                  placeholder="e.g. Free jewellery pouch"
                  maxLength={80}
                />
                <p className={hintClass}>Customers see this in their cart and checkout.</p>
              </div>

              <div>
                <label className={labelClass}>Give the gift when the order value is at least (₹)</label>
                <input
                  type="number"
                  required
                  min="1"
                  value={form.minOrderValue}
                  onChange={(e) => set("minOrderValue", e.target.value)}
                  className={inputClass}
                  placeholder="e.g. 999"
                />
                <p className={hintClass}>Counted on the items in the cart (their selling prices), before any coupon.</p>
              </div>

              <div>
                <span className={labelClass}>What is the gift?</span>
                <div className="grid grid-cols-2 gap-2">
                  {([
                    ["PRODUCT", "A product from my store"],
                    ["CUSTOM", "Another item (add it here)"],
                  ] as const).map(([value, label]) => (
                    <button
                      type="button"
                      key={value}
                      onClick={() => set("kind", value)}
                      aria-pressed={form.kind === value}
                      className={`px-3 py-2 rounded-md border text-sm transition-colors ${
                        form.kind === value ? "bg-gray-900 text-white border-gray-900" : "bg-white text-gray-700 border-gray-300 hover:border-gray-900"
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              {form.kind === "PRODUCT" ? (
                <div className="space-y-2">
                  {selectedProduct ? (
                    <div className="flex items-center gap-3 border border-green-200 bg-green-50 rounded-md p-3">
                      <div className="w-12 h-12 rounded border border-gray-200 bg-white overflow-hidden flex-shrink-0">
                        {selectedProduct.images?.[0] && (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={selectedProduct.images[0]} alt="" className="w-full h-full object-cover" />
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-gray-900 truncate">{clean(selectedProduct.name)}</p>
                        <p className="text-xs text-gray-600">{inr(selectedProduct.price)} · {selectedProduct.stock} in stock. Each gift given reduces its stock.</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => { set("productId", ""); setProductSearch(""); }}
                        className="text-sm text-gray-600 hover:text-gray-900 underline whitespace-nowrap"
                      >
                        Change
                      </button>
                    </div>
                  ) : (
                    <>
                      <input
                        type="text"
                        value={productSearch}
                        onChange={(e) => setProductSearch(e.target.value)}
                        className={inputClass}
                        placeholder="Type the product name to search…"
                        aria-label="Search for the gift product"
                        autoComplete="off"
                      />
                      {searchTerm.length < MIN_SEARCH ? (
                        <p className={hintClass}>Type at least {MIN_SEARCH} letters of the product&apos;s name to see matching products.</p>
                      ) : searchMatches.length === 0 ? (
                        <p className="text-sm text-gray-500 border border-dashed border-gray-300 rounded-md p-3">
                          No product found for &ldquo;{productSearch.trim()}&rdquo;. Products with options (variants) can&apos;t be a gift.
                        </p>
                      ) : (
                        <ul className="border border-gray-200 rounded-md divide-y divide-gray-100 max-h-64 overflow-y-auto" role="listbox" aria-label="Matching products">
                          {searchMatches.map((p) => (
                            <li key={p.id}>
                              <button
                                type="button"
                                role="option"
                                aria-selected={false}
                                onClick={() => { set("productId", p.id); setProductSearch(""); }}
                                className="w-full flex items-center gap-3 p-2.5 text-left hover:bg-gray-50"
                              >
                                <div className="w-10 h-10 rounded border border-gray-200 bg-gray-50 overflow-hidden flex-shrink-0">
                                  {p.images?.[0] && (
                                    // eslint-disable-next-line @next/next/no-img-element
                                    <img src={p.images[0]} alt="" className="w-full h-full object-cover" />
                                  )}
                                </div>
                                <span className="flex-1 min-w-0 text-sm text-gray-900 truncate">{clean(p.name)}</span>
                                <span className="text-xs text-gray-500 whitespace-nowrap">{inr(p.price)} · {p.stock} in stock</span>
                              </button>
                            </li>
                          ))}
                        </ul>
                      )}
                      <p className={hintClass}>Products with options (like sizes as variants) can&apos;t be used as a gift.</p>
                    </>
                  )}
                </div>
              ) : (
                <div className="space-y-3">
                  <div>
                    <label className={labelClass}>Name of the free item</label>
                    <input
                      type="text"
                      value={form.giftName}
                      onChange={(e) => set("giftName", e.target.value)}
                      className={inputClass}
                      placeholder="e.g. Velvet jewellery pouch"
                      maxLength={80}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>
                      Photos <span className="text-gray-400 font-normal">optional. Add one per colour or design (up to 8)</span>
                    </label>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                      {form.giftImages.map((img, i) => (
                        <div key={`${img.url}-${i}`} className="border border-gray-200 rounded-md p-2">
                          <div className="relative aspect-square bg-gray-50 rounded overflow-hidden">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img src={img.url} alt={img.label || `Photo ${i + 1}`} className="w-full h-full object-cover" />
                            <button
                              type="button"
                              aria-label={`Remove photo ${i + 1}`}
                              onClick={() => setForm((f) => ({ ...f, giftImages: f.giftImages.filter((_, j) => j !== i) }))}
                              className="absolute top-1 right-1 w-6 h-6 rounded-full bg-white/90 text-gray-600 hover:text-red-600 flex items-center justify-center text-sm leading-none shadow"
                            >
                              ×
                            </button>
                          </div>
                          <input
                            type="text"
                            value={img.label}
                            maxLength={30}
                            onChange={(e) => setForm((f) => ({ ...f, giftImages: f.giftImages.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)) }))}
                            placeholder="Label, e.g. Yellow"
                            aria-label={`Label for photo ${i + 1}`}
                            className={`${inputClass} mt-2 !py-1.5 text-xs`}
                          />
                        </div>
                      ))}
                      {form.giftImages.length < 8 && (
                        <label className="aspect-square border-2 border-dashed border-gray-300 rounded-md flex flex-col items-center justify-center gap-1 text-sm text-gray-500 hover:border-gray-500 hover:text-gray-700 cursor-pointer text-center p-2">
                          {uploading ? <Loader2 className="w-5 h-5 animate-spin" /> : <Upload className="w-5 h-5" />}
                          {form.giftImages.length === 0 ? "Add photo(s)" : "Add more"}
                          <input type="file" accept="image/*,.heic,.heif" multiple className="hidden" onChange={handleImage} disabled={uploading} />
                        </label>
                      )}
                    </div>
                  </div>
                  {form.giftImages.length > 1 && (
                    <label className="flex items-start gap-3">
                      <input
                        type="checkbox"
                        checked={form.customerChooses}
                        onChange={(e) => set("customerChooses", e.target.checked)}
                        className="mt-0.5 w-4 h-4 rounded border-gray-300 text-brand-charcoal focus:ring-brand-charcoal"
                      />
                      <span className="text-sm text-gray-700">
                        Let the customer choose one
                        <span className="block text-xs text-gray-400">
                          At checkout the customer picks the colour or design they want, and it is written on their order. If this is off, the photos are shown as the designs available and you decide which one to send.
                        </span>
                      </span>
                    </label>
                  )}
                  <p className={hintClass}>This item isn&apos;t sold in your store and has no stock count. Pause the offer when you run out.</p>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className={labelClass}>How many</label>
                  <input type="number" min="1" max="10" value={form.quantity} onChange={(e) => set("quantity", e.target.value)} className={inputClass} />
                </div>
                <div>
                  <label className={labelClass}>Valid from <span className="text-gray-400 font-normal">optional</span></label>
                  <input type="datetime-local" value={form.startsAt} onChange={(e) => set("startsAt", e.target.value)} className={inputClass} />
                </div>
                <div>
                  <label className={labelClass}>Valid until <span className="text-gray-400 font-normal">optional</span></label>
                  <input type="datetime-local" value={form.expiry} onChange={(e) => set("expiry", e.target.value)} className={inputClass} />
                </div>
              </div>
              <p className="text-xs text-gray-400 -mt-3">Times are in your local time zone ({tz}). Leave empty for no start or end.</p>

              <label className="flex items-start gap-3">
                <input
                  type="checkbox"
                  checked={form.showInBanner}
                  onChange={(e) => set("showInBanner", e.target.checked)}
                  className="mt-0.5 w-4 h-4 rounded border-gray-300 text-brand-charcoal focus:ring-brand-charcoal"
                />
                <span className="text-sm text-gray-700">
                  Show in the top announcement bar
                  <span className="block text-xs text-gray-400">The rotating bar will advertise this free gift while the offer is live.</span>
                </span>
              </label>
              {form.showInBanner && (
                <div className="ml-7 -mt-2">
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
                    <p className="text-xs text-gray-400">Write the full message in your own words, or leave it empty to use the automatic message below.</p>
                    <span className="text-xs text-gray-400 whitespace-nowrap">{form.bannerText.length}/{BANNER_TEXT_MAX}</span>
                  </div>
                  <div className="mt-2 bg-[#2d2d2d] text-white text-[11px] tracking-widest uppercase px-3 py-2 rounded overflow-hidden whitespace-nowrap text-ellipsis" aria-label="Preview of the bar">
                    {form.bannerText.trim() ||
                      giftBannerText({
                        giftName: clean(form.kind === "PRODUCT" ? selectedProduct?.name || "your gift" : form.giftName || "your gift"),
                        quantity: Number(form.quantity) || 1,
                        minOrderValue: Number(form.minOrderValue) || 0,
                        expiry: form.expiry ? new Date(form.expiry) : null,
                      })}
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
                  <span className="block text-xs text-gray-400">Untick to keep the offer saved but switched off.</span>
                </span>
              </label>

              {formError && (
                <div className="bg-red-50 border border-red-200 text-red-700 text-sm rounded-md px-3 py-2" role="alert">
                  {formError}
                </div>
              )}

              <div className="flex justify-end gap-3 pt-4 border-t border-gray-100">
                <button type="button" onClick={() => setIsModalOpen(false)} className="px-4 py-2 border border-gray-300 rounded-md text-sm font-medium text-gray-700 hover:bg-gray-50">
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving || uploading}
                  className="px-4 py-2 bg-gray-900 text-white rounded-md text-sm font-medium hover:bg-gray-800 disabled:opacity-50 flex items-center gap-2"
                >
                  {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                  {editingId ? "Save Changes" : "Create Offer"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

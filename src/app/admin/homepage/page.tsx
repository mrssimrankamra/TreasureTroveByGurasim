"use client";

import { useState, useEffect } from "react";
import { Loader2, Upload, X, Plus, Trash2, Save, ChevronUp, ChevronDown, Search } from "lucide-react";
import Image from "next/image";
import { uploadImage as uploadImageToCloud } from "@/lib/upload-image";

export default function AdminHomepageSettings() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadingField, setUploadingField] = useState<string | null>(null);

  // Featured Categories
  const [featuredCategoryIds, setFeaturedCategoryIds] = useState<string[]>([]);

  // Hero banner images (array of URLs)
  const [heroBanners, setHeroBanners] = useState<string[]>([]);

  // Most Loved: the products shown in that homepage row, in order
  type PickerProduct = { id: string; name: string; category: string; price: number; image: string | null; soldOut: boolean };
  const MIN_SEARCH_LETTERS = 3;
  const [selected, setSelected] = useState<PickerProduct[]>([]);
  const [bestSellersTouched, setBestSellersTouched] = useState(false);
  const [pickerSearch, setPickerSearch] = useState("");
  const [searchResults, setSearchResults] = useState<PickerProduct[]>([]);
  const [searching, setSearching] = useState(false);
  const [searchMore, setSearchMore] = useState(false);
  const [searchError, setSearchError] = useState("");

  // Category images { categoryId: imageUrl }
  const [categories, setCategories] = useState<{ id: string; name: string; image: string | null }[]>([]);
  // Testimonial Images
  const [testimonialImages, setTestimonialImages] = useState<string[]>([]);

  // Hero overlay text
  const [heroOverlay, setHeroOverlay] = useState({
    eyebrow: "The Signature Collection",
    heading: "Radiant Elegance",
    subtitle: "Discover pieces crafted with uncompromising quality. Designed to be the golden thread in your everyday story.",
    buttonText: "Explore Collection",
    buttonLink: "/shop",
  });

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const [catRes, settingsRes, selectedRes] = await Promise.all([
        fetch("/api/categories"),
        fetch("/api/admin/settings"),
        fetch("/api/admin/homepage/bestsellers"),
      ]);

      const catData = await catRes.json();
      const cats = Array.isArray(catData) ? catData : catData.categories || [];
      setCategories(cats);

      const settingsData = await settingsRes.json();
      const s = settingsData.settings || {};

      // The products now picked for Most Loved (the products tagged Best Seller until a selection has been saved)
      try {
        const selData = await selectedRes.json();
        if (Array.isArray(selData.products)) setSelected(selData.products);
      } catch { }

      if (s.featured_categories) {
        try {
          const parsedIds = JSON.parse(s.featured_categories);
          // Filter out IDs of deleted categories to prevent phantom selections taking up the 8 max slots
          const validIds = parsedIds.filter((id: string) => cats.some((c: any) => c.id === id));
          setFeaturedCategoryIds(validIds);
        } catch { }
      }

      // Load saved values
      if (s.hero_banners) {
        try { setHeroBanners(JSON.parse(s.hero_banners)); } catch { }
      }

      if (s.hero_eyebrow) setHeroOverlay(prev => ({ ...prev, eyebrow: s.hero_eyebrow }));
      if (s.hero_heading) setHeroOverlay(prev => ({ ...prev, heading: s.hero_heading }));
      if (s.hero_subtitle) setHeroOverlay(prev => ({ ...prev, subtitle: s.hero_subtitle }));
      if (s.hero_button_text) setHeroOverlay(prev => ({ ...prev, buttonText: s.hero_button_text }));
      if (s.hero_button_link) setHeroOverlay(prev => ({ ...prev, buttonLink: s.hero_button_link }));
      if (s.testimonial_images) {
        try { setTestimonialImages(JSON.parse(s.testimonial_images)); } catch { }
      }
    } catch (error) {
      console.error("Failed to fetch data", error);
    } finally {
      setLoading(false);
    }
  };

  // Most Loved search: nothing is listed until at least 3 letters are typed, then the server returns a few matches
  useEffect(() => {
    const q = pickerSearch.trim();
    if (q.length < MIN_SEARCH_LETTERS) {
      setSearchResults([]);
      setSearchMore(false);
      setSearching(false);
      setSearchError("");
      return;
    }
    let cancelled = false;
    setSearching(true);
    const t = setTimeout(async () => {
      try {
        const res = await fetch(`/api/admin/products/search?q=${encodeURIComponent(q)}`);
        const data = await res.json();
        if (cancelled) return;
        if (!res.ok) throw new Error();
        setSearchResults(data.products || []);
        setSearchMore(!!data.more);
        setSearchError("");
      } catch {
        if (!cancelled) setSearchError("Search failed. Please try again.");
      } finally {
        if (!cancelled) setSearching(false);
      }
    }, 400);
    return () => { cancelled = true; clearTimeout(t); };
  }, [pickerSearch]);

  const uploadImage = async (file: File, fieldId: string): Promise<string | null> => {
    setUploadingField(fieldId);
    try {
      return await uploadImageToCloud(file);
    } catch (error: any) {
      alert("Upload failed: " + (error?.message || "Unknown error"));
      return null;
    } finally {
      setUploadingField(null);
    }
  };

  const handleHeroBannerUpload = async (file: File) => {
    const url = await uploadImage(file, "hero-add");
    if (url) setHeroBanners(prev => [...prev, url]);
  };


  const handleCategoryImageChange = async (catId: string, file: File) => {
    const url = await uploadImage(file, `cat-${catId}`);
    if (url) {
      // Update category image in DB
      await fetch(`/api/admin/categories/${catId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ image: url }),
      });
      setCategories(prev => prev.map(c => c.id === catId ? { ...c, image: url } : c));
    }
  };

  const handleTestimonialUpload = async (file: File) => {
    const url = await uploadImage(file, "testimonial-add");
    if (url) setTestimonialImages(prev => [...prev, url]);
  };

  const saveAll = async () => {
    setSaving(true);
    try {
      const payload = {
        hero_banners: JSON.stringify(heroBanners),
        featured_categories: JSON.stringify(featuredCategoryIds),
        hero_eyebrow: heroOverlay.eyebrow,
        hero_heading: heroOverlay.heading,
        hero_subtitle: heroOverlay.subtitle,
        hero_button_text: heroOverlay.buttonText,
        hero_button_link: heroOverlay.buttonLink,
        testimonial_images: JSON.stringify(testimonialImages),
      };
      const res = await fetch("/api/admin/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ settings: payload }),
      });
      if (!res.ok) throw new Error("settings");
      if (bestSellersTouched) {
        const bs = await fetch("/api/admin/homepage/bestsellers", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ids: selected.map((p) => p.id) }),
        });
        if (!bs.ok) throw new Error("bestsellers");
        setBestSellersTouched(false);
      }
      alert("Homepage settings saved!");
    } catch {
      alert("Failed to save settings");
    } finally {
      setSaving(false);
    }
  };

  const [activeTab, setActiveTab] = useState("hero");

  if (loading) {
    return <div className="p-8 flex justify-center"><Loader2 className="animate-spin text-gray-400 w-8 h-8" /></div>;
  }

  const tabs = [
    { id: "hero", label: "Hero Banner" },
    { id: "bestsellers", label: "Most Loved" },
    { id: "categories", label: "Categories" },
    { id: "testimonials", label: "Testimonials" },
  ];

  return (
    <div className="p-6 md:p-8 max-w-5xl">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-gray-900">Homepage Settings</h1>
        <button
          onClick={saveAll}
          disabled={saving}
          className="flex items-center gap-2 bg-[#2d2d2d] text-white px-6 py-2.5 rounded-lg hover:bg-black disabled:opacity-50 transition-colors shadow-sm"
        >
          {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
          Save All Changes
        </button>
      </div>

      <div className="flex space-x-1 bg-gray-100 p-1 rounded-lg mb-8">
        {tabs.map(tab => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`flex-1 py-2.5 text-sm font-medium rounded-md transition-all ${
              activeTab === tab.id
                ? "bg-white text-gray-900 shadow-sm"
                : "text-gray-500 hover:text-gray-700 hover:bg-gray-200"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div className="space-y-8">

        {/* ─── SECTION 1: Hero Banner Images ─── */}
        {activeTab === "hero" && (
        <section className="bg-white border border-gray-200 rounded-xl p-6">
          <h2 className="text-lg font-semibold text-gray-900 mb-1">Hero Banner Images</h2>
          <p className="text-sm text-gray-500 mb-4">These images scroll in the hero marquee at the top of the homepage. Upload at least 3-5 wide landscape images.</p>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-4">
            {heroBanners.map((url, i) => (
              <div key={i} className="relative aspect-[16/9] rounded-lg overflow-hidden border border-gray-200 group">
                <Image src={url} alt={`Banner ${i + 1}`} fill className="object-cover" />
                <button
                  onClick={() => setHeroBanners(prev => prev.filter((_, idx) => idx !== i))}
                  className="absolute top-1.5 right-1.5 bg-red-500 text-white rounded-full p-1 opacity-0 group-hover:opacity-100 transition-opacity"
                >
                  <X className="w-3 h-3" />
                </button>
                <span className="absolute bottom-1.5 left-1.5 bg-black/60 text-white text-xs px-2 py-0.5 rounded">{i + 1}</span>
              </div>
            ))}

            {/* Add button */}
            <label className="relative aspect-[16/9] rounded-lg border-2 border-dashed border-gray-300 flex flex-col items-center justify-center cursor-pointer hover:border-brand-gold hover:bg-gray-50 transition-colors">
              {uploadingField === "hero-add" ? (
                <Loader2 className="w-6 h-6 animate-spin text-gray-400" />
              ) : (
                <>
                  <Plus className="w-6 h-6 text-gray-400 mb-1" />
                  <span className="text-xs text-gray-400">Add Image</span>
                </>
              )}
              <input type="file" accept="image/*" className="hidden" onChange={e => e.target.files?.[0] && handleHeroBannerUpload(e.target.files[0])} />
            </label>
          </div>

          {/* Hero Overlay Text */}
          <div className="border-t border-gray-100 pt-4 mt-4">
            <h3 className="text-sm font-medium text-gray-700 mb-3">Overlay Text</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs text-gray-500 mb-1">Eyebrow Text</label>
                <input value={heroOverlay.eyebrow} onChange={e => setHeroOverlay(p => ({ ...p, eyebrow: e.target.value }))} className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="block text-xs text-gray-500 mb-1">Heading</label>
                <input value={heroOverlay.heading} onChange={e => setHeroOverlay(p => ({ ...p, heading: e.target.value }))} className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm" />
              </div>
              <div className="md:col-span-2">
                <label className="block text-xs text-gray-500 mb-1">Subtitle</label>
                <input value={heroOverlay.subtitle} onChange={e => setHeroOverlay(p => ({ ...p, subtitle: e.target.value }))} className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="block text-xs text-gray-500 mb-1">Button Text</label>
                <input value={heroOverlay.buttonText} onChange={e => setHeroOverlay(p => ({ ...p, buttonText: e.target.value }))} className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="block text-xs text-gray-500 mb-1">Button Link</label>
                <input value={heroOverlay.buttonLink} onChange={e => setHeroOverlay(p => ({ ...p, buttonLink: e.target.value }))} className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm" />
              </div>
            </div>
          </div>
        </section>
        )}

        {/* ─── Most Loved: pick any number of products ─── */}
        {activeTab === "bestsellers" && (() => {
          const change = (next: PickerProduct[]) => { setSelected(next); setBestSellersTouched(true); };
          const isSelected = (id: string) => selected.some((p) => p.id === id);
          const toggle = (p: PickerProduct) => change(isSelected(p.id) ? selected.filter((x) => x.id !== p.id) : [...selected, p]);
          const move = (i: number, d: -1 | 1) => {
            const j = i + d;
            if (j < 0 || j >= selected.length) return;
            const next = [...selected];
            [next[i], next[j]] = [next[j], next[i]];
            change(next);
          };
          const typed = pickerSearch.trim().length;
          return (
          <section className="bg-white border border-gray-200 rounded-xl p-6">
            <div className="flex justify-between items-start mb-1">
              <h2 className="text-lg font-semibold text-gray-900">Most Loved products</h2>
              <span className="text-xs bg-gray-100 text-gray-600 px-2 py-1 rounded-full font-medium">{selected.length} selected</span>
            </div>
            <p className="text-sm text-gray-500 mb-5">
              Choose any number of products for the "Most Loved" row on the homepage. Customers swipe sideways to see them all, in the order below.
              Saving also tags these as Best Seller (and removes the tag from the rest), so the shop's Best Seller filter matches.
            </p>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Selected, in order */}
              <div>
                <h3 className="text-sm font-medium text-gray-700 mb-2">Shown on the homepage, in this order</h3>
                {selected.length === 0 ? (
                  <p className="text-sm text-gray-400 border border-dashed border-gray-300 rounded-lg p-6 text-center">
                    Nothing selected yet. Search for products to add.
                  </p>
                ) : (
                  <ul className="border border-gray-200 rounded-lg divide-y divide-gray-100 max-h-[520px] overflow-y-auto">
                    {selected.map((p, i) => (
                      <li key={p.id} className="flex items-center gap-3 p-2.5">
                        <span className="w-6 text-center text-xs text-gray-400 tabular-nums">{i + 1}</span>
                        <div className="relative w-10 h-12 rounded overflow-hidden bg-gray-100 shrink-0">
                          {p.image && <Image src={p.image} alt={p.name} fill sizes="40px" className="object-cover" />}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-medium text-gray-900 truncate">{p.name}</p>
                          <p className="text-xs text-gray-500">{p.category} · ₹{p.price.toLocaleString("en-IN")}{p.soldOut ? " · sold out" : ""}</p>
                        </div>
                        <div className="flex items-center">
                          <button type="button" onClick={() => move(i, -1)} disabled={i === 0} aria-label="Move up" className="p-1.5 text-gray-500 hover:text-gray-900 disabled:opacity-30"><ChevronUp className="w-4 h-4" /></button>
                          <button type="button" onClick={() => move(i, 1)} disabled={i === selected.length - 1} aria-label="Move down" className="p-1.5 text-gray-500 hover:text-gray-900 disabled:opacity-30"><ChevronDown className="w-4 h-4" /></button>
                          <button type="button" onClick={() => toggle(p)} aria-label="Remove" className="p-1.5 text-red-500 hover:text-red-700"><X className="w-4 h-4" /></button>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
                {selected.length > 0 && (
                  <button type="button" onClick={() => change([])} className="mt-2 text-xs text-red-600 hover:underline">Clear all</button>
                )}
              </div>

              {/* Search to add */}
              <div>
                <h3 className="text-sm font-medium text-gray-700 mb-2">Add products</h3>
                <div className="relative mb-2">
                  <Search className="w-4 h-4 text-gray-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    value={pickerSearch}
                    onChange={(e) => setPickerSearch(e.target.value)}
                    placeholder="Type at least 3 letters of a product name"
                    className="w-full border border-gray-300 rounded-lg pl-8 pr-9 py-2 text-sm"
                  />
                  {searching && <Loader2 className="w-4 h-4 animate-spin text-gray-400 absolute right-2.5 top-1/2 -translate-y-1/2" />}
                </div>

                {typed < MIN_SEARCH_LETTERS ? (
                  <p className="text-sm text-gray-400 border border-dashed border-gray-300 rounded-lg p-6 text-center">
                    {typed === 0 ? "Search for a product to add it." : `Keep typing: ${MIN_SEARCH_LETTERS - typed} more letter${MIN_SEARCH_LETTERS - typed === 1 ? "" : "s"}.`}
                  </p>
                ) : searchError ? (
                  <p className="text-sm text-red-600 border border-red-200 rounded-lg p-4">{searchError}</p>
                ) : (
                  <>
                    <ul className="border border-gray-200 rounded-lg divide-y divide-gray-100 max-h-[460px] overflow-y-auto">
                      {searchResults.map((p) => {
                        const on = isSelected(p.id);
                        return (
                          <li key={p.id}>
                            <label className={`flex items-center gap-3 p-2.5 cursor-pointer hover:bg-gray-50 ${on ? "bg-amber-50/60" : ""}`}>
                              <input type="checkbox" checked={on} onChange={() => toggle(p)} className="w-4 h-4 accent-[#2d2d2d]" />
                              <div className="relative w-10 h-12 rounded overflow-hidden bg-gray-100 shrink-0">
                                {p.image && <Image src={p.image} alt={p.name} fill sizes="40px" className="object-cover" />}
                              </div>
                              <div className="min-w-0 flex-1">
                                <p className="text-sm font-medium text-gray-900 truncate">{p.name}</p>
                                <p className="text-xs text-gray-500">{p.category} · ₹{p.price.toLocaleString("en-IN")}{p.soldOut ? " · sold out" : ""}</p>
                              </div>
                            </label>
                          </li>
                        );
                      })}
                      {!searching && searchResults.length === 0 && <li className="p-6 text-center text-sm text-gray-400">No products found.</li>}
                    </ul>
                    {searchMore && <p className="text-xs text-gray-500 mt-2">Showing the first 30 matches. Type more letters to narrow it down.</p>}
                  </>
                )}
              </div>
            </div>
            <p className="text-xs text-gray-500 mt-4">Remember to press <strong>Save All Changes</strong>.</p>
          </section>
          );
        })()}

        {/* ─── SECTION 2: Featured Categories ─── */}
        {activeTab === "categories" && (
        <section className="bg-white border border-gray-200 rounded-xl p-6">
          <div className="flex justify-between items-start mb-1">
            <h2 className="text-lg font-semibold text-gray-900">Featured Categories</h2>
            <span className="text-xs bg-gray-100 text-gray-600 px-2 py-1 rounded-full font-medium">Max 8</span>
          </div>
          <p className="text-sm text-gray-500 mb-4">Select up to 8 categories to showcase on the homepage "Shop by Category" section.</p>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {categories.map(cat => {
              const isSelected = featuredCategoryIds.includes(cat.id);
              const isDisabled = !isSelected && featuredCategoryIds.length >= 8;
              return (
                <div
                  key={cat.id}
                  onClick={() => {
                    if (isDisabled) return;
                    setFeaturedCategoryIds(prev =>
                      isSelected ? prev.filter(id => id !== cat.id) : [...prev, cat.id]
                    );
                  }}
                  className={`border rounded-lg p-3 cursor-pointer transition-all ${
                    isSelected
                      ? 'border-[#2d2d2d] bg-gray-50 shadow-sm'
                      : isDisabled ? 'border-gray-100 opacity-50 cursor-not-allowed' : 'border-gray-200 hover:border-gray-300'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    {cat.image ? (
                      <div className="relative w-6 h-6 rounded-full overflow-hidden shrink-0">
                        <Image src={cat.image} alt={cat.name} fill className="object-cover" />
                      </div>
                    ) : (
                      <div className="w-6 h-6 rounded-full bg-gray-200 shrink-0" />
                    )}
                    <span className={`text-sm font-medium truncate ${isSelected ? 'text-gray-900' : 'text-gray-700'}`}>
                      {cat.name}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
        )}



        {/* ─── SECTION 4: Testimonials ─── */}
        {activeTab === "testimonials" && (
        <section className="bg-white border border-gray-200 rounded-xl p-6">
          <h2 className="text-lg font-semibold text-gray-900 mb-1">Testimonials / Happy Customers</h2>
          <p className="text-sm text-gray-500 mb-4">Upload images of customers wearing your products. These will auto-rotate in a carousel on the homepage.</p>

          <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-3 mb-4">
            {testimonialImages.map((url, i) => (
              <div key={i} className="relative aspect-square rounded-lg overflow-hidden border border-gray-200 group">
                <Image src={url} alt={`Testimonial ${i + 1}`} fill className="object-cover" />
                <button
                  onClick={() => setTestimonialImages(prev => prev.filter((_, idx) => idx !== i))}
                  className="absolute top-1.5 right-1.5 bg-red-500 text-white rounded-full p-1 opacity-0 group-hover:opacity-100 transition-opacity"
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
            ))}

            {/* Add button */}
            <label className="relative aspect-square rounded-lg border-2 border-dashed border-gray-300 flex flex-col items-center justify-center cursor-pointer hover:border-[#D4AF37] hover:bg-gray-50 transition-colors">
              {uploadingField === "testimonial-add" ? (
                <Loader2 className="w-6 h-6 animate-spin text-gray-400" />
              ) : (
                <>
                  <Plus className="w-6 h-6 text-gray-400 mb-1" />
                  <span className="text-[10px] text-gray-400">Add Photo</span>
                </>
              )}
              <input type="file" accept="image/*" className="hidden" onChange={e => e.target.files?.[0] && handleTestimonialUpload(e.target.files[0])} />
            </label>
          </div>
        </section>
        )}

      </div>

      {/* Sticky save bar */}
      <div className="sticky bottom-0 bg-white border-t border-gray-200 -mx-6 md:-mx-8 px-6 md:px-8 py-4 mt-8 flex justify-end">
        <button
          onClick={saveAll}
          disabled={saving}
          className="flex items-center gap-2 bg-[#2d2d2d] text-white px-8 py-3 rounded-lg hover:bg-black disabled:opacity-50 transition-colors font-medium"
        >
          {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
          Save All Changes
        </button>
      </div>
    </div>
  );
}

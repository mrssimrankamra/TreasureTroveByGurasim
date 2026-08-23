"use client";

import { useState, useEffect } from "react";
import { Loader2, Upload, X, Plus, Trash2, Save } from "lucide-react";
import Image from "next/image";

export default function AdminHomepageSettings() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadingField, setUploadingField] = useState<string | null>(null);

  // Featured Categories
  const [featuredCategoryIds, setFeaturedCategoryIds] = useState<string[]>([]);

  // Hero banner images (array of URLs)
  const [heroBanners, setHeroBanners] = useState<string[]>([]);
  
  // Category images { categoryId: imageUrl }
  const [categories, setCategories] = useState<{ id: string; name: string; image: string | null }[]>([]);
  
  // In Motion / Reels images (array of URLs)
  const [reelImages, setReelImages] = useState<string[]>([]);
  
  // Brand Story
  const [brandStory, setBrandStory] = useState({
    image: "",
    title: "Designed for the everyday, crafted for a lifetime.",
    subtitle: "Our Story",
    description: "At Treasure Trove by Gurasim, we believe fine jewelry shouldn't be locked away for special occasions. We craft high-quality, tarnish-resistant pieces designed to live with you—through showers, workouts, and whatever the day brings.",
    buttonText: "Read More",
    buttonLink: "/about",
  });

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
      const [catRes, settingsRes] = await Promise.all([
        fetch("/api/categories"),
        fetch("/api/admin/settings"),
      ]);

      const catData = await catRes.json();
      const cats = Array.isArray(catData) ? catData : catData.categories || [];
      setCategories(cats);

      const settingsData = await settingsRes.json();
      const s = settingsData.settings || {};

      if (s.featured_categories) {
        try { setFeaturedCategoryIds(JSON.parse(s.featured_categories)); } catch { }
      }

      // Load saved values
      if (s.hero_banners) {
        try { setHeroBanners(JSON.parse(s.hero_banners)); } catch { }
      }
      if (s.reel_images) {
        try { setReelImages(JSON.parse(s.reel_images)); } catch { }
      }
      if (s.hero_eyebrow) setHeroOverlay(prev => ({ ...prev, eyebrow: s.hero_eyebrow }));
      if (s.hero_heading) setHeroOverlay(prev => ({ ...prev, heading: s.hero_heading }));
      if (s.hero_subtitle) setHeroOverlay(prev => ({ ...prev, subtitle: s.hero_subtitle }));
      if (s.hero_button_text) setHeroOverlay(prev => ({ ...prev, buttonText: s.hero_button_text }));
      if (s.hero_button_link) setHeroOverlay(prev => ({ ...prev, buttonLink: s.hero_button_link }));
      if (s.brand_story_image) setBrandStory(prev => ({ ...prev, image: s.brand_story_image }));
      if (s.brand_story_title) setBrandStory(prev => ({ ...prev, title: s.brand_story_title }));
      if (s.brand_story_subtitle) setBrandStory(prev => ({ ...prev, subtitle: s.brand_story_subtitle }));
      if (s.brand_story_description) setBrandStory(prev => ({ ...prev, description: s.brand_story_description }));
      if (s.brand_story_button_text) setBrandStory(prev => ({ ...prev, buttonText: s.brand_story_button_text }));
      if (s.brand_story_button_link) setBrandStory(prev => ({ ...prev, buttonLink: s.brand_story_button_link }));
    } catch (error) {
      console.error("Failed to fetch data", error);
    } finally {
      setLoading(false);
    }
  };

  const uploadImage = async (file: File, fieldId: string): Promise<string | null> => {
    setUploadingField(fieldId);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch("/api/admin/upload", { method: "POST", body: formData });
      const data = await res.json();
      if (data.success) return data.url;
      alert("Upload failed: " + (data.error || "Unknown error"));
      return null;
    } catch {
      alert("Upload failed");
      return null;
    } finally {
      setUploadingField(null);
    }
  };

  const handleHeroBannerUpload = async (file: File) => {
    const url = await uploadImage(file, "hero-add");
    if (url) setHeroBanners(prev => [...prev, url]);
  };

  const handleReelUpload = async (file: File) => {
    const url = await uploadImage(file, "reel-add");
    if (url) setReelImages(prev => [...prev, url]);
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

  const handleBrandImageChange = async (file: File) => {
    const url = await uploadImage(file, "brand-image");
    if (url) setBrandStory(prev => ({ ...prev, image: url }));
  };

  const saveAll = async () => {
    setSaving(true);
    try {
      const payload = {
        hero_banners: JSON.stringify(heroBanners),
        featured_categories: JSON.stringify(featuredCategoryIds),
        reel_images: JSON.stringify(reelImages),
        hero_eyebrow: heroOverlay.eyebrow,
        hero_heading: heroOverlay.heading,
        hero_subtitle: heroOverlay.subtitle,
        hero_button_text: heroOverlay.buttonText,
        hero_button_link: heroOverlay.buttonLink,
        brand_story_image: brandStory.image,
        brand_story_title: brandStory.title,
        brand_story_subtitle: brandStory.subtitle,
        brand_story_description: brandStory.description,
        brand_story_button_text: brandStory.buttonText,
        brand_story_button_link: brandStory.buttonLink,
      };
      await fetch("/api/admin/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ settings: payload }),
      });
      alert("Homepage settings saved!");
    } catch {
      alert("Failed to save settings");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <div className="p-8 flex justify-center"><Loader2 className="animate-spin text-gray-400 w-8 h-8" /></div>;
  }

  return (
    <div className="p-6 md:p-8 max-w-5xl">
      <div className="flex items-center justify-between mb-8">
        <h1 className="text-2xl font-bold text-gray-900">Homepage Settings</h1>
        <button
          onClick={saveAll}
          disabled={saving}
          className="flex items-center gap-2 bg-brand-charcoal text-white px-6 py-2.5 rounded-lg hover:bg-gray-800 disabled:opacity-50 transition-colors"
        >
          {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
          Save All Changes
        </button>
      </div>

      <div className="space-y-8">

        {/* ─── SECTION 1: Hero Banner Images ─── */}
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

        {/* ─── SECTION 2: Featured Categories ─── */}
        <section className="bg-white border border-gray-200 rounded-xl p-6">
          <div className="flex justify-between items-start mb-1">
            <h2 className="text-lg font-semibold text-gray-900">Featured Categories</h2>
            <span className="text-xs bg-gray-100 text-gray-600 px-2 py-1 rounded-full font-medium">Max 8</span>
          </div>
          <p className="text-sm text-gray-500 mb-4">Select up to 8 categories to showcase on the homepage "Shop by Category" section. All categories will still appear on the Collections page.</p>
          
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {categories.map(cat => {
              const isSelected = featuredCategoryIds.includes(cat.id);
              const isDisabled = !isSelected && featuredCategoryIds.length >= 8;
              return (
                <div 
                  key={cat.id} 
                  onClick={() => {
                    if (isDisabled) return;
                    if (isSelected) {
                      setFeaturedCategoryIds(prev => prev.filter(id => id !== cat.id));
                    } else {
                      setFeaturedCategoryIds(prev => [...prev, cat.id]);
                    }
                  }}
                  className={`flex items-center gap-3 p-3 rounded-lg border cursor-pointer transition-colors ${
                    isSelected ? 'border-brand-gold bg-brand-gold/5' : 
                    isDisabled ? 'border-gray-100 opacity-50 cursor-not-allowed' : 'border-gray-200 hover:border-gray-300'
                  }`}
                >
                  <input 
                    type="checkbox" 
                    checked={isSelected}
                    disabled={isDisabled}
                    readOnly
                    className="w-4 h-4 text-brand-charcoal focus:ring-brand-gold rounded border-gray-300 pointer-events-none"
                  />
                  <div className="flex items-center gap-2 pointer-events-none">
                    {cat.image ? (
                      <div className="w-6 h-6 rounded-full overflow-hidden relative">
                        <Image src={cat.image} alt="" fill className="object-cover" />
                      </div>
                    ) : (
                      <div className="w-6 h-6 rounded-full bg-gray-200" />
                    )}
                    <span className={`text-sm font-medium ${isSelected ? 'text-gray-900' : 'text-gray-700'}`}>
                      {cat.name}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* ─── SECTION 3: In Motion / Reels Images ─── */}
        <section className="bg-white border border-gray-200 rounded-xl p-6">
          <h2 className="text-lg font-semibold text-gray-900 mb-1">In Motion (Reels Section)</h2>
          <p className="text-sm text-gray-500 mb-4">These images scroll in the "In Motion" feed section. Use vertical/portrait images (9:16 ratio) for best results.</p>
          
          <div className="grid grid-cols-3 md:grid-cols-6 gap-3 mb-4">
            {reelImages.map((url, i) => (
              <div key={i} className="relative aspect-[9/16] rounded-lg overflow-hidden border border-gray-200 group">
                <Image src={url} alt={`Reel ${i + 1}`} fill className="object-cover" />
                <button
                  onClick={() => setReelImages(prev => prev.filter((_, idx) => idx !== i))}
                  className="absolute top-1.5 right-1.5 bg-red-500 text-white rounded-full p-1 opacity-0 group-hover:opacity-100 transition-opacity"
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
            ))}

            <label className="relative aspect-[9/16] rounded-lg border-2 border-dashed border-gray-300 flex flex-col items-center justify-center cursor-pointer hover:border-brand-gold hover:bg-gray-50 transition-colors">
              {uploadingField === "reel-add" ? (
                <Loader2 className="w-6 h-6 animate-spin text-gray-400" />
              ) : (
                <>
                  <Plus className="w-6 h-6 text-gray-400 mb-1" />
                  <span className="text-xs text-gray-400">Add</span>
                </>
              )}
              <input type="file" accept="image/*" className="hidden" onChange={e => e.target.files?.[0] && handleReelUpload(e.target.files[0])} />
            </label>
          </div>
        </section>

        {/* ─── SECTION 4: Brand Story ─── */}
        <section className="bg-white border border-gray-200 rounded-xl p-6">
          <h2 className="text-lg font-semibold text-gray-900 mb-1">Brand Story Section</h2>
          <p className="text-sm text-gray-500 mb-4">The gold-background section at the bottom of the homepage with your brand's story.</p>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Image */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Image</label>
              <label className="cursor-pointer group block">
                <div className="relative h-64 rounded-lg overflow-hidden border-2 border-gray-200 group-hover:border-brand-gold transition-colors">
                  {brandStory.image ? (
                    <Image src={brandStory.image} alt="Brand Story" fill className="object-cover" />
                  ) : (
                    <div className="w-full h-full bg-gradient-to-br from-gray-100 to-gray-200 flex flex-col items-center justify-center">
                      <Upload className="w-8 h-8 text-gray-400 mb-2" />
                      <span className="text-sm text-gray-400">Click to upload</span>
                    </div>
                  )}
                  {uploadingField === "brand-image" && (
                    <div className="absolute inset-0 bg-black/50 flex items-center justify-center">
                      <Loader2 className="animate-spin text-white w-6 h-6" />
                    </div>
                  )}
                </div>
                <input type="file" accept="image/*" className="hidden" onChange={e => e.target.files?.[0] && handleBrandImageChange(e.target.files[0])} />
              </label>
            </div>

            {/* Text fields */}
            <div className="space-y-3">
              <div>
                <label className="block text-xs text-gray-500 mb-1">Eyebrow Text</label>
                <input value={brandStory.subtitle} onChange={e => setBrandStory(p => ({ ...p, subtitle: e.target.value }))} className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="block text-xs text-gray-500 mb-1">Heading</label>
                <input value={brandStory.title} onChange={e => setBrandStory(p => ({ ...p, title: e.target.value }))} className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="block text-xs text-gray-500 mb-1">Description</label>
                <textarea value={brandStory.description} onChange={e => setBrandStory(p => ({ ...p, description: e.target.value }))} rows={4} className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm resize-none" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-gray-500 mb-1">Button Text</label>
                  <input value={brandStory.buttonText} onChange={e => setBrandStory(p => ({ ...p, buttonText: e.target.value }))} className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm" />
                </div>
                <div>
                  <label className="block text-xs text-gray-500 mb-1">Button Link</label>
                  <input value={brandStory.buttonLink} onChange={e => setBrandStory(p => ({ ...p, buttonLink: e.target.value }))} className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm" />
                </div>
              </div>
            </div>
          </div>
        </section>

      </div>



      {/* Sticky save bar */}
      <div className="sticky bottom-0 bg-white border-t border-gray-200 -mx-6 md:-mx-8 px-6 md:px-8 py-4 mt-8 flex justify-end">
        <button
          onClick={saveAll}
          disabled={saving}
          className="flex items-center gap-2 bg-brand-charcoal text-white px-8 py-3 rounded-lg hover:bg-gray-800 disabled:opacity-50 transition-colors font-medium"
        >
          {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
          Save All Changes
        </button>
      </div>
    </div>
  );
}

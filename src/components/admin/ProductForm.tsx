"use client";

import { useState, useEffect } from "react";
import { useAdmin } from "@/context/AdminContext";
import { Product } from "@/data/products";
import { Upload, X, ArrowLeft } from "lucide-react";
import { sizeConfigFor, defaultSizesFor } from "@/data/sizes";
import { SizePicker } from "@/components/admin/SizePicker";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { uploadImage } from "@/lib/upload-image";

export default function ProductForm({ initialProduct }: { initialProduct?: any }) {
  const isEditing = !!initialProduct;
  const router = useRouter();

  // The product list view (category / search / page) this form was opened from, so Save and Back
  // return there. Only paths inside /admin/products are accepted.
  const [backHref, setBackHref] = useState("/admin/products");
  useEffect(() => {
    const from = new URLSearchParams(window.location.search).get("from");
    if (from && from.startsWith("/admin/products") && !from.startsWith("//")) setBackHref(from);
  }, []);
  const [categories, setCategories] = useState<{ id: string; name: string; slug?: string }[]>([]);

  useEffect(() => {
    fetch('/api/categories?fresh=1', { cache: 'no-store' })
      .then(res => res.json())
      .then(data => {
        setCategories(data);
        if (!isEditing && data.length > 0) {
          setFormData(prev => ({ ...prev, categoryId: data[0].id, sizes: defaultSizesFor(data[0].slug) }));
        }
      })
      .catch(err => console.error('Error fetching categories:', err));
  }, [isEditing]);

  // Number fields are kept as strings while editing so they can be left empty
  // (otherwise clearing the field snaps back to "0"). They are converted on submit.
  const [formData, setFormData] = useState<Partial<any>>(() => initialProduct ? {
    ...initialProduct,
    price: initialProduct.price ?? "",
    originalPrice: initialProduct.originalPrice ?? "",
    stock: initialProduct.stock ?? "",
    isActive: initialProduct.isActive ?? true,
  } : {
    name: "",
    slug: "",
    categoryId: "",
    subcategoryId: "",
    price: "",
    originalPrice: "",
    stock: "",
    isActive: true,
    description: "",
    material: "",
    features: [],
    sizes: [],
    images: [],
    isNew: false,
    isBestSeller: false,
    isFeatured: false,
    rating: 0,
    reviewCount: 0,
    hasVariants: false,
    variantLabel: "",
    variants: [],
  });

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    
    if (name === "categoryId") {
      setFormData(prev => ({
        ...prev,
        categoryId: value,
        subcategoryId: "",
        // Pre-tick the category's usual sizes (none for non-bracelet categories); extra sizes are added on top
        sizes: defaultSizesFor(categories.find(c => c.id === value)?.slug),
      }));
      return;
    }
    
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  // "" → null (for optional fields), otherwise a whole number
  const toInt = (value: any): number | null => {
    if (value === "" || value === null || value === undefined) return null;
    const n = Number(value);
    return Number.isFinite(n) ? Math.round(n) : null;
  };

  const [uploadingImage, setUploadingImage] = useState(false);

  const handleFeatureToggle = (feature: string) => {
    const currentFeatures = formData.features || [];
    if (currentFeatures.includes(feature)) {
      setFormData(prev => ({ ...prev, features: currentFeatures.filter((f: string) => f !== feature) }));
    } else {
      setFormData(prev => ({ ...prev, features: [...currentFeatures, feature] }));
    }
  };

  const handleSizeToggle = (size: string) => {
    const current: string[] = formData.sizes || [];
    setFormData(prev => ({
      ...prev,
      sizes: current.includes(size) ? current.filter(s => s !== size) : [...current, size],
    }));
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      setUploadingImage(true);
      const url = await uploadImage(file);
      setFormData(prev => ({
        ...prev,
        images: [...(prev.images || []), url]
      }));
    } catch (err: any) {
      alert(err?.message || "Error uploading image");
    } finally {
      setUploadingImage(false);
      e.target.value = ""; // allow picking the same file again
    }
  };

  const removeImage = (indexToRemove: number) => {
    setFormData(prev => ({
      ...prev,
      images: (prev.images || []).filter((_: string, i: number) => i !== indexToRemove)
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    try {
      const submitData = { ...formData };
      submitData.price = toInt(formData.price) ?? 0;
      submitData.originalPrice = toInt(formData.originalPrice);
      submitData.stock = toInt(formData.stock) ?? 0;
      submitData.variants = (formData.variants || []).map((v: any) => ({ ...v, stock: toInt(v.stock) ?? 0 }));
      if (submitData.hasVariants && submitData.variants.length > 0) {
        submitData.stock = submitData.variants.reduce((sum: number, v: any) => sum + v.stock, 0);
      }
      
      if (!sizeConfigFor(categories.find(c => c.id === formData.categoryId)?.slug)) {
        submitData.sizes = [];
      }

      // Remove populated relation objects that interfere with backend Zod schema
      if (typeof submitData.category === 'object') {
        delete submitData.category;
      }
      if (submitData.categoryId === "") {
         delete submitData.categoryId;
      }
      if (submitData.subcategoryId === "") {
         submitData.subcategoryId = null; // or delete
      }

      if (isEditing && initialProduct) {
        const res = await fetch(`/api/admin/products/${initialProduct.id}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(submitData)
        });
        
        if (!res.ok) {
           const errData = await res.json();
           throw new Error(errData.error || "Failed to update product");
        }
        alert("Product updated successfully!");
      } else {
        const res = await fetch(`/api/admin/products`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(submitData)
        });
        
        if (!res.ok) {
           const errData = await res.json();
           throw new Error(errData.error || "Failed to create product");
        }
        alert("Product created successfully!");
      }
      router.push(backHref);
      router.refresh();
    } catch (error: any) {
      alert(error.message || "An error occurred while saving the product.");
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6 relative pb-10">
      <div className="flex items-center gap-4">
        <Link href={backHref} className="p-2 border border-gray-200 rounded-md hover:bg-gray-50 transition-colors">
          <ArrowLeft className="w-5 h-5 text-gray-500" />
        </Link>
        <div>
          <h1 className="text-2xl font-semibold text-gray-900">{isEditing ? "Edit Product" : "Add New Product"}</h1>
          <p className="text-gray-500 mt-1">Fill in the details to {isEditing ? "update the" : "create a new"} product in your store.</p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="flex flex-col gap-6">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          
          <div className="lg:col-span-2 space-y-8">
            {/* Basic Info */}
            <div className="bg-white p-6 rounded-lg border border-gray-200 shadow-sm space-y-6">
              <h2 className="text-lg font-medium text-gray-900 border-b border-gray-100 pb-3">Basic Information</h2>
              
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Product Name</label>
                  <input required type="text" name="name" value={formData.name} onChange={handleChange} className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-brand-charcoal focus:border-brand-charcoal" />
                </div>
                
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">SKU / Slug (Optional)</label>
                    <input type="text" name="slug" value={formData.slug} onChange={handleChange} className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-brand-charcoal focus:border-brand-charcoal" placeholder="Auto-generated if empty" />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Category</label>
                    <select required name="categoryId" value={formData.categoryId || ""} onChange={handleChange} className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-brand-charcoal focus:border-brand-charcoal">
                      <option value="" disabled>Select a category</option>
                      {categories.map(cat => (
                        <option key={cat.id} value={cat.id}>{cat.name}</option>
                      ))}
                    </select>
                  </div>
                </div>
                
                {/* Dynamic Subcategory Selection */}
                {(() => {
                  const selectedCat = categories.find(c => c.id === formData.categoryId);
                  if (selectedCat && (selectedCat as any).subcategories && (selectedCat as any).subcategories.length > 0) {
                    return (
                      <div className="mt-0">
                        <label className="block text-sm font-medium text-gray-700 mb-1">Subcategory <span className="text-gray-400 font-normal">(optional)</span></label>
                        <select name="subcategoryId" value={formData.subcategoryId || ""} onChange={handleChange} className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-brand-charcoal focus:border-brand-charcoal">
                          <option value="">None — directly in the category</option>
                          {(selectedCat as any).subcategories.map((sub: any) => (
                            <option key={sub.id} value={sub.id}>{sub.name}</option>
                          ))}
                        </select>
                      </div>
                    );
                  }
                  return null;
                })()}

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Full Description</label>
                  <textarea required name="description" value={formData.description} onChange={handleChange} rows={4} className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-brand-charcoal focus:border-brand-charcoal"></textarea>
                </div>
              </div>
            </div>

            {/* Images */}
            <div className="bg-white p-6 rounded-lg border border-gray-200 shadow-sm space-y-6">
              <h2 className="text-lg font-medium text-gray-900 border-b border-gray-100 pb-3">Images</h2>
              
              <label className="border-2 border-dashed border-gray-300 rounded-lg p-12 flex flex-col items-center justify-center text-gray-500 hover:bg-gray-50 transition-colors cursor-pointer relative">
                <input 
                  type="file" 
                  accept="image/jpeg,image/png,image/webp,image/gif,image/heic,image/heif,.heic,.heif"
                  onChange={handleImageUpload} 
                  className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                  disabled={uploadingImage}
                />
                <Upload className="w-8 h-8 mb-4 text-gray-400" />
                <p className="text-sm font-medium text-brand-charcoal">
                  {uploadingImage ? "Uploading..." : "Click to upload or drag and drop"}
                </p>
                <p className="text-xs mt-1">PNG, JPG, WEBP, GIF or HEIC (max. 10MB)</p>
              </label>

              <div className="grid grid-cols-3 sm:grid-cols-4 gap-4 mt-4">
                {formData.images?.map((img: string, i: number) => (
                  <div key={`${img}-${i}`} className="relative aspect-square rounded-md overflow-hidden border border-gray-200">
                    <img src={img} alt={`Product image ${i + 1}`} className="object-cover w-full h-full" />
                    {i === 0 && (
                      <span className="absolute bottom-1 left-1 bg-brand-charcoal/80 text-white text-[10px] px-1.5 py-0.5 rounded">Main</span>
                    )}
                    {/* Always visible (no hover needed, so it works on phones and tablets) */}
                    <button
                      type="button"
                      onClick={() => removeImage(i)}
                      aria-label={`Remove image ${i + 1}`}
                      title="Remove image"
                      className="absolute top-1.5 right-1.5 w-8 h-8 flex items-center justify-center bg-white rounded-full shadow-md border border-gray-200 hover:bg-red-50 transition-colors"
                    >
                      <X className="w-4 h-4 text-red-600" />
                    </button>
                  </div>
                ))}
              </div>
            </div>

            {/* Details */}
            <div className="bg-white p-6 rounded-lg border border-gray-200 shadow-sm space-y-6">
              <h2 className="text-lg font-medium text-gray-900 border-b border-gray-100 pb-3">Product Details</h2>
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Material</label>
                  <input type="text" name="material" value={formData.material} onChange={handleChange} className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-brand-charcoal focus:border-brand-charcoal" />
                </div>
              </div>
            </div>
          </div>

          <div className="space-y-8">
            {/* Pricing & Inventory */}
            <div className="bg-white p-6 rounded-lg border border-gray-200 shadow-sm space-y-6">
              <h2 className="text-lg font-medium text-gray-900 border-b border-gray-100 pb-3">Pricing & Inventory</h2>
              
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Price (₹)</label>
                  <input required type="number" min="0" step="1" name="price" value={formData.price ?? ""} onChange={handleChange} placeholder="e.g. 799" className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-brand-charcoal focus:border-brand-charcoal" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Compare-at Price (₹)</label>
                  <input type="number" min="0" step="1" name="originalPrice" value={formData.originalPrice ?? ""} onChange={handleChange} placeholder="Optional" className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-brand-charcoal focus:border-brand-charcoal" />
                </div>
                {!formData.hasVariants && (
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Stock Quantity</label>
                    <input required type="number" min="0" step="1" name="stock" value={formData.stock ?? ""} onChange={handleChange} placeholder="e.g. 10" className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-brand-charcoal focus:border-brand-charcoal" />
                  </div>
                )}
              </div>
            </div>

            {/* Variants */}
            <div className="bg-white p-6 rounded-lg border border-gray-200 shadow-sm space-y-6">
              <h2 className="text-lg font-medium text-gray-900 border-b border-gray-100 pb-3">Variants</h2>
              
              <label className="flex items-center gap-3">
                <input 
                  type="checkbox" 
                  checked={formData.hasVariants || false}
                  onChange={(e) => setFormData(prev => ({ ...prev, hasVariants: e.target.checked, variants: e.target.checked ? prev.variants || [] : [] }))}
                  className="w-4 h-4 text-brand-charcoal rounded border-gray-300 focus:ring-brand-charcoal" 
                />
                <span className="text-sm text-gray-700">This product has variants</span>
              </label>

              {formData.hasVariants && (
                <div className="space-y-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Variant Label</label>
                    <input 
                      type="text" 
                      value={formData.variantLabel || ""} 
                      onChange={(e) => setFormData(prev => ({ ...prev, variantLabel: e.target.value }))}
                      placeholder="e.g. Size, Color, Length"
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-brand-charcoal focus:border-brand-charcoal text-sm" 
                    />
                  </div>

                  <div className="space-y-3">
                    {(formData.variants || []).map((variant: any, idx: number) => (
                      <div key={idx} className="flex gap-2 items-center">
                        <input 
                          type="text" 
                          value={variant.name} 
                          onChange={(e) => {
                            const updated = [...(formData.variants || [])];
                            updated[idx] = { ...updated[idx], name: e.target.value };
                            setFormData(prev => ({ ...prev, variants: updated }));
                          }}
                          placeholder="e.g. 6mm"
                          className="flex-1 px-3 py-2 border border-gray-300 rounded-md text-sm" 
                        />
                        <input
                          type="number"
                          required
                          value={variant.stock ?? ""}
                          onChange={(e) => {
                            const updated = [...(formData.variants || [])];
                            updated[idx] = { ...updated[idx], stock: e.target.value };
                            setFormData(prev => ({ ...prev, variants: updated }));
                          }}
                          placeholder="Stock"
                          min="0"
                          step="1"
                          className="w-20 px-3 py-2 border border-gray-300 rounded-md text-sm" 
                        />
                        <button
                          type="button"
                          onClick={() => {
                            setFormData(prev => ({
                              ...prev,
                              variants: (prev.variants || []).filter((_: any, i: number) => i !== idx)
                            }));
                          }}
                          className="p-2 text-red-400 hover:text-red-600 transition-colors"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setFormData(prev => ({
                        ...prev,
                        variants: [...(prev.variants || []), { name: "", stock: "" }]
                      }));
                    }}
                    className="text-sm text-brand-charcoal font-medium hover:underline"
                  >
                    + Add Variant
                  </button>
                  
                  <p className="text-[10px] text-gray-400">When variants are enabled, each variant has its own stock. The product's total stock is the sum of all variant stocks.</p>
                </div>
              )}
            </div>

            {/* Features */}
            <div className="bg-white p-6 rounded-lg border border-gray-200 shadow-sm space-y-6">
              <h2 className="text-lg font-medium text-gray-900 border-b border-gray-100 pb-3">Features</h2>
              
              <div className="flex flex-col gap-3">
                {["Anti-Tarnish", "Water Resistant", "Skin Friendly", "Lightweight"].map(feature => (
                  <label key={feature} className="flex items-center gap-3">
                    <input 
                      type="checkbox" 
                      checked={formData.features?.includes(feature) || false}
                      onChange={() => handleFeatureToggle(feature)}
                      className="w-4 h-4 text-brand-charcoal rounded border-gray-300 focus:ring-brand-charcoal" 
                    />
                    <span className="text-sm text-gray-700">{feature}</span>
                  </label>
                ))}
              </div>
            </div>

            {/* Sizes — bracelets only */}
            {sizeConfigFor(categories.find(c => c.id === formData.categoryId)?.slug) && (
              <div className="bg-white p-6 rounded-lg border border-gray-200 shadow-sm space-y-4">
                <div className="border-b border-gray-100 pb-3">
                  <h2 className="text-lg font-medium text-gray-900">Sizes</h2>
                  <p className="text-xs text-gray-500 mt-1">
                    Tick every size this bracelet fits. Customers can filter the shop by size, and the sizes show on the product card and page.
                  </p>
                </div>
                <SizePicker
                  config={sizeConfigFor(categories.find(c => c.id === formData.categoryId)?.slug)!}
                  selected={formData.sizes || []}
                  onToggle={handleSizeToggle}
                />
              </div>
            )}

            {/* Status & Badges */}
            <div className="bg-white p-6 rounded-lg border border-gray-200 shadow-sm space-y-6">
              <h2 className="text-lg font-medium text-gray-900 border-b border-gray-100 pb-3">Status</h2>
              
              <div className="flex flex-col gap-3">
                <label className="flex items-center gap-3 pb-3 border-b border-gray-100">
                  <input
                    type="checkbox"
                    checked={formData.isActive ?? true}
                    onChange={(e) => setFormData(prev => ({ ...prev, isActive: e.target.checked }))}
                    className="w-4 h-4 text-brand-charcoal rounded border-gray-300 focus:ring-brand-charcoal"
                  />
                  <span className="text-sm text-gray-700">
                    <span className="font-medium">Active</span>
                    <span className="block text-xs text-gray-500">Untick to hide this product from the store</span>
                  </span>
                </label>
                <label className="flex items-center gap-3">
                  <input
                    type="checkbox"
                    checked={formData.isNew || false}
                    onChange={(e) => setFormData(prev => ({ ...prev, isNew: e.target.checked }))}
                    className="w-4 h-4 text-brand-charcoal rounded border-gray-300 focus:ring-brand-charcoal" 
                  />
                  <span className="text-sm text-gray-700">New Arrival</span>
                </label>
                <label className="flex items-center gap-3">
                  <input 
                    type="checkbox" 
                    checked={formData.isBestSeller || false}
                    onChange={(e) => setFormData(prev => ({ ...prev, isBestSeller: e.target.checked }))}
                    className="w-4 h-4 text-brand-charcoal rounded border-gray-300 focus:ring-brand-charcoal" 
                  />
                  <span className="text-sm text-gray-700">Best Seller</span>
                </label>
                <label className="flex items-center gap-3">
                  <input 
                    type="checkbox" 
                    checked={formData.isFeatured || false}
                    onChange={(e) => setFormData(prev => ({ ...prev, isFeatured: e.target.checked }))}
                    className="w-4 h-4 text-brand-charcoal rounded border-gray-300 focus:ring-brand-charcoal" 
                  />
                  <span className="text-sm text-gray-700">Featured</span>
                </label>
              </div>
            </div>

          </div>
        </div>


        <div className="pt-6 mt-8 border-t border-gray-200 flex justify-end gap-4">
          <Link href={backHref} className="px-6 py-2 border border-gray-300 bg-white rounded-md text-sm font-medium hover:bg-gray-50 transition-colors">
            Cancel
          </Link>
          <button type="submit" className="px-6 py-2 bg-gray-900 text-white rounded-md text-sm font-medium hover:bg-gray-800 transition-colors shadow-md">
            {isEditing ? "Update Product" : "Save Product"}
          </button>
        </div>
      </form>
    </div>
  );
}

"use client";

import { useState, useEffect } from "react";
import { Plus, Edit, Trash2, Image as ImageIcon, Loader2, Upload, Package } from "lucide-react";
import Image from "next/image";
import Link from "next/link";

type Subcategory = {
  id?: string;
  name: string;
  slug?: string;
};

type Category = {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  image: string | null;
  subcategories?: Subcategory[];
};

export default function AdminCategoriesPage() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formData, setFormData] = useState<{
    name: string;
    slug: string;
    description: string;
    image: string;
    subcategories: Subcategory[];
  }>({
    name: "",
    slug: "",
    description: "",
    image: "",
    subcategories: []
  });

  const fetchCategories = async () => {
    try {
      const res = await fetch("/api/categories");
      const data = await res.json();
      setCategories(data);
    } catch (error) {
      console.error("Failed to fetch categories", error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCategories();
  }, []);

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploading(true);
    const data = new FormData();
    data.append("file", file);

    try {
      const res = await fetch("/api/admin/upload", {
        method: "POST",
        body: data,
      });
      const result = await res.json();
      if (result.success) {
        setFormData(prev => ({ ...prev, image: result.url }));
      } else {
        alert("Upload failed: " + result.error);
      }
    } catch (error) {
      console.error("Upload error", error);
      alert("Error uploading image");
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    
    try {
      const url = editingId ? `/api/admin/categories/${editingId}` : "/api/admin/categories";
      const method = editingId ? "PUT" : "POST";
      
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formData)
      });
      
      const result = await res.json();
      if (result.success) {
        setShowModal(false);
        resetForm();
        fetchCategories();
      } else {
        alert("Failed to save: " + result.error);
      }
    } catch (error) {
      console.error("Save error", error);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Are you sure you want to delete this category?")) return;
    
    try {
      const res = await fetch(`/api/admin/categories/${id}`, { method: "DELETE" });
      const result = await res.json();
      if (result.success) {
        fetchCategories();
      }
    } catch (error) {
      console.error("Delete error", error);
    }
  };

  const openModal = (category?: Category) => {
    if (category) {
      setEditingId(category.id);
      setFormData({
        name: category.name,
        slug: category.slug,
        description: category.description || "",
        image: category.image || "",
        subcategories: category.subcategories || []
      });
    } else {
      resetForm();
    }
    setShowModal(true);
  };

  const resetForm = () => {
    setEditingId(null);
    setFormData({
      name: "",
      slug: "",
      description: "",
      image: "",
      subcategories: []
    });
  };

  if (loading) {
    return <div className="p-8 flex justify-center"><Loader2 className="animate-spin text-gray-400 w-8 h-8" /></div>;
  }

  return (
    <div className="p-6 md:p-8 max-w-6xl mx-auto">
      <div className="flex justify-between items-center mb-8">
        <h1 className="text-2xl font-bold text-gray-900">Categories</h1>
        <button 
          onClick={() => openModal()}
          className="bg-brand-charcoal hover:bg-gray-800 text-white px-4 py-2 rounded-lg flex items-center gap-2 transition-colors"
        >
          <Plus size={20} /> Add Category
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {categories.map(category => (
          <div key={category.id} className="bg-white rounded-xl overflow-hidden border border-gray-200 shadow-sm">
            <Link
              href={`/admin/products?category=${encodeURIComponent(category.id)}`}
              className="block h-48 relative bg-gray-50 flex items-center justify-center border-b border-gray-100 hover:opacity-90 transition-opacity"
              title={`View ${category.name} products`}
            >
              {category.image ? (
                <Image src={category.image} alt={category.name} fill className="object-cover" />
              ) : (
                <ImageIcon className="text-gray-300 w-12 h-12" />
              )}
            </Link>
            <div className="p-5">
              <h3 className="font-semibold text-lg text-gray-900 mb-1">
                <Link href={`/admin/products?category=${encodeURIComponent(category.id)}`} className="hover:underline" title={`View ${category.name} products`}>
                  {category.name}
                </Link>
              </h3>
              <p className="text-sm text-gray-500">/{category.slug}</p>
              {category.description && <p className="text-sm text-gray-600 mt-2 line-clamp-2">{category.description}</p>}
              <div className="mt-4 flex items-center justify-between gap-2">
                <Link
                  href={`/admin/products?category=${encodeURIComponent(category.id)}`}
                  className="text-sm text-brand-charcoal font-medium hover:underline inline-flex items-center gap-1.5"
                >
                  <Package size={15} /> View products
                </Link>
                <div className="flex gap-2">
                <button onClick={() => openModal(category)} className="p-2 bg-gray-100 hover:bg-gray-200 rounded-md text-gray-700 transition-colors">
                  <Edit size={16} />
                </button>
                <button onClick={() => handleDelete(category.id)} className="p-2 bg-red-50 hover:bg-red-100 rounded-md text-red-600 transition-colors">
                  <Trash2 size={16} />
                </button>
                </div>
              </div>
            </div>
          </div>
        ))}
        {categories.length === 0 && (
          <div className="col-span-full text-center py-12 text-gray-500 bg-white rounded-xl border border-dashed border-gray-300">
            No categories found. Create one to get started.
          </div>
        )}
      </div>

      {showModal && (
        <div className="fixed inset-0 bg-gray-900/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl p-6 w-full max-w-xl border border-gray-200 max-h-[90vh] overflow-y-auto shadow-xl">
            <h2 className="text-xl font-bold mb-6 text-gray-900">{editingId ? 'Edit Category' : 'New Category'}</h2>
            <form onSubmit={handleSubmit} className="space-y-5">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Cover Image</label>
                <div className="flex items-center gap-4">
                  <div className="w-24 h-24 bg-gray-50 border border-gray-200 flex items-center justify-center relative overflow-hidden rounded-lg">
                    {formData.image ? (
                      <Image src={formData.image} alt="Preview" fill className="object-cover" />
                    ) : (
                      <ImageIcon className="text-gray-300" />
                    )}
                  </div>
                  <div>
                    <input type="file" accept="image/*" onChange={handleImageUpload} className="hidden" id="imageUpload" />
                    <label htmlFor="imageUpload" className="bg-white border border-gray-300 hover:bg-gray-50 px-4 py-2 rounded-lg cursor-pointer text-sm inline-flex items-center gap-2 text-gray-700 shadow-sm transition-colors">
                      {uploading ? <Loader2 className="animate-spin w-4 h-4 text-brand-charcoal" /> : <Upload className="w-4 h-4" />}
                      Upload Image
                    </label>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Name</label>
                  <input required type="text" value={formData.name} onChange={e => setFormData({...formData, name: e.target.value})} className="w-full bg-white border border-gray-300 rounded-lg p-2.5 text-gray-900 focus:ring-2 focus:ring-brand-gold focus:border-brand-gold outline-none transition-all" placeholder="e.g. Rings" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Slug (auto-generated if empty)</label>
                  <input type="text" value={formData.slug} onChange={e => setFormData({...formData, slug: e.target.value})} className="w-full bg-white border border-gray-300 rounded-lg p-2.5 text-gray-900 focus:ring-2 focus:ring-brand-gold focus:border-brand-gold outline-none transition-all" placeholder="e.g. rings" />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Description (Optional)</label>
                <textarea rows={3} value={formData.description} onChange={e => setFormData({...formData, description: e.target.value})} className="w-full bg-white border border-gray-300 rounded-lg p-2.5 text-gray-900 focus:ring-2 focus:ring-brand-gold focus:border-brand-gold outline-none transition-all" placeholder="Brief description of this collection..." />
              </div>

              <div className="border-t border-gray-100 pt-4 mt-2">
                <div className="flex items-center justify-between mb-2">
                  <label className="block text-sm font-medium text-gray-700">Subcategories</label>
                  <button 
                    type="button" 
                    onClick={() => setFormData(prev => ({ ...prev, subcategories: [...prev.subcategories, { name: "" }] }))}
                    className="text-sm text-brand-gold hover:text-brand-charcoal flex items-center gap-1 font-medium"
                  >
                    <Plus size={14} /> Add Subcategory
                  </button>
                </div>
                <p className="text-xs text-gray-500 mb-3">Optional sub-groupings for this category (e.g., "Thin Wrist", "Standard Size").</p>
                
                {formData.subcategories.length > 0 ? (
                  <div className="space-y-2">
                    {formData.subcategories.map((sub, index) => (
                      <div key={index} className="flex items-center gap-2">
                        <input 
                          type="text" 
                          value={sub.name}
                          onChange={(e) => {
                            const newSubs = [...formData.subcategories];
                            newSubs[index] = { ...newSubs[index], name: e.target.value };
                            setFormData(prev => ({ ...prev, subcategories: newSubs }));
                          }}
                          className="flex-1 bg-white border border-gray-300 rounded-lg p-2 text-sm text-gray-900 focus:ring-2 focus:ring-brand-gold focus:border-brand-gold outline-none" 
                          placeholder="Subcategory Name" 
                          required
                        />
                        <button 
                          type="button" 
                          onClick={() => {
                            const newSubs = formData.subcategories.filter((_, i) => i !== index);
                            setFormData(prev => ({ ...prev, subcategories: newSubs }));
                          }}
                          className="p-2 text-red-500 hover:bg-red-50 rounded-lg transition-colors"
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-sm text-gray-400 italic bg-gray-50 border border-dashed border-gray-200 p-3 rounded-lg text-center">
                    No subcategories added.
                  </div>
                )}
              </div>

              <div className="flex justify-end gap-3 pt-6 mt-6 border-t border-gray-100">
                <button type="button" onClick={() => setShowModal(false)} className="px-5 py-2.5 bg-white border border-gray-300 hover:bg-gray-50 rounded-lg text-gray-700 font-medium transition-colors">Cancel</button>
                <button type="submit" disabled={saving || uploading} className="px-5 py-2.5 bg-brand-charcoal hover:bg-gray-800 rounded-lg text-white flex items-center gap-2 font-medium transition-colors disabled:opacity-50">
                  {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                  Save Category
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

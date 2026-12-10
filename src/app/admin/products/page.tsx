"use client";

import { useState, useMemo, useEffect, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { Search, Plus, Upload, MoreHorizontal, ChevronLeft, ChevronRight, Edit2, Trash2, Loader2, X } from "lucide-react";
import { sizeConfigFor, sortSizes, formatSizes } from "@/data/sizes";
import { SizePicker } from "@/components/admin/SizePicker";
import { StatusBadge } from "@/components/admin/StatusBadge";
import Link from "next/link";
import Image from "next/image";

function ProductsContent() {
  const searchParams = useSearchParams();
  const [products, setProducts] = useState<any[]>([]);
  const [categories, setCategories] = useState<{ id: string; name: string }[]>([]);
  // /admin/products?category=<id> (linked from the Categories page) shows only that category
  const [categoryFilter, setCategoryFilter] = useState(searchParams.get("category") || "");
  useEffect(() => { setCategoryFilter(searchParams.get("category") || ""); }, [searchParams]);
  const [loading, setLoading] = useState(true);

  const fetchProducts = () => {
    fetch('/api/admin/products')
      .then(res => res.json())
      .then(data => {
        if (Array.isArray(data)) {
          setProducts(data);
        } else if (data.products) {
          setProducts(data.products);
        }
        setLoading(false);
      })
      .catch(() => setLoading(false));
  };

  useEffect(() => {
    fetchProducts();
    fetch('/api/categories?fresh=1', { cache: 'no-store' })
      .then(res => res.json())
      .then(data => { if (Array.isArray(data)) setCategories(data.map((c: any) => ({ id: c.id, name: c.name }))); })
      .catch(() => {});
  }, []);
  
  const [search, setSearch] = useState(searchParams.get("q") || "");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [currentPage, setCurrentPage] = useState(Math.max(1, Number(searchParams.get("page")) || 1));
  const itemsPerPage = 10;

  // Editing state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editField, setEditField] = useState<"price" | "stock" | null>(null);
  const [editValue, setEditValue] = useState("");

  // Where the list currently is (category, search, page). Edit / Add Product pass it along so
  // saving brings you back here instead of the full product list.
  const listUrl = (() => {
    const q = new URLSearchParams();
    if (categoryFilter) q.set("category", categoryFilter);
    if (search.trim()) q.set("q", search.trim());
    if (currentPage > 1) q.set("page", String(currentPage));
    const qs = q.toString();
    return `/admin/products${qs ? `?${qs}` : ""}`;
  })();
  const withFrom = (path: string) => `${path}?from=${encodeURIComponent(listUrl)}`;

  // Bulk "Set sizes" dialog
  const [sizeModalOpen, setSizeModalOpen] = useState(false);
  const [bulkSizes, setBulkSizes] = useState<string[]>([]);
  const [applyingSizes, setApplyingSizes] = useState(false);

  // "Set Sizes" is offered only when every selected product is in the same bracelet category
  const bulkSizeConfig = useMemo(() => {
    const picked = products.filter(p => selectedIds.includes(p.id));
    if (picked.length === 0) return null;
    const slug = picked[0].categorySlug;
    return picked.every(p => p.categorySlug === slug) ? sizeConfigFor(slug) : null;
  }, [products, selectedIds]);

  const filteredProducts = useMemo(() => {
    return products.filter(p =>
      (!categoryFilter || p.categoryId === categoryFilter) &&
      (p.name.toLowerCase().includes(search.toLowerCase()) ||
        p.slug.toLowerCase().includes(search.toLowerCase()))
    );
  }, [products, search, categoryFilter]);

  const totalPages = Math.ceil(filteredProducts.length / itemsPerPage);
  const paginatedProducts = filteredProducts.slice(
    (currentPage - 1) * itemsPerPage,
    currentPage * itemsPerPage
  );

  const handleSelectAll = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.checked) {
      setSelectedIds(paginatedProducts.map(p => p.id));
    } else {
      setSelectedIds([]);
    }
  };

  const handleSelectOne = (id: string) => {
    if (selectedIds.includes(id)) {
      setSelectedIds(selectedIds.filter(selectedId => selectedId !== id));
    } else {
      setSelectedIds([...selectedIds, id]);
    }
  };

  // Returns an error message, or null on success
  const updateProductAPI = async (id: string, data: any): Promise<string | null> => {
    try {
      const res = await fetch(`/api/admin/products/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data)
      });
      if (res.ok) return null;
      const body = await res.json().catch(() => ({}));
      return body.error || 'Failed to update product';
    } catch {
      return 'Network error';
    }
  };

  const deleteProductAPI = async (id: string): Promise<string | null> => {
    try {
      const res = await fetch(`/api/admin/products/${id}`, { method: 'DELETE' });
      if (res.ok) return null;
      const body = await res.json().catch(() => ({}));
      return body.error || 'Failed to delete product';
    } catch {
      return 'Network error';
    }
  };

  // Run an action on many products and report failures
  const runForSelected = async (action: (id: string) => Promise<string | null>) => {
    const failures: string[] = [];
    for (const id of selectedIds) {
      const err = await action(id);
      if (err) {
        const name = products.find(p => p.id === id)?.name || id;
        failures.push(`${name}: ${err}`);
      }
    }
    setSelectedIds([]);
    fetchProducts();
    if (failures.length > 0) alert(`Some products could not be updated:\n\n${failures.join('\n')}`);
  };

  const handleBulkAction = async (action: string) => {
    if (selectedIds.length === 0) return;

    switch (action) {
      case "delete":
        if (confirm(`Are you sure you want to delete ${selectedIds.length} products?`)) {
          await runForSelected(deleteProductAPI);
        }
        break;
      case "activate":
      case "deactivate":
        await runForSelected(id => updateProductAPI(id, { isActive: action === "activate" }));
        break;
      case "update_price": {
        const newPrice = prompt("Enter new price for selected products:");
        if (newPrice && !isNaN(Number(newPrice)) && Number(newPrice) >= 0) {
          await runForSelected(id => updateProductAPI(id, { price: Math.round(Number(newPrice)) }));
        }
        break;
      }
      case "set_sizes":
        if (!bulkSizeConfig) {
          alert("Select bracelets from one category (Thin Wrist, Standard Size or Chain) to set sizes.");
          break;
        }
        setBulkSizes(bulkSizeConfig.regular); // the usual sizes pre-ticked; add exceptions on top
        setSizeModalOpen(true);
        break;
      case "update_stock": {
        const newStock = prompt("Enter new stock for selected products:");
        if (newStock && !isNaN(Number(newStock)) && Number(newStock) >= 0) {
          await runForSelected(async id => {
            // Stock of a product with variants is the sum of its variants
            if (products.find(p => p.id === id)?.hasVariants) return 'has variants — edit stock per variant on the product page';
            return updateProductAPI(id, { stock: Math.round(Number(newStock)) });
          });
        }
        break;
      }
    }
  };

  const applyBulkSizes = async () => {
    setApplyingSizes(true);
    await runForSelected(id => updateProductAPI(id, { sizes: bulkSizes }));
    setApplyingSizes(false);
    setSizeModalOpen(false);
  };

  const toggleActive = async (product: any) => {
    const err = await updateProductAPI(product.id, { isActive: !product.isActive });
    if (err) alert(err);
    fetchProducts();
  };

  const saveInlineEdit = async (product: any) => {
    const value = Math.round(Number(editValue));
    setEditingId(null);
    setEditField(null);
    if (editValue.trim() === "" || isNaN(value) || value < 0 || value === product[editField as string]) return;

    const err = await updateProductAPI(product.id, editField === "price" ? { price: value } : { stock: value });
    if (err) alert(err);
    fetchProducts();
  };

  const startInlineEdit = (product: any, field: "price" | "stock") => {
    if (field === "stock" && product.hasVariants) {
      alert("This product has variants. Edit the stock of each variant on the product page.");
      return;
    }
    setEditingId(product.id);
    setEditField(field);
    setEditValue(String(product[field] ?? ""));
  };

  if (loading) {
    return (
      <div className="flex justify-center items-center h-[70vh]">
        <Loader2 className="w-8 h-8 animate-spin text-brand-charcoal" />
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-gray-900">
            Products{categoryFilter && categories.find(c => c.id === categoryFilter) ? ` · ${categories.find(c => c.id === categoryFilter)!.name}` : ""}
          </h1>
          <p className="text-gray-500 mt-1">Manage your jewelry catalog.</p>
        </div>
        <div className="flex items-center gap-3">
          <Link href="/admin/products/import" className="btn-secondary flex items-center gap-2 py-2 px-4">
            <Upload className="w-4 h-4" /> Import Products
          </Link>
          <Link href={withFrom("/admin/products/new")} className="bg-brand-charcoal text-white hover:bg-gray-800 transition-colors rounded-md text-sm font-medium px-4 py-2 flex items-center gap-2">
            <Plus className="w-4 h-4" /> Add Product
          </Link>
        </div>
      </div>

      <div className="bg-white rounded-lg border border-gray-200 shadow-sm overflow-hidden flex flex-col">
        {/* Toolbar */}
        <div className="p-4 border-b border-gray-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-gray-50/50">
          <div className="flex items-center gap-2 bg-white border border-gray-300 px-3 py-2 rounded-md w-full sm:w-80 focus-within:ring-2 focus-within:ring-gray-200">
            <Search className="w-4 h-4 text-gray-400" />
            <input 
              type="text" 
              placeholder="Search products..." 
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setCurrentPage(1);
              }}
              className="bg-transparent border-none focus:outline-none text-sm w-full"
            />
          </div>

          <select
            value={categoryFilter}
            onChange={(e) => { setCategoryFilter(e.target.value); setCurrentPage(1); setSelectedIds([]); }}
            className="text-sm border border-gray-300 rounded-md px-3 py-2 bg-white focus:outline-none focus:ring-2 focus:ring-gray-200 w-full sm:w-56"
            aria-label="Filter by category"
          >
            <option value="">All categories</option>
            {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>

          {selectedIds.length > 0 && (
            <div className="flex items-center gap-3">
              <span className="text-sm text-gray-500">{selectedIds.length} selected</span>
              <select 
                onChange={(e) => handleBulkAction(e.target.value)}
                className="text-sm border-gray-300 rounded-md shadow-sm focus:border-brand-charcoal focus:ring-brand-charcoal"
                value=""
              >
                <option value="" disabled>Bulk Actions</option>
                <option value="update_price">Update Price</option>
                <option value="update_stock">Update Stock</option>
                {bulkSizeConfig && <option value="set_sizes">Set Sizes…</option>}
                <option value="activate">Activate</option>
                <option value="deactivate">Deactivate</option>
                <option value="delete">Delete</option>
              </select>
            </div>
          )}
        </div>

        {/* Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left whitespace-nowrap">
            <thead className="text-xs text-gray-500 uppercase bg-gray-50 border-b border-gray-200">
              <tr>
                <th className="px-6 py-4 w-10">
                  <input 
                    type="checkbox" 
                    className="rounded border-gray-300 text-brand-charcoal focus:ring-brand-charcoal"
                    checked={paginatedProducts.length > 0 && selectedIds.length === paginatedProducts.length}
                    onChange={handleSelectAll}
                  />
                </th>
                <th className="px-6 py-4 font-medium">Product</th>
                <th className="px-6 py-4 font-medium">Category</th>
                <th className="px-6 py-4 font-medium">Price</th>
                <th className="px-6 py-4 font-medium">Stock</th>
                <th className="px-6 py-4 font-medium">Status</th>
                <th className="px-6 py-4 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {paginatedProducts.map((product) => (
                <tr key={product.id} className="hover:bg-gray-50 transition-colors">
                  <td className="px-6 py-4">
                    <input 
                      type="checkbox" 
                      className="rounded border-gray-300 text-brand-charcoal focus:ring-brand-charcoal"
                      checked={selectedIds.includes(product.id)}
                      onChange={() => handleSelectOne(product.id)}
                    />
                  </td>
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-3">
                      <div className="w-20 h-20 relative rounded-md border border-gray-200 overflow-hidden bg-white flex-shrink-0">
                        {product.images?.[0] && (
                          <Image src={product.images[0]} alt={product.name} fill sizes="80px" className="object-cover" />
                        )}
                      </div>
                      <div>
                        <Link href={withFrom(`/admin/products/${product.id}`)} className="font-medium text-brand-charcoal hover:underline">
                          {product.name}
                        </Link>
                        <p className="text-xs text-gray-500">{product.slug}</p>
                        {product.sizes?.length > 0 && (
                          <p className="text-xs text-gray-500 mt-0.5">Size {formatSizes(product.sizes)}</p>
                        )}
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-4">{product.category}</td>
                  <td className="px-6 py-4">
                    {editingId === product.id && editField === "price" ? (
                      <input 
                        type="number" 
                        value={editValue} 
                        onChange={(e) => setEditValue(e.target.value)}
                        onBlur={() => saveInlineEdit(product)}
                        onKeyDown={(e) => e.key === 'Enter' && saveInlineEdit(product)}
                        autoFocus
                        className="w-24 px-2 py-1 text-sm border-gray-300 rounded focus:ring-brand-charcoal"
                      />
                    ) : (
                      <span 
                        className="cursor-pointer border-b border-dashed border-gray-400 hover:text-brand-gold transition-colors"
                        onClick={() => startInlineEdit(product, "price")}
                      >
                        ₹{product.price}
                      </span>
                    )}
                  </td>
                  <td className="px-6 py-4">
                    {editingId === product.id && editField === "stock" ? (
                      <input 
                        type="number" 
                        value={editValue} 
                        onChange={(e) => setEditValue(e.target.value)}
                        onBlur={() => saveInlineEdit(product)}
                        onKeyDown={(e) => e.key === 'Enter' && saveInlineEdit(product)}
                        autoFocus
                        className="w-20 px-2 py-1 text-sm border-gray-300 rounded focus:ring-brand-charcoal"
                      />
                    ) : (
                      <span 
                        className="cursor-pointer border-b border-dashed border-gray-400 hover:text-brand-gold transition-colors"
                        onClick={() => startInlineEdit(product, "stock")}
                      >
                        {product.stock}
                      </span>
                    )}
                  </td>
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => toggleActive(product)}
                        title={product.isActive ? "Click to deactivate (hide from store)" : "Click to activate (show in store)"}
                      >
                        <StatusBadge status={product.isActive ? "Active" : "Inactive"} className="cursor-pointer hover:opacity-80" />
                      </button>
                      {product.isActive && product.stock <= 0 && (
                        <span className="text-xs text-red-500">Out of stock</span>
                      )}
                    </div>
                  </td>
                  <td className="px-6 py-4 text-right">
                    <div className="flex items-center justify-end gap-2">
                      <Link href={withFrom(`/admin/products/${product.id}`)} className="p-2 text-gray-400 hover:text-gray-900 transition-colors">
                        <Edit2 className="w-4 h-4" />
                      </Link>
                      <button 
                        onClick={async () => {
                          if (!confirm(`Delete ${product.name}?`)) return;
                          const err = await deleteProductAPI(product.id);
                          if (err) alert(err);
                          fetchProducts();
                        }}
                        className="p-2 text-gray-400 hover:text-red-600 transition-colors"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              
              {paginatedProducts.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-6 py-12 text-center text-gray-500">
                    No products found{categoryFilter || search ? " matching your filters" : ""}.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="p-4 border-t border-gray-200 flex items-center justify-between text-sm text-gray-500">
          <div>
            Showing {(currentPage - 1) * itemsPerPage + 1} to {Math.min(currentPage * itemsPerPage, filteredProducts.length)} of {filteredProducts.length} products
          </div>
          <div className="flex items-center gap-2">
            <button 
              onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
              disabled={currentPage === 1}
              className="p-2 border border-gray-200 rounded hover:bg-gray-50 disabled:opacity-50"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button 
              onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
              disabled={currentPage === totalPages || totalPages === 0}
              className="p-2 border border-gray-200 rounded hover:bg-gray-50 disabled:opacity-50"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {sizeModalOpen && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg max-w-md w-full p-6 space-y-5">
            <div className="flex justify-between items-start">
              <div>
                <h2 className="text-lg font-semibold text-gray-900">Set sizes</h2>
                <p className="text-sm text-gray-500 mt-1">
                  Applies to the {selectedIds.length} selected product{selectedIds.length === 1 ? "" : "s"} and replaces their current sizes.
                </p>
              </div>
              <button onClick={() => setSizeModalOpen(false)} className="text-gray-400 hover:text-gray-900" aria-label="Close">
                <X className="w-5 h-5" />
              </button>
            </div>
            {bulkSizeConfig && (
              <SizePicker
                config={bulkSizeConfig}
                selected={bulkSizes}
                onToggle={(size) => setBulkSizes(prev => prev.includes(size) ? prev.filter(s => s !== size) : sortSizes([...prev, size]))}
              />
            )}
            {bulkSizes.length === 0 && (
              <p className="text-xs text-amber-700">No size ticked — this will remove sizes from the selected products.</p>
            )}
            <div className="flex justify-end gap-3 pt-2 border-t border-gray-100">
              <button onClick={() => setSizeModalOpen(false)} className="px-4 py-2 border border-gray-300 rounded-md text-sm font-medium text-gray-700 hover:bg-gray-50">
                Cancel
              </button>
              <button
                onClick={applyBulkSizes}
                disabled={applyingSizes}
                className="px-4 py-2 bg-brand-charcoal text-white rounded-md text-sm font-medium hover:bg-gray-800 disabled:opacity-50 flex items-center gap-2"
              >
                {applyingSizes && <Loader2 className="w-4 h-4 animate-spin" />}
                Apply to {selectedIds.length}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function ProductsPage() {
  return (
    <Suspense fallback={<div className="flex justify-center items-center h-[70vh]"><Loader2 className="w-8 h-8 animate-spin text-brand-charcoal" /></div>}>
      <ProductsContent />
    </Suspense>
  );
}

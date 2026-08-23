"use client";

import { useState, useMemo, useEffect, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { Product } from "@/data/products";
import { ProductCard } from "@/components/ui/ProductCard";
import { ProductGrid } from "@/components/ui/ProductGrid";
import { Breadcrumb } from "@/components/ui/Breadcrumb";
import { ProductFilters } from "@/components/shop/ProductFilters";
import { SortDropdown, SortOption } from "@/components/shop/SortDropdown";
import { Loader2 } from "lucide-react";

import { FilterDropdown } from "@/components/shop/FilterDropdown";

const FEATURES = ["Anti-Tarnish", "Water Resistant", "Skin Friendly", "Best Seller", "New"];

function ShopContent() {
  const searchParams = useSearchParams();
  const initialFilter = searchParams.get("filter");
  const initialCategory = searchParams.get("category");

  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<{id: string, name: string}[]>([]);
  const [loading, setLoading] = useState(true);

  const [selectedCategories, setSelectedCategories] = useState<string[]>(
    initialCategory ? [initialCategory.replace(/-/g, ' ').toLowerCase()] : []
  );
  
  const [selectedFeatures, setSelectedFeatures] = useState<string[]>(
    initialFilter === "new" ? ["New"] : initialFilter === "best-seller" ? ["Best Seller"] : []
  );
  
  const [sortBy, setSortBy] = useState<SortOption>("featured");

  useEffect(() => {
    const fetchData = async () => {
      try {
        setLoading(true);
        const [productsRes, categoriesRes] = await Promise.all([
          fetch('/api/products'),
          fetch('/api/categories')
        ]);
        
        if (productsRes.ok) {
          setProducts(await productsRes.json());
        }
        if (categoriesRes.ok) {
          setCategories(await categoriesRes.json());
        }
      } catch (error) {
        console.error('Failed to fetch data:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, []);

  const handleCategoryToggle = (categoryNameLower: string) => {
    setSelectedCategories((prev) =>
      prev.includes(categoryNameLower)
        ? prev.filter((id) => id !== categoryNameLower)
        : [...prev, categoryNameLower]
    );
  };

  const handleFeatureToggle = (feature: string) => {
    setSelectedFeatures((prev) =>
      prev.includes(feature)
        ? prev.filter((f) => f !== feature)
        : [...prev, feature]
    );
  };

  const filteredProducts = useMemo(() => {
    let result = [...products];

    if (selectedCategories.length > 0) {
      result = result.filter((p) => {
        const matchesCategory = selectedCategories.includes(p.category.toLowerCase());
        const matchesNewLaunches = selectedCategories.includes("new launches") && p.isNew;
        const matchesBestSellers = (selectedCategories.includes("best sellers") || selectedCategories.includes("best seller")) && p.isBestSeller;
        return matchesCategory || matchesNewLaunches || matchesBestSellers;
      });
    }

    if (selectedFeatures.length > 0) {
      result = result.filter((p) => {
        const hasFeatures = selectedFeatures.filter(f => f !== "New" && f !== "Best Seller").every(f => p.features?.includes(f));
        const hasNew = selectedFeatures.includes("New") ? p.isNew : true;
        const hasBestSeller = selectedFeatures.includes("Best Seller") ? p.isBestSeller : true;
        return hasFeatures && hasNew && hasBestSeller;
      });
    }

    switch (sortBy) {
      case "price-low":
        result.sort((a, b) => a.price - b.price);
        break;
      case "price-high":
        result.sort((a, b) => b.price - a.price);
        break;
      case "newest":
        result.sort((a, b) => (a.isNew === b.isNew ? 0 : a.isNew ? -1 : 1));
        break;
      case "best-selling":
        result.sort((a, b) => (a.isBestSeller === b.isBestSeller ? 0 : a.isBestSeller ? -1 : 1));
        break;
      case "featured":
      default:
        result.sort((a, b) => (a.isFeatured === b.isFeatured ? 0 : a.isFeatured ? -1 : 1));
        break;
    }

    return result;
  }, [products, selectedCategories, selectedFeatures, sortBy]);

  if (loading) {
    return (
      <div className="container mx-auto px-4 md:px-8 py-24 text-center">
        <Loader2 className="w-8 h-8 animate-spin text-gold-mid mx-auto" />
        <p className="text-gray-500 mt-4">Loading products...</p>
      </div>
    );
  }

  const categoryOptions = categories.map(c => ({ id: c.name.toLowerCase(), label: c.name }));
  const featureOptions = FEATURES.map(f => ({ id: f, label: f }));

  return (
    <div className="container mx-auto px-4 md:px-8 py-12">
      <Breadcrumb items={[{ label: "Home", href: "/" }, { label: initialCategory ? initialCategory.split('-').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ') : "Shop All" }]} />
      
      <div className="flex flex-col md:flex-row justify-between items-end md:items-center mb-8 gap-4">
        <div>
          <h1 className="font-serif text-4xl md:text-5xl font-medium mb-2">
            {initialCategory ? initialCategory.split('-').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ') : "Shop All Jewelry"}
          </h1>
          <p className="text-gray-500">Everyday pieces designed to shine longer. ({filteredProducts.length} items)</p>
        </div>
      </div>

      {/* HORIZONTAL FILTER BAR */}
      <div className="flex flex-wrap items-center justify-between gap-4 py-4 border-y border-gray-100 mb-8 z-20 relative">
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-sm font-medium text-gray-500 mr-2 hidden md:block">Filter By:</span>
          <FilterDropdown 
            label="Categories" 
            options={categoryOptions} 
            selectedValues={selectedCategories} 
            onChange={handleCategoryToggle} 
          />
          <FilterDropdown 
            label="Features" 
            options={featureOptions} 
            selectedValues={selectedFeatures} 
            onChange={handleFeatureToggle} 
          />
          {(selectedCategories.length > 0 || selectedFeatures.length > 0) && (
            <button 
              onClick={() => { setSelectedCategories([]); setSelectedFeatures([]); }}
              className="text-sm text-gray-500 hover:text-brand-gold transition-colors underline ml-2"
            >
              Clear All
            </button>
          )}
        </div>
        
        <SortDropdown value={sortBy} onChange={setSortBy} />
      </div>

      <div className="w-full">
        {filteredProducts.length > 0 ? (
          <ProductGrid columns={4}>
            {filteredProducts.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </ProductGrid>
        ) : (
          <div className="text-center py-24 text-gray-500">
            <p className="text-lg">No pieces found matching your criteria.</p>
            <button 
              onClick={() => {
                setSelectedCategories([]);
                setSelectedFeatures([]);
              }}
              className="btn-secondary mt-6"
            >
              Clear Filters
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

export default function ShopPage() {
  return (
    <Suspense fallback={<div className="container mx-auto px-4 py-24 text-center">Loading...</div>}>
      <ShopContent />
    </Suspense>
  );
}

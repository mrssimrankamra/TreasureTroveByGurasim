"use client";

import { inStockFirst } from "@/lib/stock";
import { useState, useMemo, useEffect, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { Product } from "@/data/products";
import { ProductCard } from "@/components/ui/ProductCard";
import { ProductGrid } from "@/components/ui/ProductGrid";
import { Breadcrumb } from "@/components/ui/Breadcrumb";
import { SortDropdown, SortOption } from "@/components/shop/SortDropdown";
import { Loader2 } from "lucide-react";

import { FilterDropdown } from "@/components/shop/FilterDropdown";
import { sortSizes } from "@/data/sizes";

const FEATURES = ["Anti-Tarnish", "Water Resistant", "Skin Friendly", "Best Seller", "New"];

/** Which page buttons to show: the first, the last, the current one and its neighbours, with "…" where pages are skipped */
function pageList(current: number, total: number): (number | "…")[] {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
  const pages = new Set<number>([1, total, current - 1, current, current + 1]);
  // near the ends, show a few more so the row doesn't jump around
  if (current <= 3) [2, 3, 4].forEach((n) => pages.add(n));
  if (current >= total - 2) [total - 1, total - 2, total - 3].forEach((n) => pages.add(n));
  const sorted = [...pages].filter((n) => n >= 1 && n <= total).sort((a, b) => a - b);
  const out: (number | "…")[] = [];
  sorted.forEach((n, i) => {
    if (i > 0 && n - sorted[i - 1] > 1) out.push(n - sorted[i - 1] === 2 ? sorted[i - 1] + 1 : "…");
    out.push(n);
  });
  return out;
}

function ShopContent() {
  const searchParams = useSearchParams();
  const initialFilter = searchParams.get("filter");
  const initialCategory = searchParams.get("category");
  const initialSub = searchParams.get("sub");
  // e.g. /shop?size=2.8 shows only pieces that fit size 2.8
  const initialSize = searchParams.get("size");
  // Set when the page is opened for a subcategory, e.g. /shop?category=bangle-bracelet&sub=thin-wrist-ikwg
  const [subcategoryInfo, setSubcategoryInfo] = useState<{ name: string; parentName: string; parentSlug: string } | null>(null);

  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<{id: string, name: string, slug: string}[]>([]);
  const [loading, setLoading] = useState(true);

  const [selectedCategories, setSelectedCategories] = useState<string[]>([]);
  const [selectedFeatures, setSelectedFeatures] = useState<string[]>(
    initialFilter === "new" ? ["New"] : initialFilter === "best-seller" ? ["Best Seller"] : []
  );

  const [selectedSizes, setSelectedSizes] = useState<string[]>(initialSize ? [initialSize] : []);

  const [sortBy, setSortBy] = useState<SortOption>("featured");
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 12;

  useEffect(() => {
    setCurrentPage(1);
  }, [selectedCategories, selectedFeatures, selectedSizes, sortBy]);

  useEffect(() => {
    const fetchData = async () => {
      try {
        setLoading(true);
        const [productsRes, categoriesRes] = await Promise.all([
          fetch('/api/products'),
          fetch('/api/categories')
        ]);

        let fetchedCategories = [];
        if (categoriesRes.ok) {
          fetchedCategories = await categoriesRes.json();
          setCategories(fetchedCategories);
        }

        if (productsRes.ok) {
          setProducts(await productsRes.json());
        }

        // Initialize subcategory from URL param (takes priority over the category)
        const matchedSub = initialSub
          ? fetchedCategories
              .flatMap((c: any) => (c.subcategories || []).map((sub: any) => ({ ...sub, parent: c })))
              .find((sub: any) => sub.slug.toLowerCase() === initialSub.toLowerCase())
          : null;

        if (matchedSub) {
          setSelectedCategories([`sub-${matchedSub.id}`]);
          setSubcategoryInfo({ name: matchedSub.name, parentName: matchedSub.parent.name, parentSlug: matchedSub.parent.slug });
        } else if (initialCategory) {
          const catStr = initialCategory.toLowerCase();
          // Try to find by slug first, then name
          const matchedCat = fetchedCategories.find((c: any) => c.slug.toLowerCase() === catStr || c.name.toLowerCase() === catStr);
          if (matchedCat) {
            setSelectedCategories([matchedCat.name.toLowerCase()]);
          } else {
            // Fallback for direct match
            setSelectedCategories([catStr.replace(/-/g, ' ')]);
          }
        }
      } catch (error) {
        console.error('Failed to fetch data:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [initialCategory, initialSub]);

  // One category at a time: picking one shows only that category (and picking it again shows everything)
  const handleCategoryToggle = (categoryNameLower: string) => {
    setSubcategoryInfo(null);
    setSelectedCategories((prev) => (prev.includes(categoryNameLower) ? [] : [categoryNameLower]));
  };

  const handleSizeToggle = (size: string) => {
    setSelectedSizes((prev) =>
      prev.includes(size) ? prev.filter((s) => s !== size) : [...prev, size]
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
        const matchesSubcategory = p.subcategoryId && selectedCategories.includes(`sub-${p.subcategoryId}`);
        const matchesNewLaunches = selectedCategories.includes("new launches") && p.isNew;
        const matchesBestSellers = (selectedCategories.includes("best sellers") || selectedCategories.includes("best seller")) && p.isBestSeller;
        return matchesCategory || matchesSubcategory || matchesNewLaunches || matchesBestSellers;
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

    // A piece matches if it fits ANY of the selected sizes
    if (selectedSizes.length > 0) {
      result = result.filter((p) => p.sizes?.some((s) => selectedSizes.includes(s)));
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

    // Sold-out pieces stay visible (tagged Sold Out) but always come after the ones that can be bought
    return inStockFirst(result);
  }, [products, selectedCategories, selectedFeatures, selectedSizes, sortBy]);

  if (loading) {
    return (
      <div className="container mx-auto px-4 md:px-8 py-24 text-center">
        <Loader2 className="w-8 h-8 animate-spin text-gold-mid mx-auto" />
        <p className="text-gray-500 mt-4">Loading products...</p>
      </div>
    );
  }

  const totalPages = Math.ceil(filteredProducts.length / itemsPerPage);
  const paginatedProducts = filteredProducts.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage);

  const categoryOptions = categories.flatMap((c: any) => {
    const opts = [{ id: c.name.toLowerCase(), label: c.name }];
    if (c.subcategories && c.subcategories.length > 0) {
      c.subcategories.forEach((sub: any) => {
        opts.push({ id: `sub-${sub.id}`, label: `└ ${sub.name}` });
      });
    }
    return opts;
  });
  const featureOptions = FEATURES.map(f => ({ id: f, label: f }));
  // The title follows the category chosen in the filter (until the data has loaded, the one in the address)
  const urlTitle = initialCategory ? initialCategory.split('-').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ') : "";
  const chosenOption = selectedCategories.length === 1 ? categoryOptions.find((o: any) => o.id === selectedCategories[0]) : undefined;
  const chosenName = loading ? urlTitle : chosenOption ? chosenOption.label.replace(/^└\s*/, '') : "";
  // Only sizes that at least one product in the current list actually has
  const sizeOptions = sortSizes(Array.from(new Set(products.flatMap((p) => p.sizes ?? [])))).map((s) => ({ id: s, label: `Size ${s}` }));

  return (
    <div className="container mx-auto px-4 md:px-8 py-12">
      <Breadcrumb
        items={
          subcategoryInfo
            ? [
                { label: "Home", href: "/" },
                { label: subcategoryInfo.parentName, href: `/shop?category=${encodeURIComponent(subcategoryInfo.parentSlug)}` },
                { label: subcategoryInfo.name },
              ]
            : [{ label: "Home", href: "/" }, { label: chosenName || "Shop All" }]
        }
      />

      <div className="flex flex-col md:flex-row justify-between items-end md:items-center mb-8 gap-4">
        <div>
          <h1 className="font-serif text-4xl md:text-5xl font-medium mb-2">
            {subcategoryInfo
              ? `${subcategoryInfo.name} · ${subcategoryInfo.parentName}`
              : chosenName || "Shop All Jewelry"}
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
            single
            allLabel="All jewellery"
            onClear={() => { setSubcategoryInfo(null); setSelectedCategories([]); }}
          />
          <FilterDropdown
            label="Features"
            options={featureOptions}
            selectedValues={selectedFeatures}
            onChange={handleFeatureToggle}
          />
          {sizeOptions.length > 0 && (
            <FilterDropdown
              label="Size"
              options={sizeOptions}
              selectedValues={selectedSizes}
              onChange={handleSizeToggle}
            />
          )}
          {(selectedCategories.length > 0 || selectedFeatures.length > 0 || selectedSizes.length > 0) && (
            <button
              onClick={() => { setSelectedCategories([]); setSubcategoryInfo(null); setSelectedFeatures([]); setSelectedSizes([]); }}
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
          <>
            <ProductGrid columns={4}>
              {paginatedProducts.map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </ProductGrid>

            {/* Pagination Controls: first page, the pages around the current one, last page, and "…" for the rest, so it fits a phone */}
            {totalPages > 1 && (
              <nav aria-label="Pages" className="mt-16 flex flex-col items-center gap-3">
                <div className="flex justify-center items-center gap-1 sm:gap-2">
                  <button
                    onClick={() => {
                      setCurrentPage((p) => Math.max(1, p - 1));
                      window.scrollTo({ top: 0, behavior: "smooth" });
                    }}
                    disabled={currentPage === 1}
                    aria-label="Previous page"
                    className="w-8 h-8 sm:w-10 sm:h-10 flex items-center justify-center border border-gray-200 rounded-full text-gray-500 hover:border-[#2d2d2d] hover:text-[#2d2d2d] disabled:opacity-30 disabled:hover:border-gray-200 transition-all"
                  >
                    &larr;
                  </button>
                  {pageList(currentPage, totalPages).map((item, i) =>
                    item === "…" ? (
                      <span key={`gap-${i}`} aria-hidden="true" className="w-5 sm:w-7 text-center text-gray-400 select-none">
                        …
                      </span>
                    ) : (
                      <button
                        key={item}
                        onClick={() => {
                          setCurrentPage(item);
                          window.scrollTo({ top: 0, behavior: "smooth" });
                        }}
                        aria-label={`Page ${item}`}
                        aria-current={currentPage === item ? "page" : undefined}
                        className={`w-8 h-8 sm:w-10 sm:h-10 flex items-center justify-center rounded-full text-sm font-medium transition-all ${
                          currentPage === item ? "bg-[#2d2d2d] text-white shadow-sm" : "text-gray-500 hover:bg-gray-100 hover:text-[#2d2d2d]"
                        }`}
                      >
                        {item}
                      </button>
                    )
                  )}
                  <button
                    onClick={() => {
                      setCurrentPage((p) => Math.min(totalPages, p + 1));
                      window.scrollTo({ top: 0, behavior: "smooth" });
                    }}
                    disabled={currentPage === totalPages}
                    aria-label="Next page"
                    className="w-8 h-8 sm:w-10 sm:h-10 flex items-center justify-center border border-gray-200 rounded-full text-gray-500 hover:border-[#2d2d2d] hover:text-[#2d2d2d] disabled:opacity-30 disabled:hover:border-gray-200 transition-all"
                  >
                    &rarr;
                  </button>
                </div>
                <p className="text-xs text-gray-500">
                  Page {currentPage} of {totalPages}
                </p>
              </nav>
            )}
          </>
        ) : (
          <div className="text-center py-24 text-gray-500">
            <p className="text-lg">No pieces found matching your criteria.</p>
            <button
              onClick={() => {
                setSelectedCategories([]); setSubcategoryInfo(null);
                setSelectedFeatures([]); setSelectedSizes([]);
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

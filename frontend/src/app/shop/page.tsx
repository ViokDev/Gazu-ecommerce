"use client";

import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { SlidersHorizontal, X } from "lucide-react";
import { ProductCard } from "@/components/product/ProductCard";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { apiFetch } from "@/lib/api";
import { cn } from "@/lib/utils";
import type { Product } from "@/types";

const CATEGORIES = [
  { label: "All", value: "" },
  { label: "Men", value: "men" },
  { label: "Women", value: "women" },
  { label: "Kids", value: "kids" },
  { label: "Beauty", value: "beauty" },
];

const SIZES = ["XS", "S", "M", "L", "XL", "One Size"];

const COLORS = [
  { name: "Espresso", hex: "#4A3728" },
  { name: "Noir", hex: "#111111" },
  { name: "Off White", hex: "#F5F4F0" },
  { name: "Washed Slate", hex: "#6B7278" },
  { name: "Stone Charcoal", hex: "#4F4E4B" },
  { name: "Oatmeal", hex: "#D6CFC2" },
  { name: "Charcoal", hex: "#2F2F2F" },
  { name: "Sand", hex: "#C8B89A" },
  { name: "Obsidian", hex: "#0F0F0F" },
];

const SORT_OPTIONS = [
  { label: "Featured", value: "featured" },
  { label: "Newest", value: "newest" },
  { label: "Price: Low to High", value: "price_asc" },
  { label: "Price: High to Low", value: "price_desc" },
];

interface FilterPanelProps {
  category: string;
  size: string;
  color: string;
  minPrice: string;
  maxPrice: string;
  isNewIn: boolean;
  isBestSeller: boolean;
  onUpdateParams: (updates: Record<string, string | null>) => void;
  onClearAll: () => void;
}

function FilterPanel({
  category,
  size,
  color,
  minPrice,
  maxPrice,
  isNewIn,
  isBestSeller,
  onUpdateParams,
  onClearAll,
}: FilterPanelProps) {
  const [customMin, setCustomMin] = useState(minPrice);
  const [customMax, setCustomMax] = useState(maxPrice);

  const activePricePreset = useMemo(() => {
    if (!minPrice && !maxPrice) return "all";
    if (!minPrice && maxPrice === "1500") return "under_1500";
    if (minPrice === "1500" && maxPrice === "3000") return "1500_3000";
    if (minPrice === "3000" && !maxPrice) return "above_3000";
    return "custom";
  }, [minPrice, maxPrice]);

  const handleApplyCustomPrice = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const cleanMin = customMin.trim();
    const cleanMax = customMax.trim();
    onUpdateParams({
      min_price: cleanMin || null,
      max_price: cleanMax || null,
    });
  };

  return (
    <div className="space-y-8">
      {/* Category */}
      <div className="space-y-3 border-b border-[#E5E4E0] pb-6">
        <h3 className="text-[11px] font-semibold tracking-[0.18em] text-[#111111] uppercase">
          CATEGORY
        </h3>
        <div className="flex flex-col space-y-2">
          {CATEGORIES.map((cat) => {
            const active = category.toLowerCase() === cat.value;
            return (
              <button
                key={cat.label}
                type="button"
                onClick={() =>
                  onUpdateParams({ category: cat.value || null })
                }
                className={cn(
                  "flex cursor-pointer items-center justify-between text-left text-xs transition-colors",
                  active
                    ? "font-semibold text-[#111111]"
                    : "text-[#666666] hover:text-[#111111]"
                )}
              >
                <span className="tracking-[0.06em] uppercase">{cat.label}</span>
                {active && <span className="h-1.5 w-1.5 bg-[#111111]" />}
              </button>
            );
          })}
        </div>
      </div>

      {/* Size */}
      <div className="space-y-3 border-b border-[#E5E4E0] pb-6">
        <h3 className="text-[11px] font-semibold tracking-[0.18em] text-[#111111] uppercase">
          SIZE
        </h3>
        <div className="grid grid-cols-3 gap-2">
          {SIZES.map((s) => {
            const active = size.toLowerCase() === s.toLowerCase();
            return (
              <button
                key={s}
                type="button"
                onClick={() => onUpdateParams({ size: active ? null : s })}
                className={cn(
                  "h-9 cursor-pointer rounded-none border px-2 text-[11px] font-medium tracking-[0.12em] uppercase transition-colors",
                  active
                    ? "border-[#111111] bg-[#111111] text-white"
                    : "border-[#E5E4E0] bg-white text-[#111111] hover:border-[#111111]"
                )}
              >
                {s}
              </button>
            );
          })}
        </div>
      </div>

      {/* Color */}
      <div className="space-y-3 border-b border-[#E5E4E0] pb-6">
        <h3 className="text-[11px] font-semibold tracking-[0.18em] text-[#111111] uppercase">
          COLOR
        </h3>
        <div className="flex flex-col space-y-2">
          {COLORS.map((c) => {
            const active = color.toLowerCase() === c.name.toLowerCase();
            return (
              <button
                key={c.name}
                type="button"
                onClick={() =>
                  onUpdateParams({ color: active ? null : c.name })
                }
                className={cn(
                  "flex cursor-pointer items-center gap-2.5 text-left text-xs transition-colors",
                  active
                    ? "font-semibold text-[#111111]"
                    : "text-[#666666] hover:text-[#111111]"
                )}
              >
                <span
                  className={cn(
                    "inline-block size-3 shrink-0 rounded-full border",
                    active ? "border-[#111111] ring-1 ring-[#111111]" : "border-[#E5E4E0]"
                  )}
                  style={{ backgroundColor: c.hex }}
                />
                <span>{c.name}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Price Range */}
      <div className="space-y-3 border-b border-[#E5E4E0] pb-6">
        <h3 className="text-[11px] font-semibold tracking-[0.18em] text-[#111111] uppercase">
          PRICE RANGE
        </h3>
        <div className="flex flex-col space-y-2 text-xs">
          <button
            type="button"
            onClick={() =>
              onUpdateParams({ min_price: null, max_price: null })
            }
            className={cn(
              "cursor-pointer text-left transition-colors",
              activePricePreset === "all"
                ? "font-semibold text-[#111111]"
                : "text-[#666666] hover:text-[#111111]"
            )}
          >
            All Prices
          </button>
          <button
            type="button"
            onClick={() =>
              onUpdateParams({ min_price: null, max_price: "1500" })
            }
            className={cn(
              "cursor-pointer text-left transition-colors",
              activePricePreset === "under_1500"
                ? "font-semibold text-[#111111]"
                : "text-[#666666] hover:text-[#111111]"
            )}
          >
            Under ₹1,500
          </button>
          <button
            type="button"
            onClick={() =>
              onUpdateParams({ min_price: "1500", max_price: "3000" })
            }
            className={cn(
              "cursor-pointer text-left transition-colors",
              activePricePreset === "1500_3000"
                ? "font-semibold text-[#111111]"
                : "text-[#666666] hover:text-[#111111]"
            )}
          >
            ₹1,500 – ₹3,000
          </button>
          <button
            type="button"
            onClick={() =>
              onUpdateParams({ min_price: "3000", max_price: null })
            }
            className={cn(
              "cursor-pointer text-left transition-colors",
              activePricePreset === "above_3000"
                ? "font-semibold text-[#111111]"
                : "text-[#666666] hover:text-[#111111]"
            )}
          >
            Above ₹3,000
          </button>
        </div>

        <form onSubmit={handleApplyCustomPrice} className="pt-2">
          <div className="flex items-center gap-2">
            <input
              type="number"
              min={0}
              value={customMin}
              onChange={(e) => setCustomMin(e.target.value)}
              placeholder="MIN"
              aria-label="Minimum price"
              className="h-8 w-full rounded-none border border-[#E5E4E0] bg-white px-2 text-xs text-[#111111] placeholder:text-[#666666] focus:border-[#111111] focus:outline-none"
            />
            <span className="text-xs text-[#666666]">–</span>
            <input
              type="number"
              min={0}
              value={customMax}
              onChange={(e) => setCustomMax(e.target.value)}
              placeholder="MAX"
              aria-label="Maximum price"
              className="h-8 w-full rounded-none border border-[#E5E4E0] bg-white px-2 text-xs text-[#111111] placeholder:text-[#666666] focus:border-[#111111] focus:outline-none"
            />
          </div>
          <button
            type="submit"
            className="mt-2 h-8 w-full cursor-pointer rounded-none border border-[#111111] bg-white text-[10px] font-semibold tracking-[0.18em] text-[#111111] uppercase transition-colors hover:bg-[#111111] hover:text-white"
          >
            APPLY PRICE
          </button>
        </form>
      </div>

      {/* Collection */}
      <div className="space-y-3 pb-2">
        <h3 className="text-[11px] font-semibold tracking-[0.18em] text-[#111111] uppercase">
          COLLECTION
        </h3>
        <div className="space-y-2.5">
          <label className="flex cursor-pointer items-center gap-2.5 text-xs text-[#111111]">
            <Checkbox
              checked={isNewIn}
              onCheckedChange={(checked) =>
                onUpdateParams({ is_new_in: checked ? "true" : null })
              }
              className="rounded-none border-[#111111]"
            />
            <span>New In</span>
          </label>
          <label className="flex cursor-pointer items-center gap-2.5 text-xs text-[#111111]">
            <Checkbox
              checked={isBestSeller}
              onCheckedChange={(checked) =>
                onUpdateParams({ is_best_seller: checked ? "true" : null })
              }
              className="rounded-none border-[#111111]"
            />
            <span>Best Sellers</span>
          </label>
        </div>
      </div>

      <button
        type="button"
        onClick={onClearAll}
        className="h-9 w-full cursor-pointer rounded-none border border-[#E5E4E0] bg-[#F7F6F3] text-[10px] font-semibold tracking-[0.18em] text-[#111111] uppercase transition-colors hover:border-[#111111]"
      >
        RESET ALL FILTERS
      </button>
    </div>
  );
}

function ShopContent() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const category = searchParams.get("category") ?? "";
  const search = searchParams.get("search") ?? "";
  const size = searchParams.get("size") ?? "";
  const color = searchParams.get("color") ?? "";
  const minPrice = searchParams.get("min_price") ?? "";
  const maxPrice = searchParams.get("max_price") ?? "";
  const isBestSeller = searchParams.get("is_best_seller") === "true";
  const isNewIn = searchParams.get("is_new_in") === "true";
  const sort = searchParams.get("sort") ?? "featured";

  const [products, setProducts] = useState<Product[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [fetchedKey, setFetchedKey] = useState<string | null>(null);
  const [reloadNonce, setReloadNonce] = useState(0);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  const apiQuery = useMemo(() => {
    const params = new URLSearchParams();
    if (category) params.set("category", category);
    if (search) params.set("search", search);
    if (size) params.set("size", size);
    if (color) params.set("color", color);
    if (minPrice) params.set("min_price", minPrice);
    if (maxPrice) params.set("max_price", maxPrice);
    if (isBestSeller) params.set("is_best_seller", "true");
    if (isNewIn) params.set("is_new_in", "true");
    if (sort) params.set("sort", sort);
    return params.toString();
  }, [
    category,
    search,
    size,
    color,
    minPrice,
    maxPrice,
    isBestSeller,
    isNewIn,
    sort,
  ]);

  const requestKey = `${apiQuery}::${reloadNonce}`;
  const isLoading = fetchedKey !== requestKey;

  useEffect(() => {
    let cancelled = false;
    const path = apiQuery ? `/products?${apiQuery}` : "/products";

    apiFetch<Product[]>(path)
      .then((data) => {
        if (!cancelled) {
          setProducts(data ?? []);
          setError(null);
          setFetchedKey(requestKey);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setProducts([]);
          setError("Unable to load catalog products right now.");
          setFetchedKey(requestKey);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [apiQuery, requestKey]);

  const updateParams = useCallback(
    (updates: Record<string, string | null>) => {
      const next = new URLSearchParams(searchParams.toString());
      for (const [key, value] of Object.entries(updates)) {
        if (value === null || value === "") {
          next.delete(key);
        } else {
          next.set(key, value);
        }
      }
      const qs = next.toString();
      router.replace(qs ? `/shop?${qs}` : "/shop", { scroll: false });
    },
    [router, searchParams]
  );

  const clearAllFilters = useCallback(() => {
    router.replace("/shop", { scroll: false });
  }, [router]);

  const pageTitle = useMemo(() => {
    if (search) return `SEARCH: "${search.toUpperCase()}"`;
    if (category) return category.toUpperCase();
    if (isNewIn) return "NEW IN";
    if (isBestSeller) return "BEST SELLERS";
    return "ALL PIECES";
  }, [category, search, isNewIn, isBestSeller]);

  const activeChips = useMemo(() => {
    const chips: { label: string; onRemove: () => void }[] = [];
    if (category) {
      chips.push({
        label: `CATEGORY: ${category.toUpperCase()}`,
        onRemove: () => updateParams({ category: null }),
      });
    }
    if (search) {
      chips.push({
        label: `SEARCH: ${search}`,
        onRemove: () => updateParams({ search: null }),
      });
    }
    if (size) {
      chips.push({
        label: `SIZE: ${size.toUpperCase()}`,
        onRemove: () => updateParams({ size: null }),
      });
    }
    if (color) {
      chips.push({
        label: `COLOR: ${color.toUpperCase()}`,
        onRemove: () => updateParams({ color: null }),
      });
    }
    if (minPrice || maxPrice) {
      const priceLabel =
        minPrice && maxPrice
          ? `PRICE: ₹${minPrice} – ₹${maxPrice}`
          : minPrice
            ? `PRICE: ≥ ₹${minPrice}`
            : `PRICE: ≤ ₹${maxPrice}`;
      chips.push({
        label: priceLabel,
        onRemove: () => updateParams({ min_price: null, max_price: null }),
      });
    }
    if (isNewIn) {
      chips.push({
        label: "COLLECTION: NEW IN",
        onRemove: () => updateParams({ is_new_in: null }),
      });
    }
    if (isBestSeller) {
      chips.push({
        label: "COLLECTION: BEST SELLERS",
        onRemove: () => updateParams({ is_best_seller: null }),
      });
    }
    return chips;
  }, [
    category,
    search,
    size,
    color,
    minPrice,
    maxPrice,
    isNewIn,
    isBestSeller,
    updateParams,
  ]);

  return (
    <div className="bg-white py-10 sm:py-12">
      <div className="mx-auto max-w-[1440px] px-4 sm:px-8 lg:px-12">
        {/* Page Header */}
        <div className="border-b border-[#E5E4E0] pb-6">
          <Breadcrumb>
            <BreadcrumbList className="text-[11px] tracking-[0.16em] text-[#666666] uppercase">
              <BreadcrumbItem>
                <BreadcrumbLink asChild>
                  <Link href="/">HOME</Link>
                </BreadcrumbLink>
              </BreadcrumbItem>
              <BreadcrumbSeparator />
              {category ? (
                <>
                  <BreadcrumbItem>
                    <BreadcrumbLink asChild>
                      <Link href="/shop">SHOP</Link>
                    </BreadcrumbLink>
                  </BreadcrumbItem>
                  <BreadcrumbSeparator />
                  <BreadcrumbItem>
                    <BreadcrumbPage className="font-medium text-[#111111]">
                      {category.toUpperCase()}
                    </BreadcrumbPage>
                  </BreadcrumbItem>
                </>
              ) : (
                <BreadcrumbItem>
                  <BreadcrumbPage className="font-medium text-[#111111]">
                    SHOP
                  </BreadcrumbPage>
                </BreadcrumbItem>
              )}
            </BreadcrumbList>
          </Breadcrumb>

          <div className="mt-4 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <h1 className="font-heading text-2xl font-bold tracking-[0.14em] text-[#111111] uppercase sm:text-3xl">
                {pageTitle}
              </h1>
              <p className="mt-1.5 text-[11px] tracking-[0.18em] text-[#666666] uppercase">
                {isLoading
                  ? "LOADING PIECES..."
                  : `${products.length} ${products.length === 1 ? "ITEM" : "ITEMS"}`}
              </p>
            </div>

            {/* Toolbar Right: Mobile Filter Sheet + Sort Select */}
            <div className="flex items-center gap-3">
              <Sheet
                open={mobileFiltersOpen}
                onOpenChange={setMobileFiltersOpen}
              >
                <SheetTrigger asChild>
                  <button
                    type="button"
                    className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-none border border-[#111111] bg-white px-4 text-[11px] font-semibold tracking-[0.16em] text-[#111111] uppercase lg:hidden"
                  >
                    <SlidersHorizontal className="size-3.5" strokeWidth={1.5} />
                    <span>FILTERS</span>
                  </button>
                </SheetTrigger>
                <SheetContent
                  side="left"
                  className="w-80 overflow-y-auto rounded-none border-r border-[#E5E4E0] bg-white p-0 shadow-none"
                >
                  <SheetHeader className="border-b border-[#E5E4E0] px-6 py-4 text-left">
                    <SheetTitle className="font-heading text-sm font-bold tracking-[0.18em] text-[#111111] uppercase">
                      FILTERS
                    </SheetTitle>
                  </SheetHeader>
                  <div className="p-6">
                    <FilterPanel
                      key={`mobile-${minPrice}-${maxPrice}`}
                      category={category}
                      size={size}
                      color={color}
                      minPrice={minPrice}
                      maxPrice={maxPrice}
                      isNewIn={isNewIn}
                      isBestSeller={isBestSeller}
                      onUpdateParams={(updates) => {
                        updateParams(updates);
                        setMobileFiltersOpen(false);
                      }}
                      onClearAll={() => {
                        clearAllFilters();
                        setMobileFiltersOpen(false);
                      }}
                    />
                  </div>
                </SheetContent>
              </Sheet>

              <div className="flex items-center gap-2">
                <span className="hidden text-[10px] font-medium tracking-[0.18em] text-[#666666] uppercase sm:inline">
                  SORT BY
                </span>
                <Select
                  value={sort}
                  onValueChange={(value) => updateParams({ sort: value })}
                >
                  <SelectTrigger
                    aria-label="Sort products"
                    className="h-10 min-w-44 rounded-none border border-[#E5E4E0] bg-white px-3 text-xs font-medium text-[#111111] shadow-none focus-visible:border-[#111111] focus-visible:ring-0"
                  >
                    <SelectValue placeholder="Featured" />
                  </SelectTrigger>
                  <SelectContent className="rounded-none border border-[#E5E4E0] bg-white shadow-none ring-0">
                    {SORT_OPTIONS.map((opt) => (
                      <SelectItem
                        key={opt.value}
                        value={opt.value}
                        className="rounded-none text-xs"
                      >
                        {opt.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          </div>
        </div>

        {/* Main Content: Sidebar + Product Grid */}
        <div className="mt-8 flex flex-col gap-10 lg:flex-row">
          {/* Desktop Sidebar Filter */}
          <aside className="hidden w-64 shrink-0 lg:block">
            <FilterPanel
              key={`desktop-${minPrice}-${maxPrice}`}
              category={category}
              size={size}
              color={color}
              minPrice={minPrice}
              maxPrice={maxPrice}
              isNewIn={isNewIn}
              isBestSeller={isBestSeller}
              onUpdateParams={updateParams}
              onClearAll={clearAllFilters}
            />
          </aside>

          {/* Product Grid Column */}
          <div className="min-w-0 flex-1">
            {/* Active Filter Chips */}
            {activeChips.length > 0 && (
              <div className="mb-6 flex flex-wrap items-center gap-2">
                {activeChips.map((chip) => (
                  <button
                    key={chip.label}
                    type="button"
                    onClick={chip.onRemove}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-none border border-[#E5E4E0] bg-[#F3F2EE] px-3 py-1.5 text-[10px] font-medium tracking-[0.14em] text-[#111111] uppercase transition-colors hover:border-[#111111]"
                  >
                    <span>{chip.label}</span>
                    <X className="size-3" strokeWidth={1.5} />
                  </button>
                ))}
                <button
                  type="button"
                  onClick={clearAllFilters}
                  className="ml-1 cursor-pointer border-b border-[#111111] pb-0.5 text-[10px] font-semibold tracking-[0.16em] text-[#111111] uppercase hover:opacity-70"
                >
                  CLEAR ALL
                </button>
              </div>
            )}

            {isLoading ? (
              <div className="grid grid-cols-2 gap-5 md:grid-cols-3">
                {Array.from({ length: 6 }).map((_, idx) => (
                  <div key={idx} className="space-y-3">
                    <Skeleton className="aspect-[3/4] w-full rounded-none bg-[#F3F2EE]" />
                    <Skeleton className="h-4 w-3/4 rounded-none bg-[#F3F2EE]" />
                    <Skeleton className="h-3 w-1/3 rounded-none bg-[#F3F2EE]" />
                  </div>
                ))}
              </div>
            ) : error ? (
              <div className="border border-[#E5E4E0] bg-[#F7F6F3] p-12 text-center">
                <p className="text-sm text-[#111111]">{error}</p>
                <button
                  type="button"
                  onClick={() => setReloadNonce((n) => n + 1)}
                  className="mt-4 inline-flex h-10 cursor-pointer items-center justify-center bg-[#111111] px-6 text-[11px] font-semibold tracking-[0.18em] text-white uppercase"
                >
                  RETRY
                </button>
              </div>
            ) : products.length === 0 ? (
              <div className="border border-[#E5E4E0] bg-[#F7F6F3] px-6 py-16 text-center">
                <p className="font-heading text-base font-bold tracking-[0.14em] text-[#111111] uppercase">
                  No pieces found matching your selection
                </p>
                <p className="mt-2 text-xs text-[#666666]">
                  Try clearing one or more filters to explore the full GAZU
                  collection.
                </p>
                <button
                  type="button"
                  onClick={clearAllFilters}
                  className="mt-6 inline-flex h-11 cursor-pointer items-center justify-center rounded-none bg-[#111111] px-8 text-[11px] font-semibold tracking-[0.18em] text-white uppercase transition-colors hover:bg-[#262626]"
                >
                  RESET FILTERS
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-5 md:grid-cols-3">
                {products.map((product) => (
                  <ProductCard key={product.id} product={product} />
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function ShopFallback() {
  return (
    <div className="bg-white py-10 sm:py-12">
      <div className="mx-auto max-w-[1440px] px-4 sm:px-8 lg:px-12">
        <Skeleton className="h-8 w-48 rounded-none bg-[#F3F2EE]" />
        <div className="mt-8 grid grid-cols-2 gap-5 md:grid-cols-3 lg:grid-cols-4">
          {Array.from({ length: 8 }).map((_, idx) => (
            <Skeleton
              key={idx}
              className="aspect-[3/4] w-full rounded-none bg-[#F3F2EE]"
            />
          ))}
        </div>
      </div>
    </div>
  );
}

export default function ShopPage() {
  return (
    <Suspense fallback={<ShopFallback />}>
      <ShopContent />
    </Suspense>
  );
}

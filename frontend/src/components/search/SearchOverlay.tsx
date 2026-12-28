"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight, Search, X } from "lucide-react";
import { useApp } from "@/context/AppContext";
import { ApiError, apiFetch, formatINR } from "@/lib/api";
import { Skeleton } from "@/components/ui/skeleton";
import type { Product } from "@/types";

const TRENDING_SEARCHES = ["Trench", "Heavyweight Tee", "Overshirt", "Balm"];

export function SearchOverlay() {
  const { isSearchOpen, setIsSearchOpen } = useApp();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Product[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hasSearched, setHasSearched] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!isSearchOpen) {
      return;
    }

    const focusTimer = window.setTimeout(() => {
      inputRef.current?.focus();
    }, 50);

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsSearchOpen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      window.clearTimeout(focusTimer);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isSearchOpen, setIsSearchOpen]);

  const handleQueryChange = (nextQuery: string) => {
    setQuery(nextQuery);
    const trimmed = nextQuery.trim();
    if (!trimmed) {
      setResults([]);
      setError(null);
      setIsLoading(false);
      setHasSearched(false);
    } else {
      setIsLoading(true);
      setError(null);
    }
  };

  useEffect(() => {
    if (!isSearchOpen) {
      return;
    }

    const trimmed = query.trim();
    if (!trimmed) {
      return;
    }

    let cancelled = false;

    const debounceTimer = window.setTimeout(async () => {
      try {
        const products = await apiFetch<Product[]>(
          `/products?search=${encodeURIComponent(trimmed)}`
        );
        if (!cancelled) {
          setResults(products ?? []);
          setHasSearched(true);
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof ApiError
              ? err.message
              : "Unable to search products right now."
          );
          setResults([]);
          setHasSearched(true);
        }
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    }, 300);

    return () => {
      cancelled = true;
      window.clearTimeout(debounceTimer);
    };
  }, [query, isSearchOpen]);

  if (!isSearchOpen) {
    return null;
  }

  const closeOverlay = () => {
    setIsSearchOpen(false);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Search GAZU catalog"
      className="fixed inset-0 z-50 flex flex-col bg-black/35"
      onClick={closeOverlay}
    >
      <div
        className="max-h-[90vh] w-full overflow-y-auto border-b border-[#E5E4E0] bg-white"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mx-auto max-w-[1440px] px-4 py-6 sm:px-8 lg:px-12">
          {/* Search Input Bar */}
          <div className="flex items-center gap-3 border-b border-[#111111] pb-3">
            <Search className="size-5 shrink-0 text-[#111111]" strokeWidth={1.5} />
            <input
              ref={inputRef}
              type="text"
              value={query}
              onChange={(e) => handleQueryChange(e.target.value)}
              placeholder="SEARCH FOR TRENCH, OVERSHIRT, BALM..."
              aria-label="Search products"
              className="w-full bg-transparent text-sm tracking-[0.06em] text-[#111111] placeholder:text-[#666666] focus:outline-none"
            />
            {query && (
              <button
                type="button"
                onClick={() => handleQueryChange("")}
                className="cursor-pointer px-2 text-[10px] font-medium tracking-[0.18em] text-[#666666] uppercase hover:text-[#111111]"
              >
                CLEAR
              </button>
            )}
            <button
              type="button"
              onClick={closeOverlay}
              aria-label="Close search"
              className="cursor-pointer p-1 text-[#111111] transition-opacity hover:opacity-60"
            >
              <X className="size-5" strokeWidth={1.5} />
            </button>
          </div>

          {/* Body */}
          <div className="pt-6 pb-2">
            {!query.trim() ? (
              <div className="space-y-4">
                <p className="text-[11px] font-medium tracking-[0.18em] text-[#666666] uppercase">
                  TRENDING SEARCHES
                </p>
                <div className="flex flex-wrap gap-2.5">
                  {TRENDING_SEARCHES.map((term) => (
                    <button
                      key={term}
                      type="button"
                      onClick={() => handleQueryChange(term)}
                      className="cursor-pointer rounded-none border border-[#E5E4E0] bg-[#F3F2EE] px-4 py-2 text-[11px] font-medium tracking-[0.16em] text-[#111111] uppercase transition-colors hover:border-[#111111] hover:bg-[#111111] hover:text-white"
                    >
                      {term}
                    </button>
                  ))}
                </div>
              </div>
            ) : isLoading ? (
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
                {Array.from({ length: 4 }).map((_, idx) => (
                  <div key={idx} className="space-y-2.5">
                    <Skeleton className="aspect-[3/4] w-full rounded-none bg-[#EAE9E4]" />
                    <Skeleton className="h-3 w-20 rounded-none bg-[#EAE9E4]" />
                    <Skeleton className="h-4 w-3/4 rounded-none bg-[#EAE9E4]" />
                    <Skeleton className="h-3 w-16 rounded-none bg-[#EAE9E4]" />
                  </div>
                ))}
              </div>
            ) : error ? (
              <div className="border border-[#E5E4E0] bg-[#F7F6F3] p-8 text-center">
                <p className="text-xs text-[#DC2626]">{error}</p>
              </div>
            ) : hasSearched && results.length === 0 ? (
              <div className="border border-[#E5E4E0] bg-[#F7F6F3] p-10 text-center">
                <p className="text-sm font-medium text-[#111111]">
                  No pieces found for &ldquo;{query.trim()}&rdquo;
                </p>
                <p className="mt-1 text-xs text-[#666666]">
                  Try another keyword or browse one of our trending searches.
                </p>
                <div className="mt-5 flex flex-wrap justify-center gap-2">
                  {TRENDING_SEARCHES.map((term) => (
                    <button
                      key={term}
                      type="button"
                      onClick={() => handleQueryChange(term)}
                      className="cursor-pointer border border-[#E5E4E0] bg-white px-3 py-1.5 text-[10px] tracking-[0.16em] text-[#111111] uppercase hover:border-[#111111]"
                    >
                      {term}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <p className="text-[11px] font-medium tracking-[0.18em] text-[#666666] uppercase">
                    RESULTS ({results.length})
                  </p>
                  <Link
                    href={`/shop?search=${encodeURIComponent(query.trim())}`}
                    onClick={closeOverlay}
                    className="inline-flex items-center gap-1.5 border-b border-[#111111] pb-0.5 text-[11px] font-medium tracking-[0.16em] text-[#111111] uppercase hover:opacity-70"
                  >
                    <span>VIEW ALL IN SHOP</span>
                    <ArrowRight className="size-3.5" strokeWidth={1.5} />
                  </Link>
                </div>

                <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
                  {results.slice(0, 8).map((product) => (
                    <Link
                      key={product.id}
                      href={`/products/${product.slug}`}
                      onClick={closeOverlay}
                      className="group block rounded-none border border-[#E5E4E0] bg-white transition-colors hover:border-[#111111]"
                    >
                      <div className="relative aspect-[3/4] w-full overflow-hidden bg-[#EAE9E4]">
                        {product.thumbnail_url ? (
                          <img
                            src={product.thumbnail_url}
                            alt={product.name}
                            className="h-full w-full object-cover transition-opacity duration-200 group-hover:opacity-90"
                          />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center text-[10px] tracking-[0.18em] text-[#666666] uppercase">
                            GAZU
                          </div>
                        )}
                      </div>
                      <div className="space-y-1 p-2.5">
                        <p className="text-[10px] tracking-[0.16em] text-[#666666] uppercase">
                          {product.category_name}
                        </p>
                        <p className="truncate text-xs font-medium text-[#111111]">
                          {product.name}
                        </p>
                        <p className="text-xs font-semibold text-[#111111]">
                          {formatINR(product.price)}
                        </p>
                      </div>
                    </Link>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

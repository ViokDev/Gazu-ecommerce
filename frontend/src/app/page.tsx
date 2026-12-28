"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { BadgeCheck, Lock, RotateCcw, Truck } from "lucide-react";
import { ProductCard } from "@/components/product/ProductCard";
import { Skeleton } from "@/components/ui/skeleton";
import { apiFetch } from "@/lib/api";
import type { Category, Product } from "@/types";

const STRIP_SLUGS = ["men", "women", "kids"] as const;

const VALUE_PROPS = [
  {
    icon: Truck,
    title: "FAST DELIVERY",
    subtitle: "Quick & safe delivery",
  },
  {
    icon: RotateCcw,
    title: "EASY RETURNS",
    subtitle: "Within 15 days",
  },
  {
    icon: BadgeCheck,
    title: "QUALITY ASSURED",
    subtitle: "Best fashion, best quality",
  },
  {
    icon: Lock,
    title: "SECURE PAYMENT",
    subtitle: "100% secure checkout",
  },
];

export default function HomePage() {
  const [stripCategories, setStripCategories] = useState<Category[]>([]);
  const [isLoadingCategories, setIsLoadingCategories] = useState(true);

  const [bestSellers, setBestSellers] = useState<Product[]>([]);
  const [isLoadingProducts, setIsLoadingProducts] = useState(true);
  const [productsError, setProductsError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    async function loadHomepageData() {
      const [categoriesRes, productsRes] = await Promise.allSettled([
        apiFetch<Category[]>("/categories"),
        apiFetch<Product[]>("/products?is_best_seller=true"),
      ]);

      if (!active) {
        return;
      }

      if (categoriesRes.status === "fulfilled") {
        const all = categoriesRes.value ?? [];
        const ordered = STRIP_SLUGS.map((slug) =>
          all.find((cat) => cat.slug.toLowerCase() === slug)
        ).filter((cat): cat is Category => Boolean(cat));
        setStripCategories(ordered);
      }
      setIsLoadingCategories(false);

      if (productsRes.status === "fulfilled") {
        setBestSellers((productsRes.value ?? []).slice(0, 4));
        setProductsError(null);
      } else {
        setProductsError("Unable to load featured pieces right now.");
      }
      setIsLoadingProducts(false);
    }

    void loadHomepageData();

    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="flex flex-col">
      {/* SECTION 1 — Editorial Hero Banner */}
      <section className="relative min-h-[580px] overflow-hidden bg-[#EAE9E4] lg:min-h-[680px]">
        {/* Giant Background Wordmark */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-0 flex items-center justify-center select-none"
        >
          <span className="font-heading text-[24vw] leading-none font-extrabold tracking-[-0.04em] text-[#111111] lg:text-[22vw]">
            GAZU
          </span>
        </div>

        {/* Model Image Layered in Front of Wordmark */}
        <img
          src="/images/hero-model.png"
          alt="GAZU minimalist editorial collection"
          className="pointer-events-none absolute bottom-0 left-1/2 z-10 h-[78%] w-auto max-w-none -translate-x-1/2 object-contain object-bottom select-none sm:h-[85%] lg:h-[92%]"
        />

        {/* Foreground Content Grid */}
        <div className="relative z-20 mx-auto flex min-h-[580px] max-w-[1440px] flex-col justify-between px-4 py-8 sm:px-8 sm:py-10 lg:min-h-[680px] lg:px-12 lg:py-12">
          {/* Top-left Micro Editorial Copy */}
          <div>
            <p className="text-[11px] leading-relaxed font-medium tracking-[0.22em] text-[#111111] uppercase">
              FASHION
              <br />
              THAT MOVES
              <br />
              WITH YOU.
            </p>
            <div className="mt-3 h-[1px] w-10 bg-[#111111]" />
          </div>

          {/* Bottom Row: CTAs Left + Collection Tag Right */}
          <div className="flex flex-col justify-between gap-6 sm:flex-row sm:items-end">
            <div className="flex flex-wrap items-center gap-5">
              <Link
                href="/shop"
                className="inline-flex h-11 items-center justify-center rounded-none bg-[#111111] px-8 text-[11px] font-semibold tracking-[0.18em] text-white uppercase transition-colors hover:bg-[#262626]"
              >
                SHOP NOW
              </Link>
              <Link
                href="/shop?is_new_in=true"
                className="border-b border-[#111111] pb-1 text-[11px] font-semibold tracking-[0.18em] text-[#111111] uppercase transition-opacity hover:opacity-65"
              >
                EXPLORE NEW IN
              </Link>
            </div>

            <div className="sm:text-right">
              <p className="text-[11px] leading-relaxed font-medium tracking-[0.22em] text-[#111111] uppercase">
                NEW
                <br />
                COLLECTION
                <br />
                2026
              </p>
              <div className="mt-3 h-[1px] w-10 bg-[#111111] sm:ml-auto" />
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 2 — Black Category Strip */}
      <section className="bg-[#0E0E0E] py-10 text-white">
        <div className="mx-auto max-w-[1440px] px-4 sm:px-8 lg:px-12">
          {isLoadingCategories ? (
            <div className="grid grid-cols-1 gap-8 md:grid-cols-3">
              {Array.from({ length: 3 }).map((_, idx) => (
                <div key={idx} className="flex items-center gap-5">
                  <Skeleton className="h-28 w-24 shrink-0 rounded-none bg-[#222222]" />
                  <div className="flex-1 space-y-2">
                    <Skeleton className="h-4 w-20 rounded-none bg-[#222222]" />
                    <Skeleton className="h-3 w-40 rounded-none bg-[#222222]" />
                    <Skeleton className="h-3 w-24 rounded-none bg-[#222222]" />
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-8 md:grid-cols-3">
              {stripCategories.map((category) => (
                <div
                  key={category.id}
                  className="flex items-center gap-5 border-b border-white/10 pb-6 last:border-b-0 last:pb-0 md:border-r md:border-b-0 md:pr-8 md:pb-0 md:last:border-r-0 md:last:pr-0"
                >
                  <Link
                    href={`/shop?category=${category.slug}`}
                    className="h-28 w-24 shrink-0 overflow-hidden bg-[#1A1A1A]"
                  >
                    <img
                      src={category.image_url || `/images/cat-${category.slug}.jpg`}
                      alt={category.name}
                      className="h-full w-full object-cover transition-opacity duration-200 hover:opacity-85"
                    />
                  </Link>
                  <div className="min-w-0 space-y-2">
                    <h2 className="font-heading text-base font-bold tracking-[0.16em] text-white uppercase">
                      {category.name}
                    </h2>
                    <p className="text-xs leading-relaxed text-[#A3A3A3]">
                      {category.tagline || "Elevated everyday essentials."}
                    </p>
                    <Link
                      href={`/shop?category=${category.slug}`}
                      className="inline-block border-b border-white pb-0.5 text-[10px] font-semibold tracking-[0.18em] text-white uppercase transition-opacity hover:opacity-75"
                    >
                      SHOP {category.name.toUpperCase()} →
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* SECTION 3 — Campaign Banner ("NEW SEASON — NEW VIBES") */}
      <section className="relative overflow-hidden border-b border-[#E5E4E0] bg-[#C8C6C0]">
        <div className="mx-auto grid max-w-[1440px] grid-cols-1 lg:grid-cols-12">
          <div className="relative z-10 flex flex-col justify-center px-4 py-14 sm:px-8 sm:py-20 lg:col-span-6 lg:px-12 lg:py-24">
            <p className="text-[11px] font-medium tracking-[0.22em] text-[#111111] uppercase">
              NEW SEASON
            </p>
            <h2 className="mt-4 font-heading text-5xl leading-[0.95] font-bold tracking-tight text-[#111111] uppercase lg:text-6xl">
              NEW
              <br />
              VIBES
            </h2>
            <p className="mt-4 max-w-sm text-sm text-[#111111]/80">
              Discover everything new and now.
            </p>
            <div className="mt-8">
              <Link
                href="/shop?is_new_in=true"
                className="inline-flex h-11 items-center justify-center rounded-none bg-[#111111] px-8 text-[11px] font-semibold tracking-[0.18em] text-white uppercase transition-colors hover:bg-[#262626]"
              >
                EXPLORE COLLECTION
              </Link>
            </div>
          </div>

          <div className="relative h-80 w-full overflow-hidden sm:h-96 lg:col-span-6 lg:h-auto lg:min-h-[440px]">
            <img
              src="/images/campaign-model.jpg"
              alt="New Season New Vibes Campaign"
              className="h-full w-full object-cover object-top"
            />
          </div>
        </div>
      </section>

      {/* SECTION 4 — Value Proposition Bar */}
      <section className="border-b border-[#E5E4E0] bg-[#F3F2EE] py-10">
        <div className="mx-auto max-w-[1440px] px-4 sm:px-8 lg:px-12">
          <div className="grid grid-cols-2 gap-6 lg:grid-cols-4 lg:gap-8">
            {VALUE_PROPS.map((prop) => {
              const Icon = prop.icon;
              return (
                <div key={prop.title} className="flex items-start gap-3.5">
                  <Icon
                    className="mt-0.5 size-5 shrink-0 text-[#111111]"
                    strokeWidth={1.5}
                  />
                  <div>
                    <h3 className="text-[11px] font-semibold tracking-[0.16em] text-[#111111] uppercase">
                      {prop.title}
                    </h3>
                    <p className="mt-1 text-xs text-[#666666]">
                      {prop.subtitle}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* SECTION 5 — Best of GAZU */}
      <section className="bg-white py-16">
        <div className="mx-auto max-w-[1440px] px-4 sm:px-8 lg:px-12">
          <div className="mb-8 flex items-end justify-between border-b border-[#E5E4E0] pb-4">
            <h2 className="font-heading text-xl font-bold tracking-[0.12em] text-[#111111] uppercase">
              BEST OF GAZU
            </h2>
            <Link
              href="/shop?is_best_seller=true"
              className="border-b border-[#111111] pb-0.5 text-[11px] font-semibold tracking-[0.18em] text-[#111111] uppercase transition-opacity hover:opacity-65"
            >
              VIEW ALL
            </Link>
          </div>

          {isLoadingProducts ? (
            <div className="grid grid-cols-2 gap-5 lg:grid-cols-4">
              {Array.from({ length: 4 }).map((_, idx) => (
                <div key={idx} className="space-y-3">
                  <Skeleton className="aspect-[3/4] w-full rounded-none bg-[#F3F2EE]" />
                  <Skeleton className="h-4 w-3/4 rounded-none bg-[#F3F2EE]" />
                  <Skeleton className="h-3 w-1/3 rounded-none bg-[#F3F2EE]" />
                </div>
              ))}
            </div>
          ) : productsError ? (
            <div className="border border-[#E5E4E0] bg-[#F7F6F3] p-10 text-center">
              <p className="text-xs text-[#666666]">{productsError}</p>
            </div>
          ) : bestSellers.length === 0 ? (
            <div className="border border-[#E5E4E0] bg-[#F7F6F3] p-10 text-center">
              <p className="text-xs text-[#666666]">
                Featured pieces will appear here soon.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-5 lg:grid-cols-4">
              {bestSellers.map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}

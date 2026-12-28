"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { Bell, Check, Heart, Star, Truck } from "lucide-react";
import { toast } from "sonner";
import { ProductCard } from "@/components/product/ProductCard";
import { SizeGuideModal } from "@/components/product/SizeGuideModal";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { Skeleton } from "@/components/ui/skeleton";
import { useApp } from "@/context/AppContext";
import { ApiError, apiFetch, formatINR } from "@/lib/api";
import { cn } from "@/lib/utils";
import type { ProductDetail, ProductVariant } from "@/types";

function ProductDetailContent() {
  const params = useParams<{ slug?: string | string[] }>();
  const rawSlug = params?.slug;
  const slug = Array.isArray(rawSlug) ? rawSlug[0] : (rawSlug ?? "");

  const { user, wishlistIds, toggleWishlist, addToCart } = useApp();

  const [product, setProduct] = useState<ProductDetail | null>(null);
  const [fetchedSlug, setFetchedSlug] = useState<string>("");
  const [notFound, setNotFound] = useState(false);
  const [fetchError, setFetchError] = useState<string | null>(null);

  const [selectedColor, setSelectedColor] = useState<string | null>(null);
  const [selectedSize, setSelectedSize] = useState<string | null>(null);
  const [activeImageIndex, setActiveImageIndex] = useState(0);
  const [sizeGuideOpen, setSizeGuideOpen] = useState(false);
  const [sizeError, setSizeError] = useState<string | null>(null);
  const [isAddingToCart, setIsAddingToCart] = useState(false);

  const [notifyEmail, setNotifyEmail] = useState("");
  const [isSubmittingNotify, setIsSubmittingNotify] = useState(false);
  const [notifySuccess, setNotifySuccess] = useState<string | null>(null);
  const [notifyError, setNotifyError] = useState<string | null>(null);

  const [pincode, setPincode] = useState("");
  const [pincodeMessage, setPincodeMessage] = useState<string | null>(null);
  const [pincodeError, setPincodeError] = useState<string | null>(null);

  const isLoading = Boolean(slug) && fetchedSlug !== slug;

  useEffect(() => {
    if (!slug) {
      return;
    }

    let cancelled = false;

    apiFetch<ProductDetail>(`/products/${encodeURIComponent(slug)}`)
      .then((data) => {
        if (cancelled) return;
        setProduct(data);
        setNotFound(false);
        setFetchError(null);
        setSelectedColor(null);
        setSelectedSize(null);
        setActiveImageIndex(0);
        setSizeError(null);
        setNotifySuccess(null);
        setNotifyError(null);
        setFetchedSlug(slug);
      })
      .catch((err) => {
        if (cancelled) return;
        setProduct(null);
        if (err instanceof ApiError && err.status === 404) {
          setNotFound(true);
          setFetchError(null);
        } else {
          setNotFound(false);
          setFetchError("Unable to load product details right now.");
        }
        setFetchedSlug(slug);
      });

    return () => {
      cancelled = true;
    };
  }, [slug]);

  const colorGroups = useMemo(() => {
    if (!product) return [];
    const map = new Map<
      string,
      { colorName: string; colorHex: string; variants: ProductVariant[] }
    >();
    for (const v of product.variants ?? []) {
      const existing = map.get(v.color_name);
      if (existing) {
        existing.variants.push(v);
      } else {
        map.set(v.color_name, {
          colorName: v.color_name,
          colorHex: v.color_hex,
          variants: [v],
        });
      }
    }
    return Array.from(map.values());
  }, [product]);

  const effectiveColor =
    selectedColor && colorGroups.some((g) => g.colorName === selectedColor)
      ? selectedColor
      : (colorGroups[0]?.colorName ?? "");

  const colorVariants = useMemo(() => {
    const group = colorGroups.find((g) => g.colorName === effectiveColor);
    return group?.variants ?? [];
  }, [colorGroups, effectiveColor]);

  const activeImages = useMemo(() => {
    for (const v of colorVariants) {
      if (v.image_urls && v.image_urls.length > 0) {
        return v.image_urls;
      }
    }
    if (product?.thumbnail_url) {
      return [product.thumbnail_url];
    }
    return [];
  }, [colorVariants, product]);

  const safeImageIndex =
    activeImageIndex < activeImages.length ? activeImageIndex : 0;

  const effectiveSize = useMemo(() => {
    if (selectedSize && colorVariants.some((v) => v.size === selectedSize)) {
      return selectedSize;
    }
    if (
      colorVariants.length === 1 &&
      colorVariants[0].size.toLowerCase() === "one size"
    ) {
      return colorVariants[0].size;
    }
    return null;
  }, [colorVariants, selectedSize]);

  const selectedVariant = useMemo(() => {
    if (!effectiveSize) return null;
    return colorVariants.find((v) => v.size === effectiveSize) ?? null;
  }, [colorVariants, effectiveSize]);

  const isWishlisted = product ? wishlistIds.includes(product.id) : false;

  const handleSelectColor = (colorName: string) => {
    setSelectedColor(colorName);
    setActiveImageIndex(0);
    setSizeError(null);
    setNotifySuccess(null);
    setNotifyError(null);
  };

  const handleSelectSize = (size: string) => {
    setSelectedSize(size);
    setSizeError(null);
    setNotifySuccess(null);
    setNotifyError(null);
  };

  const handleAddToCart = async () => {
    if (!selectedVariant) {
      setSizeError("Please select a size");
      return;
    }
    if (selectedVariant.stock <= 0) {
      return;
    }

    setSizeError(null);
    setIsAddingToCart(true);
    try {
      await addToCart(selectedVariant.id, 1);
    } catch {
      // Error toast is handled inside AppContext.addToCart
    } finally {
      setIsAddingToCart(false);
    }
  };

  const handleNotifySubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!selectedVariant) return;

    const emailToUse = (notifyEmail || user?.email || "").trim();
    if (!emailToUse || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailToUse)) {
      setNotifyError("Please enter a valid email address");
      return;
    }

    setIsSubmittingNotify(true);
    setNotifyError(null);
    try {
      const res = await apiFetch<{ message: string }>("/stock-notifications", {
        method: "POST",
        body: JSON.stringify({
          product_variant_id: selectedVariant.id,
          email: emailToUse,
        }),
      });
      const successMsg =
        res?.message || "You will be notified when this item is back in stock.";
      setNotifySuccess(successMsg);
      toast.success(successMsg);
    } catch (err) {
      const message =
        err instanceof ApiError
          ? err.message
          : "Unable to subscribe for restock notification";
      setNotifyError(message);
      toast.error(message);
    } finally {
      setIsSubmittingNotify(false);
    }
  };

  const handleCheckPincode = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const cleaned = pincode.trim();
    if (!/^\d{6}$/.test(cleaned)) {
      setPincodeError("Enter a valid 6-digit pincode");
      setPincodeMessage(null);
      return;
    }
    setPincodeError(null);
    setPincodeMessage(
      `Delivery available to ${cleaned}: Free Standard Delivery above ₹999 (4–5 days) · Express ₹149 (2 days) · 15-Day Easy Returns.`
    );
  };

  if (isLoading) {
    return (
      <div className="bg-white py-10 sm:py-12">
        <div className="mx-auto max-w-[1440px] px-4 sm:px-8 lg:px-12">
          <Skeleton className="h-4 w-64 rounded-none bg-[#F3F2EE]" />
          <div className="mt-8 grid grid-cols-1 gap-10 lg:grid-cols-12 lg:gap-14">
            <div className="lg:col-span-7">
              <Skeleton className="aspect-[3/4] w-full rounded-none bg-[#F3F2EE]" />
            </div>
            <div className="space-y-4 lg:col-span-5">
              <Skeleton className="h-4 w-24 rounded-none bg-[#F3F2EE]" />
              <Skeleton className="h-8 w-3/4 rounded-none bg-[#F3F2EE]" />
              <Skeleton className="h-6 w-32 rounded-none bg-[#F3F2EE]" />
              <Skeleton className="h-24 w-full rounded-none bg-[#F3F2EE]" />
              <Skeleton className="h-11 w-full rounded-none bg-[#F3F2EE]" />
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (notFound || (!product && !fetchError)) {
    return (
      <div className="bg-white py-20">
        <div className="mx-auto max-w-[1440px] px-4 sm:px-8 lg:px-12">
          <div className="mx-auto max-w-md border border-[#E5E4E0] bg-[#F7F6F3] p-10 text-center">
            <p className="text-[10px] font-medium tracking-[0.2em] text-[#666666] uppercase">
              404 — NOT FOUND
            </p>
            <h1 className="mt-3 font-heading text-xl font-bold tracking-[0.14em] text-[#111111] uppercase">
              PIECE NOT FOUND
            </h1>
            <p className="mt-2 text-xs leading-relaxed text-[#666666]">
              The product you are looking for may no longer be available or the
              link is incorrect.
            </p>
            <Link
              href="/shop"
              className="mt-6 inline-flex h-11 items-center justify-center rounded-none bg-[#111111] px-8 text-[11px] font-semibold tracking-[0.18em] text-white uppercase transition-colors hover:bg-[#262626]"
            >
              BACK TO SHOP
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (fetchError || !product) {
    return (
      <div className="bg-white py-20">
        <div className="mx-auto max-w-[1440px] px-4 sm:px-8 lg:px-12">
          <div className="mx-auto max-w-md border border-[#E5E4E0] bg-[#F7F6F3] p-10 text-center">
            <p className="text-xs text-[#B91C1C]">{fetchError}</p>
            <Link
              href="/shop"
              className="mt-5 inline-flex h-10 items-center justify-center rounded-none bg-[#111111] px-6 text-[11px] font-semibold tracking-[0.18em] text-white uppercase"
            >
              BACK TO SHOP
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const hasDiscount =
    product.original_price !== null && product.original_price > product.price;
  const discountPercent =
    hasDiscount && product.original_price
      ? Math.round(
          ((product.original_price - product.price) / product.original_price) *
            100
        )
      : 0;

  return (
    <div className="bg-white py-8 sm:py-12">
      <div className="mx-auto max-w-[1440px] px-4 sm:px-8 lg:px-12">
        {/* Breadcrumb */}
        <Breadcrumb>
          <BreadcrumbList className="text-[10px] tracking-[0.18em] text-[#666666] uppercase sm:text-[11px]">
            <BreadcrumbItem>
              <BreadcrumbLink asChild>
                <Link href="/">HOME</Link>
              </BreadcrumbLink>
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbLink asChild>
                <Link href="/shop">SHOP</Link>
              </BreadcrumbLink>
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbLink asChild>
                <Link href={`/shop?category=${product.category_slug}`}>
                  {product.category_name.toUpperCase()}
                </Link>
              </BreadcrumbLink>
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbPage className="font-medium text-[#111111]">
                {product.name.toUpperCase()}
              </BreadcrumbPage>
            </BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>

        {/* 2-Column Editorial Layout */}
        <div className="mt-8 grid grid-cols-1 gap-10 lg:grid-cols-12 lg:gap-14">
          {/* Left Column (7 cols): Editorial Gallery */}
          <div className="lg:col-span-7">
            <div className="flex flex-col-reverse gap-3 sm:flex-row">
              {activeImages.length > 1 && (
                <div className="flex gap-2.5 overflow-x-auto sm:w-20 sm:flex-col sm:overflow-visible">
                  {activeImages.map((imgUrl, idx) => (
                    <button
                      key={`${imgUrl}-${idx}`}
                      type="button"
                      onClick={() => setActiveImageIndex(idx)}
                      aria-label={`View image ${idx + 1}`}
                      className={cn(
                        "aspect-[3/4] w-16 shrink-0 cursor-pointer overflow-hidden rounded-none border bg-[#F3F2EE] sm:w-full",
                        safeImageIndex === idx
                          ? "border-[#111111]"
                          : "border-[#E5E4E0] opacity-70 hover:opacity-100"
                      )}
                    >
                      <img
                        src={imgUrl}
                        alt={`${product.name} thumbnail ${idx + 1}`}
                        className="h-full w-full object-cover"
                      />
                    </button>
                  ))}
                </div>
              )}

              <div className="relative aspect-[3/4] flex-1 overflow-hidden border border-[#E5E4E0] bg-[#F3F2EE]">
                {activeImages[safeImageIndex] ? (
                  <img
                    src={activeImages[safeImageIndex]}
                    alt={`${product.name} - ${effectiveColor}`}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center text-xs tracking-[0.2em] text-[#666666] uppercase">
                    GAZU
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Right Column (5 cols): Sticky Purchase & Info */}
          <div className="lg:sticky lg:top-28 lg:col-span-5 lg:self-start">
            <div className="space-y-6">
              {/* Badges & Rating */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  {product.is_new_in && (
                    <span className="border border-[#111111] px-2 py-0.5 text-[10px] font-semibold tracking-[0.16em] text-[#111111] uppercase">
                      NEW IN
                    </span>
                  )}
                  {product.is_best_seller && (
                    <span className="border border-[#E5E4E0] bg-[#F3F2EE] px-2 py-0.5 text-[10px] font-semibold tracking-[0.16em] text-[#111111] uppercase">
                      BEST SELLER
                    </span>
                  )}
                </div>

                {product.review_count > 0 && (
                  <div className="flex items-center gap-1.5 text-xs text-[#666666]">
                    <Star
                      className="size-3.5 fill-[#111111] text-[#111111]"
                      strokeWidth={1.5}
                    />
                    <span className="font-medium text-[#111111]">
                      {product.rating.toFixed(1)}
                    </span>
                    <span>·</span>
                    <span>{product.review_count} Reviews</span>
                  </div>
                )}
              </div>

              {/* Title, Subtitle, Price */}
              <div className="border-b border-[#E5E4E0] pb-6">
                <h1 className="font-heading text-2xl font-bold tracking-tight text-[#111111] lg:text-3xl">
                  {product.name}
                </h1>
                {product.subtitle && (
                  <p className="mt-1.5 text-xs tracking-[0.06em] text-[#666666]">
                    {product.subtitle}
                  </p>
                )}

                <div className="mt-4 flex flex-wrap items-baseline gap-3">
                  <span className="text-xl font-semibold text-[#111111]">
                    {formatINR(product.price)}
                  </span>
                  {hasDiscount && product.original_price !== null && (
                    <>
                      <span className="text-sm text-[#666666] line-through">
                        {formatINR(product.original_price)}
                      </span>
                      <span className="border border-[#E5E4E0] bg-[#F3F2EE] px-2 py-0.5 text-[10px] font-semibold tracking-[0.14em] text-[#111111] uppercase">
                        SAVE {discountPercent}%
                      </span>
                    </>
                  )}
                </div>
                <p className="mt-1 text-[11px] text-[#666666]">
                  Inclusive of all taxes
                </p>
              </div>

              {/* Color Swatches */}
              {colorGroups.length > 0 && (
                <div className="space-y-3">
                  <p className="text-[11px] font-semibold tracking-[0.18em] text-[#111111] uppercase">
                    COLOR:{" "}
                    <span className="font-normal text-[#666666]">
                      {effectiveColor.toUpperCase()}
                    </span>
                  </p>
                  <div className="flex flex-wrap items-center gap-3">
                    {colorGroups.map((group) => {
                      const active = group.colorName === effectiveColor;
                      return (
                        <button
                          key={group.colorName}
                          type="button"
                          onClick={() => handleSelectColor(group.colorName)}
                          aria-label={`Select color ${group.colorName}`}
                          title={group.colorName}
                          className={cn(
                            "flex size-7 cursor-pointer items-center justify-center rounded-full border p-0.5 transition-colors",
                            active
                              ? "border-[#111111] ring-1 ring-[#111111]"
                              : "border-[#E5E4E0] hover:border-[#666666]"
                          )}
                        >
                          <span
                            className="size-full rounded-full border border-[#E5E4E0]"
                            style={{ backgroundColor: group.colorHex }}
                          />
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Size Selector */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold tracking-[0.18em] text-[#111111] uppercase">
                    SELECT SIZE
                  </span>
                  <button
                    type="button"
                    onClick={() => setSizeGuideOpen(true)}
                    className="cursor-pointer border-b border-[#111111] pb-0.5 text-[10px] font-semibold tracking-[0.18em] text-[#111111] uppercase hover:opacity-70"
                  >
                    SIZE GUIDE
                  </button>
                </div>

                <div className="grid grid-cols-4 gap-2 sm:grid-cols-5">
                  {colorVariants.map((variant) => {
                    const isSelected = variant.size === effectiveSize;
                    const outOfStock = variant.stock <= 0;

                    return (
                      <button
                        key={variant.id}
                        type="button"
                        onClick={() => handleSelectSize(variant.size)}
                        className={cn(
                          "relative h-11 cursor-pointer rounded-none border px-2 text-xs font-medium tracking-[0.12em] uppercase transition-colors",
                          isSelected
                            ? "border-[#111111] bg-[#111111] text-white"
                            : outOfStock
                              ? "border-[#E5E4E0] bg-[#F7F6F3] text-[#666666] line-through opacity-75 hover:border-[#111111]"
                              : "border-[#E5E4E0] bg-white text-[#111111] hover:border-[#111111]"
                        )}
                      >
                        {variant.size}
                      </button>
                    );
                  })}
                </div>

                {sizeError && (
                  <p className="text-xs font-medium text-[#B91C1C]">
                    {sizeError}
                  </p>
                )}

                {selectedVariant &&
                  selectedVariant.stock > 0 &&
                  selectedVariant.stock <= 5 && (
                    <p className="text-xs font-medium text-[#B91C1C]">
                      Only {selectedVariant.stock} left in stock
                    </p>
                  )}
              </div>

              {/* Out-of-Stock Notify Me Box */}
              {selectedVariant && selectedVariant.stock === 0 ? (
                <div className="space-y-3 border border-[#E5E4E0] bg-[#F7F6F3] p-4">
                  <div className="flex items-center gap-2 text-[11px] font-semibold tracking-[0.16em] text-[#111111] uppercase">
                    <Bell className="size-3.5" strokeWidth={1.5} />
                    <span>OUT OF STOCK — NOTIFY ME</span>
                  </div>
                  <p className="text-xs leading-relaxed text-[#666666]">
                    Size {selectedVariant.size} ({selectedVariant.color_name})
                    is currently sold out. Enter your email to get notified when
                    it restocks.
                  </p>

                  {notifySuccess ? (
                    <div className="flex items-center gap-2 border border-[#15803D] bg-white px-3 py-2.5 text-xs font-medium text-[#15803D]">
                      <Check className="size-4 shrink-0" strokeWidth={1.5} />
                      <span>{notifySuccess}</span>
                    </div>
                  ) : (
                    <form onSubmit={handleNotifySubmit} className="space-y-2">
                      <div className="flex">
                        <input
                          type="email"
                          value={notifyEmail || user?.email || ""}
                          onChange={(e) => setNotifyEmail(e.target.value)}
                          placeholder="ENTER YOUR EMAIL"
                          aria-label="Restock notification email"
                          className="h-10 flex-1 rounded-none border border-[#E5E4E0] bg-white px-3 text-xs text-[#111111] placeholder:text-[10px] placeholder:tracking-[0.14em] placeholder:text-[#666666] focus:border-[#111111] focus:outline-none"
                        />
                        <button
                          type="submit"
                          disabled={isSubmittingNotify}
                          className="h-10 cursor-pointer rounded-none bg-[#111111] px-5 text-[10px] font-semibold tracking-[0.18em] text-white uppercase transition-colors hover:bg-[#262626] disabled:opacity-50"
                        >
                          {isSubmittingNotify ? "..." : "NOTIFY ME"}
                        </button>
                      </div>
                      {notifyError && (
                        <p className="text-xs text-[#B91C1C]">{notifyError}</p>
                      )}
                    </form>
                  )}
                </div>
              ) : (
                /* Primary Actions */
                <div className="space-y-3">
                  <button
                    type="button"
                    disabled={isAddingToCart}
                    onClick={handleAddToCart}
                    className="flex h-12 w-full cursor-pointer items-center justify-center rounded-none bg-[#111111] text-[11px] font-semibold tracking-[0.2em] text-white uppercase transition-colors hover:bg-[#262626] disabled:opacity-60"
                  >
                    {isAddingToCart ? "ADDING TO BAG..." : "ADD TO CART"}
                  </button>

                  <button
                    type="button"
                    onClick={() => void toggleWishlist(product.id)}
                    className="flex h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-none border border-[#111111] bg-white text-[11px] font-semibold tracking-[0.18em] text-[#111111] uppercase transition-colors hover:bg-[#F3F2EE]"
                  >
                    <Heart
                      className={cn(
                        "size-4",
                        isWishlisted
                          ? "fill-[#111111] text-[#111111]"
                          : "text-[#111111]"
                      )}
                      strokeWidth={1.5}
                    />
                    <span>{isWishlisted ? "WISHLISTED" : "WISHLIST"}</span>
                  </button>
                </div>
              )}

              {/* Delivery & Pincode Check */}
              <div className="border border-[#E5E4E0] bg-[#F7F6F3] p-4">
                <div className="mb-2.5 flex items-center gap-2 text-[11px] font-semibold tracking-[0.16em] text-[#111111] uppercase">
                  <Truck className="size-4" strokeWidth={1.5} />
                  <span>DELIVERY &amp; PINCODE CHECK</span>
                </div>
                <form onSubmit={handleCheckPincode} className="flex">
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    value={pincode}
                    onChange={(e) => setPincode(e.target.value)}
                    placeholder="ENTER 6-DIGIT PINCODE"
                    aria-label="Delivery pincode"
                    className="h-10 flex-1 rounded-none border border-[#E5E4E0] bg-white px-3 text-xs text-[#111111] placeholder:text-[10px] placeholder:tracking-[0.14em] placeholder:text-[#666666] focus:border-[#111111] focus:outline-none"
                  />
                  <button
                    type="submit"
                    className="h-10 cursor-pointer rounded-none border border-l-0 border-[#111111] bg-white px-5 text-[10px] font-semibold tracking-[0.18em] text-[#111111] uppercase transition-colors hover:bg-[#111111] hover:text-white"
                  >
                    CHECK
                  </button>
                </form>
                {pincodeError && (
                  <p className="mt-2 text-xs text-[#B91C1C]">{pincodeError}</p>
                )}
                {pincodeMessage && (
                  <p className="mt-2 text-xs leading-relaxed text-[#15803D]">
                    {pincodeMessage}
                  </p>
                )}
              </div>

              {/* Product Details Accordion */}
              <Accordion
                type="multiple"
                defaultValue={["description"]}
                className="border-t border-b border-[#E5E4E0]"
              >
                <AccordionItem
                  value="description"
                  className="border-b border-[#E5E4E0]"
                >
                  <AccordionTrigger className="cursor-pointer rounded-none py-4 text-[11px] font-semibold tracking-[0.18em] text-[#111111] uppercase hover:no-underline">
                    DESCRIPTION &amp; FIT
                  </AccordionTrigger>
                  <AccordionContent className="space-y-2 pb-4 text-xs leading-relaxed text-[#666666]">
                    <p>{product.description}</p>
                    {product.model_info && (
                      <p className="font-medium text-[#111111]">
                        Model Fit: {product.model_info}
                      </p>
                    )}
                  </AccordionContent>
                </AccordionItem>

                <AccordionItem
                  value="fabric"
                  className="border-b border-[#E5E4E0]"
                >
                  <AccordionTrigger className="cursor-pointer rounded-none py-4 text-[11px] font-semibold tracking-[0.18em] text-[#111111] uppercase hover:no-underline">
                    FABRIC &amp; CARE
                  </AccordionTrigger>
                  <AccordionContent className="pb-4 text-xs leading-relaxed text-[#666666]">
                    {product.fabric_care ||
                      "Crafted from curated minimalist materials. Machine wash cold gentle cycle, dry flat."}
                  </AccordionContent>
                </AccordionItem>

                <AccordionItem value="shipping" className="border-b-0">
                  <AccordionTrigger className="cursor-pointer rounded-none py-4 text-[11px] font-semibold tracking-[0.18em] text-[#111111] uppercase hover:no-underline">
                    SHIPPING &amp; 15-DAY RETURNS
                  </AccordionTrigger>
                  <AccordionContent className="space-y-1.5 pb-4 text-xs leading-relaxed text-[#666666]">
                    <p>
                      Complimentary Standard Delivery on orders above ₹999 (₹99
                      below threshold). Express 2-day delivery available at ₹149.
                    </p>
                    <p>
                      Easy 15-day returns and size exchanges on all unworn
                      items with original tags attached.
                    </p>
                  </AccordionContent>
                </AccordionItem>
              </Accordion>
            </div>
          </div>
        </div>

        {/* Related Products */}
        {product.related_products && product.related_products.length > 0 && (
          <section className="mt-20 border-t border-[#E5E4E0] pt-14">
            <h2 className="mb-8 font-heading text-lg font-bold tracking-[0.14em] text-[#111111] uppercase">
              YOU MAY ALSO LIKE
            </h2>
            <div className="grid grid-cols-2 gap-5 lg:grid-cols-4">
              {product.related_products.slice(0, 4).map((related) => (
                <ProductCard key={related.id} product={related} />
              ))}
            </div>
          </section>
        )}
      </div>

      <SizeGuideModal open={sizeGuideOpen} onOpenChange={setSizeGuideOpen} />
    </div>
  );
}

function ProductDetailSkeleton() {
  return (
    <div className="bg-white py-10 sm:py-12">
      <div className="mx-auto max-w-[1440px] px-4 sm:px-8 lg:px-12">
        <Skeleton className="h-4 w-64 rounded-none bg-[#F3F2EE]" />
        <div className="mt-8 grid grid-cols-1 gap-10 lg:grid-cols-12 lg:gap-14">
          <div className="lg:col-span-7">
            <Skeleton className="aspect-[3/4] w-full rounded-none bg-[#F3F2EE]" />
          </div>
          <div className="space-y-4 lg:col-span-5">
            <Skeleton className="h-4 w-24 rounded-none bg-[#F3F2EE]" />
            <Skeleton className="h-8 w-3/4 rounded-none bg-[#F3F2EE]" />
            <Skeleton className="h-6 w-32 rounded-none bg-[#F3F2EE]" />
            <Skeleton className="h-24 w-full rounded-none bg-[#F3F2EE]" />
            <Skeleton className="h-11 w-full rounded-none bg-[#F3F2EE]" />
          </div>
        </div>
      </div>
    </div>
  );
}

export default function ProductDetailPage() {
  return (
    <Suspense fallback={<ProductDetailSkeleton />}>
      <ProductDetailContent />
    </Suspense>
  );
}

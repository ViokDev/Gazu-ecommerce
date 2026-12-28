"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Heart, X } from "lucide-react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { useApp } from "@/context/AppContext";
import { apiFetch, formatINR } from "@/lib/api";
import type { WishlistItem } from "@/types";

export default function WishlistPage() {
  const { token, isLoadingAuth, wishlistIds, toggleWishlist, addToCart } =
    useApp();

  const [items, setItems] = useState<WishlistItem[]>([]);
  const [loadedToken, setLoadedToken] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [selectedVariantMap, setSelectedVariantMap] = useState<
    Record<number, string>
  >({});
  const [movingProductId, setMovingProductId] = useState<number | null>(null);

  const isLoading =
    isLoadingAuth || (Boolean(token) && loadedToken !== token);

  useEffect(() => {
    if (isLoadingAuth || !token) {
      return;
    }

    let cancelled = false;
    apiFetch<WishlistItem[]>("/wishlist")
      .then((data) => {
        if (!cancelled) {
          setItems(data ?? []);
          setError(null);
          setLoadedToken(token);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setItems([]);
          setError("Unable to load your wishlist right now.");
          setLoadedToken(token);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [token, isLoadingAuth, wishlistIds.length]);

  const handleRemove = async (productId: number) => {
    const stillWishlisted = await toggleWishlist(productId);
    if (!stillWishlisted) {
      setItems((prev) => prev.filter((item) => item.id !== productId));
    }
  };

  const handleMoveToCart = async (item: WishlistItem, variantIdStr: string) => {
    const variantId = Number(variantIdStr);
    if (!variantId) return;

    setMovingProductId(item.id);
    try {
      await addToCart(variantId, 1);
      await toggleWishlist(item.id);
      setItems((prev) => prev.filter((entry) => entry.id !== item.id));
    } catch {
      // Error toast is handled inside AppContext
    } finally {
      setMovingProductId(null);
    }
  };

  if (isLoading) {
    return (
      <div className="bg-white py-12">
        <div className="mx-auto max-w-[1440px] px-4 sm:px-8 lg:px-12">
          <Skeleton className="h-8 w-52 rounded-none bg-[#F3F2EE]" />
          <div className="mt-8 grid grid-cols-2 gap-5 lg:grid-cols-4">
            {Array.from({ length: 4 }).map((_, idx) => (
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

  if (!token) {
    return (
      <div className="bg-white py-20">
        <div className="mx-auto max-w-[1440px] px-4 sm:px-8 lg:px-12">
          <div className="mx-auto max-w-md border border-[#E5E4E0] bg-[#F7F6F3] p-10 text-center">
            <div className="mx-auto flex size-12 items-center justify-center border border-[#E5E4E0] bg-white">
              <Heart className="size-5 text-[#111111]" strokeWidth={1.5} />
            </div>
            <h1 className="mt-5 font-heading text-lg font-bold tracking-[0.16em] text-[#111111] uppercase">
              SIGN IN TO VIEW YOUR WISHLIST
            </h1>
            <p className="mt-2 text-xs leading-relaxed text-[#666666]">
              Save your favourite monochrome pieces and move them to your bag
              anytime.
            </p>
            <Link
              href="/login"
              className="mt-6 inline-flex h-11 items-center justify-center rounded-none bg-[#111111] px-8 text-[11px] font-semibold tracking-[0.18em] text-white uppercase transition-colors hover:bg-[#262626]"
            >
              LOGIN / REGISTER
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white py-10 sm:py-12">
      <div className="mx-auto max-w-[1440px] px-4 sm:px-8 lg:px-12">
        <div className="border-b border-[#E5E4E0] pb-6">
          <h1 className="font-heading text-2xl font-bold tracking-[0.14em] text-[#111111] uppercase sm:text-3xl">
            WISHLIST ({items.length} {items.length === 1 ? "ITEM" : "ITEMS"})
          </h1>
        </div>

        {error ? (
          <div className="mt-8 border border-[#E5E4E0] bg-[#F7F6F3] p-10 text-center">
            <p className="text-xs text-[#B91C1C]">{error}</p>
          </div>
        ) : items.length === 0 ? (
          <div className="mt-10 border border-[#E5E4E0] bg-[#F7F6F3] px-6 py-16 text-center">
            <div className="mx-auto flex size-12 items-center justify-center border border-[#E5E4E0] bg-white">
              <Heart className="size-5 text-[#111111]" strokeWidth={1.5} />
            </div>
            <h2 className="mt-5 font-heading text-base font-bold tracking-[0.16em] text-[#111111] uppercase">
              YOUR WISHLIST IS EMPTY
            </h2>
            <p className="mx-auto mt-2 max-w-sm text-xs leading-relaxed text-[#666666]">
              Tap the heart icon on any piece to curate your personal edit.
            </p>
            <Link
              href="/shop"
              className="mt-6 inline-flex h-11 items-center justify-center rounded-none bg-[#111111] px-8 text-[11px] font-semibold tracking-[0.18em] text-white uppercase transition-colors hover:bg-[#262626]"
            >
              EXPLORE COLLECTION
            </Link>
          </div>
        ) : (
          <div className="mt-8 grid grid-cols-2 gap-5 lg:grid-cols-4">
            {items.map((item) => {
              const inStockVariants = (item.variants ?? []).filter(
                (v) => v.stock > 0
              );
              const selectedValue =
                selectedVariantMap[item.id] ??
                (inStockVariants[0] ? String(inStockVariants[0].id) : "");
              const hasMultipleColors = (item.colors ?? []).length > 1;
              const hasDiscount =
                item.original_price !== null &&
                item.original_price > item.price;

              return (
                <article
                  key={item.id}
                  className="flex flex-col border border-[#E5E4E0] bg-white"
                >
                  <div className="relative aspect-[3/4] w-full overflow-hidden bg-[#F3F2EE]">
                    <Link
                      href={`/products/${item.slug}`}
                      className="block h-full w-full"
                    >
                      {item.thumbnail_url ? (
                        <img
                          src={item.thumbnail_url}
                          alt={item.name}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center text-[10px] tracking-[0.2em] text-[#666666] uppercase">
                          GAZU
                        </div>
                      )}
                    </Link>

                    <button
                      type="button"
                      onClick={() => void handleRemove(item.id)}
                      aria-label={`Remove ${item.name} from wishlist`}
                      className="absolute top-3 right-3 z-10 flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-white/90 text-[#111111] transition-colors hover:bg-white"
                    >
                      <X className="size-4" strokeWidth={1.5} />
                    </button>
                  </div>

                  <div className="flex flex-1 flex-col justify-between p-3.5">
                    <div>
                      <Link
                        href={`/products/${item.slug}`}
                        className="block truncate text-sm font-medium text-[#111111] hover:underline"
                      >
                        {item.name}
                      </Link>

                      <div className="mt-1.5 flex items-baseline gap-2">
                        <span className="text-sm font-semibold text-[#111111]">
                          {formatINR(item.price)}
                        </span>
                        {hasDiscount && item.original_price !== null && (
                          <span className="text-xs text-[#666666] line-through">
                            {formatINR(item.original_price)}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="mt-4 space-y-2.5">
                      {inStockVariants.length > 0 ? (
                        <>
                          <Select
                            value={selectedValue}
                            onValueChange={(val) =>
                              setSelectedVariantMap((prev) => ({
                                ...prev,
                                [item.id]: val,
                              }))
                            }
                          >
                            <SelectTrigger
                              aria-label={`Select size for ${item.name}`}
                              className="h-9 w-full rounded-none border border-[#E5E4E0] bg-white px-3 text-xs text-[#111111] shadow-none focus-visible:border-[#111111] focus-visible:ring-0"
                            >
                              <SelectValue placeholder="Select size" />
                            </SelectTrigger>
                            <SelectContent className="rounded-none border border-[#E5E4E0] bg-white shadow-none ring-0">
                              {inStockVariants.map((v) => (
                                <SelectItem
                                  key={v.id}
                                  value={String(v.id)}
                                  className="rounded-none text-xs"
                                >
                                  {hasMultipleColors
                                    ? `${v.size} · ${v.color_name}`
                                    : v.size}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>

                          <button
                            type="button"
                            disabled={
                              !selectedValue || movingProductId === item.id
                            }
                            onClick={() =>
                              void handleMoveToCart(item, selectedValue)
                            }
                            className="h-10 w-full cursor-pointer rounded-none bg-[#111111] text-[10px] font-semibold tracking-[0.18em] text-white uppercase transition-colors hover:bg-[#262626] disabled:opacity-50"
                          >
                            {movingProductId === item.id
                              ? "MOVING..."
                              : "MOVE TO CART"}
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          disabled
                          className="h-10 w-full cursor-not-allowed rounded-none border border-[#E5E4E0] bg-[#F7F6F3] text-[10px] font-semibold tracking-[0.18em] text-[#666666] uppercase"
                        >
                          OUT OF STOCK
                        </button>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Heart } from "lucide-react";
import { useApp } from "@/context/AppContext";
import { formatINR } from "@/lib/api";
import { cn } from "@/lib/utils";
import type { Product, ProductVariant } from "@/types";

interface ProductCardProps {
  product: Product;
}

export function ProductCard({ product }: ProductCardProps) {
  const { wishlistIds, toggleWishlist, addToCart } = useApp();
  const [addingVariantId, setAddingVariantId] = useState<number | null>(null);

  const isWishlisted = wishlistIds.includes(product.id);

  // Deduplicate variants by size so Quick Add presents one button per size,
  // preferring an in-stock variant whenever available across colors.
  const quickAddSizes = useMemo(() => {
    const sizeMap = new Map<string, ProductVariant>();
    for (const variant of product.variants ?? []) {
      const existing = sizeMap.get(variant.size);
      if (!existing || (existing.stock === 0 && variant.stock > 0)) {
        sizeMap.set(variant.size, variant);
      }
    }
    return Array.from(sizeMap.values());
  }, [product.variants]);

  const handleToggleWishlist = async (
    e: React.MouseEvent<HTMLButtonElement>
  ) => {
    e.preventDefault();
    e.stopPropagation();
    await toggleWishlist(product.id);
  };

  const handleQuickAdd = async (
    e: React.MouseEvent<HTMLButtonElement>,
    variant: ProductVariant
  ) => {
    e.preventDefault();
    e.stopPropagation();
    if (variant.stock <= 0 || addingVariantId !== null) {
      return;
    }

    setAddingVariantId(variant.id);
    try {
      await addToCart(variant.id, 1);
    } catch {
      // Error toast is handled by AppContext.addToCart
    } finally {
      setAddingVariantId(null);
    }
  };

  const hasDiscount =
    product.original_price !== null && product.original_price > product.price;

  return (
    <article className="group flex flex-col">
      <Link
        href={`/products/${product.slug}`}
        className="relative block aspect-[3/4] w-full overflow-hidden bg-[#F3F2EE]"
      >
        {product.thumbnail_url ? (
          <img
            src={product.thumbnail_url}
            alt={product.name}
            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center text-[10px] tracking-[0.2em] text-[#666666] uppercase">
            GAZU
          </div>
        )}

        {/* Wishlist Toggle (top-right circular button) */}
        <button
          type="button"
          onClick={handleToggleWishlist}
          aria-label={
            isWishlisted ? "Remove from wishlist" : "Save to wishlist"
          }
          className="absolute top-3 right-3 z-10 flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-white/90 text-[#111111] transition-colors hover:bg-white"
        >
          <Heart
            className={cn(
              "size-4 transition-colors",
              isWishlisted ? "fill-[#111111] text-[#111111]" : "text-[#111111]"
            )}
            strokeWidth={1.5}
          />
        </button>

        {/* Desktop Hover Quick Add Bar */}
        {quickAddSizes.length > 0 && (
          <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 hidden translate-y-full border-t border-[#E5E4E0] bg-white/95 px-2.5 py-2.5 opacity-0 transition-all duration-200 group-hover:pointer-events-auto group-hover:translate-y-0 group-hover:opacity-100 lg:block">
            <p className="mb-1.5 text-[9px] font-medium tracking-[0.18em] text-[#666666] uppercase">
              QUICK ADD
            </p>
            <div className="flex flex-wrap gap-1.5">
              {quickAddSizes.map((variant) => {
                const outOfStock = variant.stock <= 0;
                const isAdding = addingVariantId === variant.id;
                return (
                  <button
                    key={variant.id}
                    type="button"
                    disabled={outOfStock || addingVariantId !== null}
                    onClick={(e) => handleQuickAdd(e, variant)}
                    className={cn(
                      "min-w-8 cursor-pointer rounded-none border px-2 py-1 text-[10px] font-medium tracking-[0.12em] uppercase transition-colors",
                      outOfStock
                        ? "cursor-not-allowed border-[#E5E4E0] bg-[#F7F6F3] text-[#666666] line-through opacity-60"
                        : "border-[#E5E4E0] bg-white text-[#111111] hover:border-[#111111] hover:bg-[#111111] hover:text-white",
                      isAdding && "bg-[#111111] text-white"
                    )}
                  >
                    {isAdding ? "..." : variant.size}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </Link>

      {/* Product Meta */}
      <div className="mt-3 space-y-1.5">
        <Link
          href={`/products/${product.slug}`}
          className="block truncate text-sm font-medium text-[#111111] hover:underline"
        >
          {product.name}
        </Link>

        {product.colors && product.colors.length > 0 && (
          <div className="flex items-center gap-1.5" aria-label="Available colors">
            {product.colors.map((color) => (
              <span
                key={`${color.color_name}-${color.color_hex}`}
                title={color.color_name}
                className="inline-block size-2.5 rounded-full border border-[#E5E4E0]"
                style={{ backgroundColor: color.color_hex }}
              />
            ))}
          </div>
        )}

        <div className="flex items-baseline gap-2">
          <span className="text-sm font-semibold text-[#111111]">
            {formatINR(product.price)}
          </span>
          {hasDiscount && product.original_price !== null && (
            <span className="text-xs text-[#666666] line-through">
              {formatINR(product.original_price)}
            </span>
          )}
        </div>
      </div>
    </article>
  );
}

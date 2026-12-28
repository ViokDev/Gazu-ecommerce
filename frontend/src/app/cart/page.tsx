"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Minus, Plus, ShoppingBag, Tag, Trash2, X } from "lucide-react";
import { Progress } from "@/components/ui/progress";
import { useApp } from "@/context/AppContext";
import {
  ACTIVE_PROMO_STORAGE_KEY,
  ApiError,
  apiFetch,
  formatINR,
} from "@/lib/api";
import type { PromoValidation } from "@/types";

export default function FullCartPage() {
  const { cart, updateCartItem, removeCartItem } = useApp();

  const [promoCodeInput, setPromoCodeInput] = useState("");
  const [appliedPromo, setAppliedPromo] = useState<PromoValidation | null>(null);
  const [promoError, setPromoError] = useState<string | null>(null);
  const [isValidatingPromo, setIsValidatingPromo] = useState(false);

  const threshold = cart.free_delivery_threshold || 999;
  const progressValue = Math.min(
    100,
    Math.round((cart.subtotal / threshold) * 100)
  );

  const appliedCode = appliedPromo?.code ?? null;

  useEffect(() => {
    if (!appliedCode || cart.subtotal <= 0) {
      return;
    }

    const codeToCheck = appliedCode;
    let cancelled = false;

    apiFetch<PromoValidation>("/promo/validate", {
      method: "POST",
      body: JSON.stringify({
        code: codeToCheck,
        subtotal: cart.subtotal,
      }),
    })
      .then((res) => {
        if (!cancelled) {
          setAppliedPromo(res);
          setPromoError(null);
          if (typeof window !== "undefined") {
            window.sessionStorage.setItem(ACTIVE_PROMO_STORAGE_KEY, res.code);
          }
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setAppliedPromo(null);
          setPromoError(
            err instanceof ApiError
              ? err.message
              : "Promo code no longer applies to this subtotal"
          );
          if (typeof window !== "undefined") {
            window.sessionStorage.removeItem(ACTIVE_PROMO_STORAGE_KEY);
          }
        }
      });

    return () => {
      cancelled = true;
    };
  }, [cart.subtotal, appliedCode]);

  const handleApplyPromo = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const trimmed = promoCodeInput.trim().toUpperCase();
    if (!trimmed) {
      setPromoError("Please enter a promo code");
      return;
    }

    setIsValidatingPromo(true);
    setPromoError(null);

    try {
      const result = await apiFetch<PromoValidation>("/promo/validate", {
        method: "POST",
        body: JSON.stringify({
          code: trimmed,
          subtotal: cart.subtotal,
        }),
      });
      setAppliedPromo(result);
      setPromoCodeInput("");
      if (typeof window !== "undefined") {
        window.sessionStorage.setItem(ACTIVE_PROMO_STORAGE_KEY, result.code);
      }
    } catch (err) {
      setAppliedPromo(null);
      setPromoError(
        err instanceof ApiError ? err.message : "Invalid promo code"
      );
      if (typeof window !== "undefined") {
        window.sessionStorage.removeItem(ACTIVE_PROMO_STORAGE_KEY);
      }
    } finally {
      setIsValidatingPromo(false);
    }
  };

  const handleRemovePromo = () => {
    setAppliedPromo(null);
    setPromoError(null);
    if (typeof window !== "undefined") {
      window.sessionStorage.removeItem(ACTIVE_PROMO_STORAGE_KEY);
    }
  };

  const activePromo = cart.subtotal > 0 ? appliedPromo : null;
  const discountAmount = activePromo ? activePromo.discount_amount : 0;
  const estimatedDelivery =
    cart.subtotal === 0 ? 0 : cart.subtotal >= threshold ? 0 : 99;
  const estimatedTotal = Math.max(
    0,
    cart.subtotal - discountAmount + estimatedDelivery
  );

  if (cart.items.length === 0) {
    return (
      <div className="bg-white py-20">
        <div className="mx-auto max-w-[1440px] px-4 sm:px-8 lg:px-12">
          <div className="mx-auto max-w-md border border-[#E5E4E0] bg-[#F7F6F3] p-12 text-center">
            <div className="mx-auto flex size-14 items-center justify-center border border-[#E5E4E0] bg-white">
              <ShoppingBag
                className="size-6 text-[#111111]"
                strokeWidth={1.5}
              />
            </div>
            <h1 className="mt-5 font-heading text-lg font-bold tracking-[0.16em] text-[#111111] uppercase">
              YOUR SHOPPING BAG IS EMPTY
            </h1>
            <p className="mt-2 text-xs leading-relaxed text-[#666666]">
              Explore our curated minimalist essentials and seasonal arrivals.
            </p>
            <Link
              href="/shop?is_new_in=true"
              className="mt-6 inline-flex h-11 items-center justify-center rounded-none bg-[#111111] px-8 text-[11px] font-semibold tracking-[0.18em] text-white uppercase transition-colors hover:bg-[#262626]"
            >
              SHOP NEW IN
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white py-10 sm:py-12">
      <div className="mx-auto max-w-[1440px] px-4 sm:px-8 lg:px-12">
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
          {/* Left Column (8 cols): Bag Items */}
          <div className="lg:col-span-8">
            <div className="border-b border-[#E5E4E0] pb-5">
              <h1 className="font-heading text-2xl font-bold tracking-[0.14em] text-[#111111] uppercase sm:text-3xl">
                SHOPPING BAG ({cart.total_items}{" "}
                {cart.total_items === 1 ? "ITEM" : "ITEMS"})
              </h1>
            </div>

            {/* Free Delivery Progress Bar */}
            <div className="mt-5 border border-[#E5E4E0] bg-[#F3F2EE] p-4">
              <p className="mb-2.5 text-[11px] font-medium tracking-[0.16em] text-[#111111] uppercase">
                {cart.is_free_delivery
                  ? "YOU'VE UNLOCKED FREE DELIVERY"
                  : `ADD ${formatINR(cart.free_delivery_remaining)} MORE FOR FREE DELIVERY`}
              </p>
              <Progress
                value={progressValue}
                className="h-1.5 rounded-none bg-[#E5E4E0] [&_[data-slot=progress-indicator]]:bg-[#111111]"
              />
            </div>

            {/* Items List */}
            <div className="mt-6 divide-y divide-[#E5E4E0] border-t border-b border-[#E5E4E0]">
              {cart.items.map((item) => (
                <div
                  key={item.cart_item_id}
                  className="flex flex-col gap-4 py-6 sm:flex-row sm:items-center"
                >
                  <Link
                    href={`/products/${item.product_slug}`}
                    className="h-32 w-24 shrink-0 overflow-hidden border border-[#E5E4E0] bg-[#F3F2EE]"
                  >
                    {item.image_url ? (
                      <img
                        src={item.image_url}
                        alt={item.product_name}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-[10px] tracking-[0.18em] text-[#666666] uppercase">
                        GAZU
                      </div>
                    )}
                  </Link>

                  <div className="flex min-w-0 flex-1 flex-col justify-between gap-4 sm:flex-row sm:items-center">
                    <div className="min-w-0 space-y-1.5">
                      <Link
                        href={`/products/${item.product_slug}`}
                        className="block truncate text-sm font-semibold text-[#111111] hover:underline"
                      >
                        {item.product_name}
                      </Link>
                      <p className="text-[11px] tracking-[0.12em] text-[#666666] uppercase">
                        COLOR: {item.color_name} · SIZE: {item.size}
                      </p>
                      <p className="text-xs text-[#666666]">
                        Unit Price: {formatINR(item.unit_price)}
                      </p>

                      <button
                        type="button"
                        onClick={() => removeCartItem(item.cart_item_id)}
                        className="inline-flex cursor-pointer items-center gap-1.5 pt-1 text-[10px] font-medium tracking-[0.16em] text-[#666666] uppercase transition-colors hover:text-[#111111]"
                      >
                        <Trash2 className="size-3.5" strokeWidth={1.5} />
                        <span>REMOVE</span>
                      </button>
                    </div>

                    <div className="flex items-center justify-between gap-6 sm:justify-end">
                      {/* Quantity Stepper */}
                      <div className="inline-flex h-9 items-center rounded-none border border-[#E5E4E0] bg-white">
                        <button
                          type="button"
                          onClick={() =>
                            updateCartItem(item.cart_item_id, item.quantity - 1)
                          }
                          aria-label="Decrease quantity"
                          className="flex h-full w-9 cursor-pointer items-center justify-center text-[#111111] transition-colors hover:bg-[#F3F2EE]"
                        >
                          <Minus className="size-3.5" strokeWidth={1.5} />
                        </button>
                        <span className="w-9 text-center text-xs font-medium text-[#111111]">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          disabled={item.quantity >= item.available_stock}
                          onClick={() =>
                            updateCartItem(item.cart_item_id, item.quantity + 1)
                          }
                          aria-label="Increase quantity"
                          className="flex h-full w-9 cursor-pointer items-center justify-center text-[#111111] transition-colors hover:bg-[#F3F2EE] disabled:cursor-not-allowed disabled:opacity-35"
                        >
                          <Plus className="size-3.5" strokeWidth={1.5} />
                        </button>
                      </div>

                      <p className="min-w-20 text-right text-sm font-semibold text-[#111111]">
                        {formatINR(item.line_total)}
                      </p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Right Column (4 cols): Order Summary */}
          <div className="lg:sticky lg:top-28 lg:col-span-4 lg:self-start">
            <div className="border border-[#E5E4E0] bg-[#F7F6F3] p-6">
              <h2 className="border-b border-[#E5E4E0] pb-4 font-heading text-sm font-bold tracking-[0.18em] text-[#111111] uppercase">
                ORDER SUMMARY
              </h2>

              {/* Promo Code */}
              <div className="border-b border-[#E5E4E0] py-5">
                <p className="mb-2 text-[10px] font-medium tracking-[0.18em] text-[#666666] uppercase">
                  PROMO CODE
                </p>

                {activePromo ? (
                  <div className="flex items-center justify-between border border-[#111111] bg-white px-3 py-2.5">
                    <div className="flex items-center gap-2">
                      <Tag className="size-3.5 text-[#111111]" strokeWidth={1.5} />
                      <span className="text-[11px] font-semibold tracking-[0.14em] text-[#111111] uppercase">
                        {activePromo.code}
                      </span>
                      <span className="text-[11px] text-[#15803D]">
                        (-{formatINR(activePromo.discount_amount)})
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={handleRemovePromo}
                      aria-label="Remove promo code"
                      className="cursor-pointer text-[#666666] hover:text-[#111111]"
                    >
                      <X className="size-4" strokeWidth={1.5} />
                    </button>
                  </div>
                ) : (
                  <form onSubmit={handleApplyPromo} className="flex">
                    <input
                      type="text"
                      value={promoCodeInput}
                      onChange={(e) => setPromoCodeInput(e.target.value)}
                      placeholder="GAZU10 OR WELCOME200"
                      aria-label="Promo code"
                      className="h-10 flex-1 rounded-none border border-[#E5E4E0] bg-white px-3 text-[11px] tracking-[0.14em] text-[#111111] uppercase placeholder:text-[#666666] focus:border-[#111111] focus:outline-none"
                    />
                    <button
                      type="submit"
                      disabled={isValidatingPromo}
                      className="h-10 cursor-pointer rounded-none bg-[#111111] px-5 text-[11px] font-semibold tracking-[0.18em] text-white uppercase transition-colors hover:bg-[#262626] disabled:opacity-50"
                    >
                      {isValidatingPromo ? "..." : "APPLY"}
                    </button>
                  </form>
                )}

                {promoError && (
                  <p className="mt-2 text-xs text-[#B91C1C]">{promoError}</p>
                )}
              </div>

              {/* Totals */}
              <div className="space-y-3 py-5 text-xs">
                <div className="flex items-center justify-between text-[#666666]">
                  <span className="tracking-[0.12em] uppercase">Subtotal</span>
                  <span className="font-medium text-[#111111]">
                    {formatINR(cart.subtotal)}
                  </span>
                </div>

                {activePromo && (
                  <div className="flex items-center justify-between text-[#15803D]">
                    <span className="tracking-[0.12em] uppercase">
                      Promo Discount ({activePromo.code})
                    </span>
                    <span className="font-medium">
                      -{formatINR(activePromo.discount_amount)}
                    </span>
                  </div>
                )}

                <div className="flex items-center justify-between text-[#666666]">
                  <span className="tracking-[0.12em] uppercase">
                    Estimated Delivery
                  </span>
                  <span className="font-medium text-[#111111]">
                    {estimatedDelivery === 0
                      ? "FREE"
                      : formatINR(estimatedDelivery)}
                  </span>
                </div>

                <div className="flex items-center justify-between border-t border-[#E5E4E0] pt-3 text-sm font-semibold text-[#111111]">
                  <span className="tracking-[0.12em] uppercase">
                    Estimated Total
                  </span>
                  <span>{formatINR(estimatedTotal)}</span>
                </div>
              </div>

              <div className="space-y-3">
                <Link
                  href={
                    activePromo
                      ? `/checkout?promo=${encodeURIComponent(activePromo.code)}`
                      : "/checkout"
                  }
                  onClick={() => {
                    if (typeof window !== "undefined") {
                      if (activePromo) {
                        window.sessionStorage.setItem(
                          ACTIVE_PROMO_STORAGE_KEY,
                          activePromo.code
                        );
                      } else {
                        window.sessionStorage.removeItem(
                          ACTIVE_PROMO_STORAGE_KEY
                        );
                      }
                    }
                  }}
                  className="flex h-12 w-full items-center justify-center rounded-none bg-[#111111] text-[11px] font-semibold tracking-[0.2em] text-white uppercase transition-colors hover:bg-[#262626]"
                >
                  PROCEED TO CHECKOUT
                </Link>

                <div className="text-center">
                  <Link
                    href="/shop"
                    className="inline-block border-b border-[#111111] pb-0.5 text-[10px] font-semibold tracking-[0.18em] text-[#111111] uppercase hover:opacity-70"
                  >
                    CONTINUE SHOPPING
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

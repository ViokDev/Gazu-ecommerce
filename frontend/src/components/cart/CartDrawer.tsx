"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Minus, Plus, ShoppingBag, Tag, Trash2, X } from "lucide-react";
import { useApp } from "@/context/AppContext";
import { ApiError, apiFetch, formatINR } from "@/lib/api";
import { Progress } from "@/components/ui/progress";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import type { PromoValidation } from "@/types";

export function CartDrawer() {
  const {
    cart,
    isCartOpen,
    setIsCartOpen,
    updateCartItem,
    removeCartItem,
  } = useApp();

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

  // Re-validate applied promo whenever cart subtotal changes
  useEffect(() => {
    if (!appliedCode || cart.subtotal <= 0) {
      return;
    }

    const codeToCheck = appliedCode;
    let cancelled = false;
    async function revalidate() {
      try {
        const res = await apiFetch<PromoValidation>("/promo/validate", {
          method: "POST",
          body: JSON.stringify({
            code: codeToCheck,
            subtotal: cart.subtotal,
          }),
        });
        if (!cancelled) {
          setAppliedPromo(res);
          setPromoError(null);
        }
      } catch (err) {
        if (!cancelled) {
          setAppliedPromo(null);
          setPromoError(
            err instanceof ApiError
              ? err.message
              : "Promo code no longer applies to this subtotal"
          );
        }
      }
    }

    void revalidate();

    return () => {
      cancelled = true;
    };
  }, [cart.subtotal, appliedCode]);

  const handleApplyPromo = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const trimmed = promoCodeInput.trim().toUpperCase();
    if (!trimmed) {
      setPromoError("Enter a promo code");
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
    } catch (err) {
      setAppliedPromo(null);
      setPromoError(
        err instanceof ApiError ? err.message : "Invalid promo code"
      );
    } finally {
      setIsValidatingPromo(false);
    }
  };

  const activePromo = cart.subtotal > 0 ? appliedPromo : null;
  const discountAmount = activePromo ? activePromo.discount_amount : 0;
  const estimatedTotal = Math.max(0, cart.subtotal - discountAmount);

  return (
    <Sheet open={isCartOpen} onOpenChange={setIsCartOpen}>
      <SheetContent
        side="right"
        className="flex w-full flex-col gap-0 rounded-none border-l border-[#E5E4E0] bg-white p-0 shadow-none sm:max-w-md"
      >
        {/* Header */}
        <SheetHeader className="border-b border-[#E5E4E0] px-6 py-4 text-left">
          <SheetTitle className="font-heading text-sm font-bold tracking-[0.18em] text-[#111111] uppercase">
            YOUR BAG ({cart.total_items})
          </SheetTitle>
        </SheetHeader>

        {/* Free Delivery Progress Bar */}
        <div className="border-b border-[#E5E4E0] bg-[#F3F2EE] px-6 py-4">
          <p className="mb-2.5 text-[11px] font-medium tracking-[0.14em] text-[#111111] uppercase">
            {cart.is_free_delivery && cart.items.length > 0
              ? "YOU'VE UNLOCKED FREE DELIVERY"
              : `ADD ${formatINR(cart.free_delivery_remaining)} MORE FOR FREE DELIVERY`}
          </p>
          <Progress
            value={progressValue}
            className="h-1.5 rounded-none bg-[#E5E4E0] [&_[data-slot=progress-indicator]]:bg-[#111111]"
          />
        </div>

        {/* Cart Body */}
        {cart.items.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center px-6 py-12 text-center">
            <div className="flex size-14 items-center justify-center border border-[#E5E4E0] bg-[#F3F2EE]">
              <ShoppingBag className="size-6 text-[#111111]" strokeWidth={1.5} />
            </div>
            <p className="mt-5 font-heading text-sm font-bold tracking-[0.16em] text-[#111111] uppercase">
              YOUR BAG IS EMPTY
            </p>
            <p className="mt-2 max-w-xs text-xs leading-relaxed text-[#666666]">
              Explore our latest monochrome essentials and curated seasonal
              silhouettes.
            </p>
            <Link
              href="/shop?is_new_in=true"
              onClick={() => setIsCartOpen(false)}
              className="mt-6 inline-flex h-11 items-center justify-center bg-[#111111] px-8 text-[11px] font-semibold tracking-[0.18em] text-white uppercase transition-colors hover:bg-[#262626]"
            >
              SHOP NEW IN
            </Link>
          </div>
        ) : (
          <>
            <div className="flex-1 divide-y divide-[#E5E4E0] overflow-y-auto px-6">
              {cart.items.map((item) => (
                <div key={item.cart_item_id} className="flex gap-4 py-5">
                  <Link
                    href={`/products/${item.product_slug}`}
                    onClick={() => setIsCartOpen(false)}
                    className="h-28 w-22 shrink-0 overflow-hidden border border-[#E5E4E0] bg-[#EAE9E4]"
                  >
                    {item.image_url ? (
                      <img
                        src={item.image_url}
                        alt={item.product_name}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-[9px] tracking-[0.16em] text-[#666666] uppercase">
                        GAZU
                      </div>
                    )}
                  </Link>

                  <div className="flex min-w-0 flex-1 flex-col justify-between">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <Link
                          href={`/products/${item.product_slug}`}
                          onClick={() => setIsCartOpen(false)}
                          className="block truncate text-xs font-semibold text-[#111111] hover:underline"
                        >
                          {item.product_name}
                        </Link>
                        <p className="mt-1 text-[11px] tracking-[0.08em] text-[#666666] uppercase">
                          {item.color_name} / SIZE {item.size}
                        </p>
                        <p className="mt-0.5 text-[11px] text-[#666666]">
                          {formatINR(item.unit_price)} each
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() => removeCartItem(item.cart_item_id)}
                        aria-label={`Remove ${item.product_name}`}
                        className="cursor-pointer p-1 text-[#666666] transition-colors hover:text-[#111111]"
                      >
                        <Trash2 className="size-4" strokeWidth={1.5} />
                      </button>
                    </div>

                    <div className="mt-3 flex items-center justify-between">
                      {/* Quantity Stepper */}
                      <div className="inline-flex h-8 items-center rounded-none border border-[#E5E4E0] bg-white">
                        <button
                          type="button"
                          onClick={() =>
                            updateCartItem(item.cart_item_id, item.quantity - 1)
                          }
                          aria-label="Decrease quantity"
                          className="flex h-full w-8 cursor-pointer items-center justify-center text-[#111111] transition-colors hover:bg-[#F3F2EE]"
                        >
                          <Minus className="size-3" strokeWidth={1.5} />
                        </button>
                        <span className="w-8 text-center text-xs font-medium text-[#111111]">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          disabled={item.quantity >= item.available_stock}
                          onClick={() =>
                            updateCartItem(item.cart_item_id, item.quantity + 1)
                          }
                          aria-label="Increase quantity"
                          className="flex h-full w-8 cursor-pointer items-center justify-center text-[#111111] transition-colors hover:bg-[#F3F2EE] disabled:cursor-not-allowed disabled:opacity-35"
                        >
                          <Plus className="size-3" strokeWidth={1.5} />
                        </button>
                      </div>

                      <p className="text-xs font-semibold text-[#111111]">
                        {formatINR(item.line_total)}
                      </p>
                    </div>
                  </div>
                </div>
              ))}

              {/* Promo Code Section */}
              <div className="py-5">
                <p className="mb-2 text-[10px] font-medium tracking-[0.18em] text-[#666666] uppercase">
                  PROMO CODE
                </p>
                {activePromo ? (
                  <div className="flex items-center justify-between border border-[#111111] bg-[#F7F6F3] px-3 py-2.5">
                    <div className="flex items-center gap-2">
                      <Tag className="size-3.5 text-[#111111]" strokeWidth={1.5} />
                      <span className="text-[11px] font-semibold tracking-[0.14em] text-[#111111] uppercase">
                        {activePromo.code}
                      </span>
                      <span className="text-[11px] text-[#666666]">
                        (-{formatINR(activePromo.discount_amount)})
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setAppliedPromo(null);
                        setPromoError(null);
                      }}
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
                      className="h-10 flex-1 border border-[#E5E4E0] bg-white px-3 text-[11px] tracking-[0.14em] text-[#111111] uppercase placeholder:text-[#666666] focus:border-[#111111] focus:outline-none"
                    />
                    <button
                      type="submit"
                      disabled={isValidatingPromo}
                      className="h-10 cursor-pointer border border-l-0 border-[#111111] bg-[#111111] px-4 text-[11px] font-semibold tracking-[0.16em] text-white uppercase transition-colors hover:bg-[#262626] disabled:opacity-50"
                    >
                      {isValidatingPromo ? "..." : "APPLY"}
                    </button>
                  </form>
                )}
                {promoError && (
                  <p className="mt-2 text-[11px] text-[#DC2626]">{promoError}</p>
                )}
              </div>
            </div>

            {/* Footer */}
            <div className="border-t border-[#E5E4E0] bg-[#F7F6F3] px-6 py-5">
              <div className="space-y-2 text-xs">
                <div className="flex items-center justify-between text-[#666666]">
                  <span className="uppercase tracking-[0.14em]">Subtotal</span>
                  <span className="font-medium text-[#111111]">
                    {formatINR(cart.subtotal)}
                  </span>
                </div>
                {activePromo && (
                  <div className="flex items-center justify-between text-[#111111]">
                    <span className="uppercase tracking-[0.14em]">
                      Discount ({activePromo.code})
                    </span>
                    <span className="font-medium">
                      -{formatINR(activePromo.discount_amount)}
                    </span>
                  </div>
                )}
                <div className="flex items-center justify-between border-t border-[#E5E4E0] pt-2.5 text-sm font-semibold text-[#111111]">
                  <span className="uppercase tracking-[0.14em]">
                    Estimated Total
                  </span>
                  <span>{formatINR(estimatedTotal)}</span>
                </div>
              </div>

              <div className="mt-4 space-y-2.5">
                <Link
                  href={
                    activePromo
                      ? `/checkout?promo=${encodeURIComponent(activePromo.code)}`
                      : "/checkout"
                  }
                  onClick={() => setIsCartOpen(false)}
                  className="flex h-11 w-full items-center justify-center bg-[#111111] text-[11px] font-semibold tracking-[0.18em] text-white uppercase transition-colors hover:bg-[#262626]"
                >
                  PROCEED TO CHECKOUT
                </Link>
                <Link
                  href="/cart"
                  onClick={() => setIsCartOpen(false)}
                  className="flex h-10 w-full items-center justify-center border border-[#111111] bg-white text-[11px] font-semibold tracking-[0.18em] text-[#111111] uppercase transition-colors hover:bg-[#111111] hover:text-white"
                >
                  VIEW FULL CART
                </Link>
              </div>
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}

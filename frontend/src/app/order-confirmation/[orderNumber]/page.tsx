"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { Check } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { ApiError, apiFetch, formatDate, formatINR } from "@/lib/api";
import type { Order } from "@/types";

function OrderConfirmationContent() {
  const params = useParams<{ orderNumber?: string | string[] }>();
  const searchParams = useSearchParams();

  const rawOrderNumber = params?.orderNumber;
  const orderNumber = Array.isArray(rawOrderNumber)
    ? rawOrderNumber[0]
    : (rawOrderNumber ?? "");
  const email = searchParams.get("email") ?? "";

  const requestKey = `${orderNumber}::${email}`;

  const [order, setOrder] = useState<Order | null>(null);
  const [loadedKey, setLoadedKey] = useState<string>("");
  const [error, setError] = useState<string | null>(null);

  const isLoading = Boolean(orderNumber) && loadedKey !== requestKey;

  useEffect(() => {
    if (!orderNumber) return;

    let cancelled = false;
    const query = email ? `?email=${encodeURIComponent(email)}` : "";
    apiFetch<Order>(`/orders/${encodeURIComponent(orderNumber)}${query}`)
      .then((data) => {
        if (!cancelled) {
          setOrder(data);
          setError(null);
          setLoadedKey(requestKey);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setOrder(null);
          setError(
            err instanceof ApiError
              ? err.message
              : "Unable to load order confirmation."
          );
          setLoadedKey(requestKey);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [orderNumber, email, requestKey]);

  if (isLoading) {
    return (
      <div className="bg-[#F7F6F3] py-14">
        <div className="mx-auto max-w-3xl px-4 sm:px-8">
          <Skeleton className="h-[520px] w-full rounded-none bg-[#EAE9E4]" />
        </div>
      </div>
    );
  }

  if (error || !order) {
    return (
      <div className="bg-[#F7F6F3] py-20">
        <div className="mx-auto max-w-md px-4">
          <div className="border border-[#E5E4E0] bg-white p-10 text-center">
            <h1 className="font-heading text-lg font-bold tracking-[0.14em] text-[#111111] uppercase">
              ORDER NOT ACCESSIBLE
            </h1>
            <p className="mt-2 text-xs leading-relaxed text-[#666666]">
              {error || "We could not locate this order confirmation."}
            </p>
            <div className="mt-6 flex flex-col gap-2.5">
              <Link
                href="/track-order"
                className="flex h-11 items-center justify-center rounded-none bg-[#111111] text-[11px] font-semibold tracking-[0.18em] text-white uppercase"
              >
                TRACK AN ORDER
              </Link>
              <Link
                href="/shop"
                className="flex h-10 items-center justify-center rounded-none border border-[#111111] bg-white text-[11px] font-semibold tracking-[0.18em] text-[#111111] uppercase"
              >
                CONTINUE SHOPPING
              </Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const trackHref = `/track-order?order=${encodeURIComponent(order.order_number)}&email=${encodeURIComponent(order.customer_email)}`;

  return (
    <div className="bg-[#F7F6F3] py-12 sm:py-16">
      <div className="mx-auto max-w-3xl px-4 sm:px-8">
        <div className="border border-[#E5E4E0] bg-white p-6 sm:p-10">
          {/* Confirmation Header */}
          <div className="border-b border-[#E5E4E0] pb-8 text-center">
            <div className="mx-auto flex size-12 items-center justify-center border border-[#111111] bg-[#111111] text-white">
              <Check className="size-6" strokeWidth={1.5} />
            </div>
            <p className="mt-5 text-[10px] font-medium tracking-[0.2em] text-[#15803D] uppercase">
              THANK YOU FOR YOUR PURCHASE
            </p>
            <h1 className="mt-2 font-heading text-2xl font-bold tracking-[0.14em] text-[#111111] uppercase sm:text-3xl">
              ORDER CONFIRMED
            </h1>
            <p className="mt-2 text-xs text-[#666666]">
              Confirmation sent to{" "}
              <span className="font-medium text-[#111111]">
                {order.customer_email}
              </span>
            </p>
          </div>

          {/* Order Meta Grid */}
          <div className="grid grid-cols-1 gap-4 border-b border-[#E5E4E0] py-6 text-xs sm:grid-cols-3">
            <div>
              <p className="text-[10px] font-medium tracking-[0.18em] text-[#666666] uppercase">
                ORDER NUMBER
              </p>
              <p className="mt-1 font-semibold tracking-[0.06em] text-[#111111]">
                {order.order_number}
              </p>
            </div>
            <div>
              <p className="text-[10px] font-medium tracking-[0.18em] text-[#666666] uppercase">
                TRACKING NUMBER
              </p>
              <p className="mt-1 font-semibold tracking-[0.06em] text-[#111111]">
                {order.tracking_number || "Pending"}
              </p>
            </div>
            <div>
              <p className="text-[10px] font-medium tracking-[0.18em] text-[#666666] uppercase">
                ESTIMATED DELIVERY
              </p>
              <p className="mt-1 font-semibold text-[#111111]">
                {formatDate(order.estimated_delivery)}
              </p>
            </div>
          </div>

          {/* Shipping & Payment Info */}
          <div className="grid grid-cols-1 gap-6 border-b border-[#E5E4E0] py-6 text-xs sm:grid-cols-2">
            <div>
              <p className="text-[10px] font-semibold tracking-[0.18em] text-[#666666] uppercase">
                SHIPPING ADDRESS
              </p>
              <p className="mt-2 font-medium text-[#111111]">
                {order.shipping_name}
              </p>
              <p className="mt-0.5 text-[#666666]">{order.shipping_address}</p>
              <p className="text-[#666666]">
                {order.shipping_city} — {order.shipping_postal_code}
              </p>
              <p className="mt-0.5 text-[#666666]">{order.shipping_phone}</p>
            </div>

            <div>
              <p className="text-[10px] font-semibold tracking-[0.18em] text-[#666666] uppercase">
                DELIVERY &amp; PAYMENT
              </p>
              <p className="mt-2 text-[#111111] uppercase">
                {order.delivery_method} DELIVERY
              </p>
              <p className="mt-1 text-[#666666] uppercase">
                PAYMENT: {order.payment_method} ({order.payment_status})
              </p>
            </div>
          </div>

          {/* Items */}
          <div className="divide-y divide-[#E5E4E0] border-b border-[#E5E4E0]">
            {order.items.map((item) => (
              <div key={item.id} className="flex items-center gap-4 py-4">
                <div className="h-20 w-16 shrink-0 overflow-hidden border border-[#E5E4E0] bg-[#F3F2EE]">
                  {item.image_url ? (
                    <img
                      src={item.image_url}
                      alt={item.product_name}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center text-[9px] text-[#666666]">
                      GAZU
                    </div>
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-semibold text-[#111111]">
                    {item.product_name}
                  </p>
                  <p className="mt-1 text-[10px] tracking-[0.12em] text-[#666666] uppercase">
                    {item.color_name} · SIZE {item.size} · QTY {item.quantity}
                  </p>
                </div>
                <p className="text-xs font-semibold text-[#111111]">
                  {formatINR(item.line_total)}
                </p>
              </div>
            ))}
          </div>

          {/* Totals */}
          <div className="space-y-2 py-6 text-xs">
            <div className="flex justify-between text-[#666666]">
              <span className="uppercase tracking-[0.14em]">Subtotal</span>
              <span className="font-medium text-[#111111]">
                {formatINR(order.subtotal)}
              </span>
            </div>
            {order.discount_amount > 0 && (
              <div className="flex justify-between text-[#15803D]">
                <span className="uppercase tracking-[0.14em]">
                  Promo Discount{" "}
                  {order.promo_code ? `(${order.promo_code})` : ""}
                </span>
                <span className="font-medium">
                  -{formatINR(order.discount_amount)}
                </span>
              </div>
            )}
            <div className="flex justify-between text-[#666666]">
              <span className="uppercase tracking-[0.14em]">Delivery Fee</span>
              <span className="font-medium text-[#111111]">
                {order.shipping_fee === 0
                  ? "FREE"
                  : formatINR(order.shipping_fee)}
              </span>
            </div>
            <div className="flex justify-between border-t border-[#E5E4E0] pt-3 text-sm font-semibold text-[#111111]">
              <span className="uppercase tracking-[0.14em]">Total</span>
              <span>{formatINR(order.total_amount)}</span>
            </div>
          </div>

          {/* Actions */}
          <div className="flex flex-col gap-3 sm:flex-row">
            <Link
              href={trackHref}
              className="flex h-11 flex-1 items-center justify-center rounded-none bg-[#111111] text-[11px] font-semibold tracking-[0.18em] text-white uppercase transition-colors hover:bg-[#262626]"
            >
              TRACK ORDER
            </Link>
            <Link
              href="/shop"
              className="flex h-11 flex-1 items-center justify-center rounded-none border border-[#111111] bg-white text-[11px] font-semibold tracking-[0.18em] text-[#111111] uppercase transition-colors hover:bg-[#F3F2EE]"
            >
              CONTINUE SHOPPING
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function OrderConfirmationPage() {
  return (
    <Suspense
      fallback={
        <div className="bg-[#F7F6F3] py-14">
          <div className="mx-auto max-w-3xl px-4 sm:px-8">
            <Skeleton className="h-[520px] w-full rounded-none bg-[#EAE9E4]" />
          </div>
        </div>
      }
    >
      <OrderConfirmationContent />
    </Suspense>
  );
}

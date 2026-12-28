"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Check, Package, RotateCcw, Search, Truck } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { ApiError, apiFetch, formatDate, formatINR } from "@/lib/api";
import { cn } from "@/lib/utils";
import type { TrackOrderResponse } from "@/types";

const ORDER_STAGES = [
  { key: "placed", label: "PLACED" },
  { key: "packed", label: "PACKED" },
  { key: "shipped", label: "SHIPPED" },
  { key: "out_for_delivery", label: "OUT FOR DELIVERY" },
  { key: "delivered", label: "DELIVERED" },
] as const;

function TrackOrderContent() {
  const searchParams = useSearchParams();
  const initialOrder = searchParams.get("order") ?? "";
  const initialEmail = searchParams.get("email") ?? "";

  const [orderNumber, setOrderNumber] = useState(initialOrder);
  const [email, setEmail] = useState(initialEmail);
  const [result, setResult] = useState<TrackOrderResponse | null>(null);
  const [isSearching, setIsSearching] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const o = initialOrder.trim();
    const e = initialEmail.trim();
    if (!o || !e) return;

    let cancelled = false;
    apiFetch<TrackOrderResponse>("/orders/track", {
      method: "POST",
      body: JSON.stringify({ order_number: o, email: e }),
    })
      .then((data) => {
        if (!cancelled) {
          setResult(data);
          setError(null);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setResult(null);
          setError(
            err instanceof ApiError
              ? err.message
              : "Order not found for the provided details"
          );
        }
      });

    return () => {
      cancelled = true;
    };
  }, [initialOrder, initialEmail]);

  const handleTrackSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const cleanOrder = orderNumber.trim();
    const cleanEmail = email.trim();

    if (!cleanOrder || !cleanEmail) {
      setError("Please enter both your order number and email address");
      return;
    }

    setIsSearching(true);
    setError(null);

    try {
      const data = await apiFetch<TrackOrderResponse>("/orders/track", {
        method: "POST",
        body: JSON.stringify({
          order_number: cleanOrder,
          email: cleanEmail,
        }),
      });
      setResult(data);
    } catch (err) {
      setResult(null);
      setError(
        err instanceof ApiError
          ? err.message
          : "Order not found for the provided order number and email"
      );
    } finally {
      setIsSearching(false);
    }
  };

  const activeStageIndex = result
    ? ORDER_STAGES.findIndex(
        (s) => s.key === result.order_status.toLowerCase()
      )
    : -1;
  const isCancelled = result?.order_status.toLowerCase() === "cancelled";

  return (
    <div className="bg-[#F7F6F3] py-12 sm:py-16">
      <div className="mx-auto max-w-4xl px-4 sm:px-8">
        {/* Header & Search Form */}
        <div className="border border-[#E5E4E0] bg-white p-6 sm:p-10">
          <p className="text-[10px] font-medium tracking-[0.2em] text-[#666666] uppercase">
            REAL-TIME ORDER STATUS
          </p>
          <h1 className="mt-2 font-heading text-2xl font-bold tracking-[0.14em] text-[#111111] uppercase sm:text-3xl">
            TRACK ORDER
          </h1>
          <p className="mt-2 text-xs leading-relaxed text-[#666666]">
            Enter your GAZU order number and the email used at checkout to view
            live dispatch progress.
          </p>

          <form
            onSubmit={handleTrackSubmit}
            className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-12"
          >
            <div className="sm:col-span-5">
              <label
                htmlFor="track-order-num"
                className="mb-1.5 block text-[10px] font-semibold tracking-[0.18em] text-[#111111] uppercase"
              >
                ORDER NUMBER
              </label>
              <input
                id="track-order-num"
                type="text"
                required
                value={orderNumber}
                onChange={(e) => setOrderNumber(e.target.value)}
                placeholder="GZU-2026-0001"
                className="h-11 w-full rounded-none border border-[#E5E4E0] bg-white px-3 text-xs text-[#111111] uppercase placeholder:text-[#666666] focus:border-[#111111] focus:outline-none"
              />
            </div>

            <div className="sm:col-span-5">
              <label
                htmlFor="track-email"
                className="mb-1.5 block text-[10px] font-semibold tracking-[0.18em] text-[#111111] uppercase"
              >
                EMAIL ADDRESS
              </label>
              <input
                id="track-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="demo@gazu.com"
                className="h-11 w-full rounded-none border border-[#E5E4E0] bg-white px-3 text-xs text-[#111111] placeholder:text-[#666666] focus:border-[#111111] focus:outline-none"
              />
            </div>

            <div className="flex items-end sm:col-span-2">
              <button
                type="submit"
                disabled={isSearching}
                className="flex h-11 w-full cursor-pointer items-center justify-center gap-1.5 rounded-none bg-[#111111] text-[11px] font-semibold tracking-[0.18em] text-white uppercase transition-colors hover:bg-[#262626] disabled:opacity-50"
              >
                <Search className="size-3.5" strokeWidth={1.5} />
                <span>{isSearching ? "..." : "TRACK"}</span>
              </button>
            </div>
          </form>

          {error && (
            <p className="mt-4 border border-[#B91C1C]/30 bg-[#F7F6F3] px-3 py-2.5 text-xs text-[#B91C1C]">
              {error}
            </p>
          )}
        </div>

        {/* Result Panel */}
        {result && (
          <div className="mt-8 space-y-6 border border-[#E5E4E0] bg-white p-6 sm:p-10">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E5E4E0] pb-6">
              <div>
                <p className="text-[10px] font-medium tracking-[0.18em] text-[#666666] uppercase">
                  ORDER {result.order_number}
                </p>
                <h2 className="mt-1 font-heading text-lg font-bold tracking-[0.12em] text-[#111111] uppercase">
                  STATUS:{" "}
                  {isCancelled
                    ? "CANCELLED"
                    : result.order_status.replaceAll("_", " ")}
                </h2>
              </div>

              {isCancelled && (
                <span className="border border-[#B91C1C] px-3 py-1 text-[10px] font-semibold tracking-[0.18em] text-[#B91C1C] uppercase">
                  CANCELLED
                </span>
              )}
            </div>

            {/* 5-Step Progress Stepper */}
            {!isCancelled && (
              <div className="py-2">
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-5 sm:gap-0">
                  {ORDER_STAGES.map((stage, idx) => {
                    const completed = idx <= activeStageIndex;
                    const isCurrent = idx === activeStageIndex;
                    return (
                      <div
                        key={stage.key}
                        className={cn(
                          "flex items-center gap-2.5 border p-3 sm:flex-col sm:items-start sm:border-r-0 sm:last:border-r",
                          completed
                            ? "border-[#111111] bg-[#111111] text-white"
                            : "border-[#E5E4E0] bg-[#F7F6F3] text-[#666666]"
                        )}
                      >
                        <div className="flex items-center gap-2">
                          {completed ? (
                            <Check className="size-3.5" strokeWidth={1.75} />
                          ) : idx === 4 ? (
                            <Package className="size-3.5" strokeWidth={1.5} />
                          ) : (
                            <Truck className="size-3.5" strokeWidth={1.5} />
                          )}
                          <span className="text-[10px] font-semibold tracking-[0.14em] uppercase">
                            0{idx + 1}
                          </span>
                        </div>
                        <span
                          className={cn(
                            "text-[10px] tracking-[0.14em] uppercase",
                            isCurrent ? "font-bold" : "font-medium"
                          )}
                        >
                          {stage.label}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Meta Grid */}
            <div className="grid grid-cols-1 gap-6 border-t border-b border-[#E5E4E0] py-6 text-xs sm:grid-cols-3">
              <div>
                <p className="text-[10px] font-semibold tracking-[0.18em] text-[#666666] uppercase">
                  TRACKING NUMBER
                </p>
                <p className="mt-1.5 font-semibold text-[#111111]">
                  {result.tracking_number || "Pending"}
                </p>
              </div>
              <div>
                <p className="text-[10px] font-semibold tracking-[0.18em] text-[#666666] uppercase">
                  ESTIMATED DELIVERY
                </p>
                <p className="mt-1.5 font-semibold text-[#111111]">
                  {formatDate(result.estimated_delivery)}
                </p>
              </div>
              <div>
                <p className="text-[10px] font-semibold tracking-[0.18em] text-[#666666] uppercase">
                  SHIPPING TO
                </p>
                <p className="mt-1.5 font-medium text-[#111111]">
                  {result.shipping_name}
                </p>
                <p className="text-[#666666]">
                  {result.shipping_address}, {result.shipping_city}{" "}
                  {result.shipping_postal_code}
                </p>
              </div>
            </div>

            {/* 15-Day Return Eligibility Banner */}
            {result.can_return && (
              <div className="flex flex-col items-start justify-between gap-4 border border-[#111111] bg-[#F3F2EE] p-5 sm:flex-row sm:items-center">
                <div className="flex items-start gap-3">
                  <RotateCcw
                    className="mt-0.5 size-4 shrink-0 text-[#111111]"
                    strokeWidth={1.5}
                  />
                  <div>
                    <p className="text-[11px] font-semibold tracking-[0.16em] text-[#111111] uppercase">
                      ELIGIBLE FOR 15-DAY EASY RETURN / EXCHANGE
                    </p>
                    <p className="mt-1 text-xs text-[#666666]">
                      This delivered order is within our 15-day return window.
                    </p>
                  </div>
                </div>
                <Link
                  href={`/returns?order=${encodeURIComponent(result.order_number)}&email=${encodeURIComponent(result.customer_email)}`}
                  className="inline-flex h-10 shrink-0 items-center justify-center rounded-none bg-[#111111] px-5 text-[10px] font-semibold tracking-[0.18em] text-white uppercase transition-colors hover:bg-[#262626]"
                >
                  INITIATE 15-DAY RETURN / EXCHANGE
                </Link>
              </div>
            )}

            {/* Items */}
            <div className="divide-y divide-[#E5E4E0]">
              {result.items.map((item) => (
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

            <div className="flex justify-between border-t border-[#E5E4E0] pt-4 text-sm font-semibold text-[#111111]">
              <span className="uppercase tracking-[0.14em]">Order Total</span>
              <span>{formatINR(result.total_amount)}</span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default function TrackOrderPage() {
  return (
    <Suspense
      fallback={
        <div className="bg-[#F7F6F3] py-12">
          <div className="mx-auto max-w-4xl px-4 sm:px-8">
            <Skeleton className="h-64 w-full rounded-none bg-[#EAE9E4]" />
          </div>
        </div>
      }
    >
      <TrackOrderContent />
    </Suspense>
  );
}

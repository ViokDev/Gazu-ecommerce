"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Check, RotateCcw, Search } from "lucide-react";
import { toast } from "sonner";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { ApiError, apiFetch, formatINR } from "@/lib/api";
import { cn } from "@/lib/utils";
import type { OrderReturn, TrackOrderResponse } from "@/types";

const RETURN_REASONS = [
  "Size too small",
  "Size too large",
  "Changed my mind",
  "Damaged or defective",
  "Wrong item received",
];

const EXCHANGE_SIZES = ["XS", "S", "M", "L", "XL"];

function ReturnsContent() {
  const searchParams = useSearchParams();
  const initialOrder = searchParams.get("order") ?? "";
  const initialEmail = searchParams.get("email") ?? "";

  const [orderNumber, setOrderNumber] = useState(initialOrder);
  const [email, setEmail] = useState(initialEmail);
  const [orderData, setOrderData] = useState<TrackOrderResponse | null>(null);
  const [isLookingUp, setIsLookingUp] = useState(false);
  const [lookupError, setLookupError] = useState<string | null>(null);

  // Return Form State
  const [selectedItemId, setSelectedItemId] = useState<number | null>(null);
  const [reason, setReason] = useState(RETURN_REASONS[0]);
  const [resolutionType, setResolutionType] = useState<"exchange" | "refund">(
    "exchange"
  );
  const [exchangeSize, setExchangeSize] = useState("M");
  const [notes, setNotes] = useState("");
  const [proofImageUrl, setProofImageUrl] = useState("");
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submittedReturn, setSubmittedReturn] = useState<OrderReturn | null>(
    null
  );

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
          setOrderData(data);
          setLookupError(null);
          setSelectedItemId(data.items[0]?.id ?? null);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setOrderData(null);
          setLookupError(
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

  const handleLookupOrder = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const cleanOrder = orderNumber.trim();
    const cleanEmail = email.trim();
    if (!cleanOrder || !cleanEmail) {
      setLookupError("Please enter both your order number and email address");
      return;
    }

    setIsLookingUp(true);
    setLookupError(null);
    setSubmittedReturn(null);

    try {
      const data = await apiFetch<TrackOrderResponse>("/orders/track", {
        method: "POST",
        body: JSON.stringify({
          order_number: cleanOrder,
          email: cleanEmail,
        }),
      });
      setOrderData(data);
      setSelectedItemId(data.items[0]?.id ?? null);
    } catch (err) {
      setOrderData(null);
      setLookupError(
        err instanceof ApiError
          ? err.message
          : "Order not found for the provided order number and email"
      );
    } finally {
      setIsLookingUp(false);
    }
  };

  const handleSubmitReturn = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!orderData || !selectedItemId) {
      setSubmitError("Please select an item to return");
      return;
    }
    if (resolutionType === "exchange" && !exchangeSize) {
      setSubmitError("Please select an exchange size");
      return;
    }

    setIsSubmitting(true);
    setSubmitError(null);

    try {
      const created = await apiFetch<OrderReturn>("/returns", {
        method: "POST",
        body: JSON.stringify({
          order_number: orderData.order_number,
          email: orderData.customer_email,
          order_item_id: selectedItemId,
          reason,
          resolution_type: resolutionType,
          exchange_size: resolutionType === "exchange" ? exchangeSize : null,
          notes: notes.trim() || null,
          proof_image_url: proofImageUrl.trim() || null,
        }),
      });
      setSubmittedReturn(created);
      toast.success("Return request submitted");
    } catch (err) {
      const message =
        err instanceof ApiError
          ? err.message
          : "Unable to submit return request";
      setSubmitError(message);
      toast.error(message);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="bg-[#F7F6F3] py-12 sm:py-16">
      <div className="mx-auto max-w-4xl px-4 sm:px-8">
        {submittedReturn ? (
          <div className="border border-[#E5E4E0] bg-white p-8 text-center sm:p-12">
            <div className="mx-auto flex size-12 items-center justify-center bg-[#111111] text-white">
              <Check className="size-6" strokeWidth={1.5} />
            </div>
            <p className="mt-5 text-[10px] font-medium tracking-[0.2em] text-[#15803D] uppercase">
              RETURN REQUEST RECEIVED
            </p>
            <h1 className="mt-2 font-heading text-2xl font-bold tracking-[0.14em] text-[#111111] uppercase">
              REQUEST #{submittedReturn.id} CONFIRMED
            </h1>
            <p className="mx-auto mt-3 max-w-md text-xs leading-relaxed text-[#666666]">
              Your{" "}
              <span className="font-semibold text-[#111111] uppercase">
                {submittedReturn.resolution_type}
              </span>{" "}
              request is currently{" "}
              <span className="font-semibold text-[#111111] uppercase">
                {submittedReturn.status}
              </span>
              . Our courier partner will coordinate pickup within 48 hours.
            </p>

            <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
              <Link
                href="/account"
                className="inline-flex h-11 items-center justify-center rounded-none bg-[#111111] px-8 text-[11px] font-semibold tracking-[0.18em] text-white uppercase transition-colors hover:bg-[#262626]"
              >
                VIEW MY RETURNS
              </Link>
              <Link
                href="/"
                className="inline-flex h-11 items-center justify-center rounded-none border border-[#111111] bg-white px-8 text-[11px] font-semibold tracking-[0.18em] text-[#111111] uppercase transition-colors hover:bg-[#F3F2EE]"
              >
                BACK TO HOME
              </Link>
            </div>
          </div>
        ) : (
          <div className="space-y-8">
            {/* Lookup Card */}
            <div className="border border-[#E5E4E0] bg-white p-6 sm:p-10">
              <div className="flex items-center gap-2 text-[10px] font-medium tracking-[0.2em] text-[#666666] uppercase">
                <RotateCcw className="size-3.5" strokeWidth={1.5} />
                <span>HASSLE-FREE POLICY</span>
              </div>
              <h1 className="mt-2 font-heading text-2xl font-bold tracking-[0.14em] text-[#111111] uppercase sm:text-3xl">
                15-DAY EASY RETURNS &amp; EXCHANGES
              </h1>
              <p className="mt-2 text-xs leading-relaxed text-[#666666]">
                Delivered orders can be returned or exchanged for a different
                size within 15 days of delivery.
              </p>

              <form
                onSubmit={handleLookupOrder}
                className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-12"
              >
                <div className="sm:col-span-5">
                  <label
                    htmlFor="ret-order-num"
                    className="mb-1.5 block text-[10px] font-semibold tracking-[0.18em] text-[#111111] uppercase"
                  >
                    ORDER NUMBER
                  </label>
                  <input
                    id="ret-order-num"
                    type="text"
                    required
                    value={orderNumber}
                    onChange={(e) => setOrderNumber(e.target.value)}
                    placeholder="GZU-2026-0001"
                    className="h-11 w-full rounded-none border border-[#E5E4E0] bg-white px-3 text-xs text-[#111111] uppercase focus:border-[#111111] focus:outline-none"
                  />
                </div>

                <div className="sm:col-span-5">
                  <label
                    htmlFor="ret-email"
                    className="mb-1.5 block text-[10px] font-semibold tracking-[0.18em] text-[#111111] uppercase"
                  >
                    EMAIL ADDRESS
                  </label>
                  <input
                    id="ret-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="demo@gazu.com"
                    className="h-11 w-full rounded-none border border-[#E5E4E0] bg-white px-3 text-xs text-[#111111] focus:border-[#111111] focus:outline-none"
                  />
                </div>

                <div className="flex items-end sm:col-span-2">
                  <button
                    type="submit"
                    disabled={isLookingUp}
                    className="flex h-11 w-full cursor-pointer items-center justify-center gap-1.5 rounded-none bg-[#111111] text-[11px] font-semibold tracking-[0.18em] text-white uppercase transition-colors hover:bg-[#262626] disabled:opacity-50"
                  >
                    <Search className="size-3.5" strokeWidth={1.5} />
                    <span>{isLookingUp ? "..." : "FIND"}</span>
                  </button>
                </div>
              </form>

              {lookupError && (
                <p className="mt-4 border border-[#B91C1C]/30 bg-[#F7F6F3] px-3 py-2.5 text-xs text-[#B91C1C]">
                  {lookupError}
                </p>
              )}
            </div>

            {/* Order Found: Eligibility Check */}
            {orderData && !orderData.can_return && (
              <div className="border border-[#E5E4E0] bg-white p-6 sm:p-8">
                <p className="text-[11px] font-semibold tracking-[0.18em] text-[#B91C1C] uppercase">
                  NOT ELIGIBLE FOR RETURN
                </p>
                <h2 className="mt-2 font-heading text-lg font-bold tracking-[0.12em] text-[#111111] uppercase">
                  ORDER {orderData.order_number} ({orderData.order_status.toUpperCase()})
                </h2>
                <p className="mt-2 text-xs leading-relaxed text-[#666666]">
                  Under GAZU&apos;s 15-day return policy, returns and size
                  exchanges are available only once an order has been{" "}
                  <strong className="text-[#111111]">delivered</strong> and
                  within <strong className="text-[#111111]">15 days</strong> of
                  delivery. Need assistance? Visit our{" "}
                  <Link
                    href="/help"
                    className="border-b border-[#111111] font-medium text-[#111111]"
                  >
                    Help Center
                  </Link>
                  .
                </p>
              </div>
            )}

            {orderData && orderData.can_return && (
              <form
                onSubmit={handleSubmitReturn}
                className="space-y-6 border border-[#E5E4E0] bg-white p-6 sm:p-10"
              >
                <div className="border-b border-[#E5E4E0] pb-4">
                  <h2 className="font-heading text-base font-bold tracking-[0.16em] text-[#111111] uppercase">
                    1. SELECT ITEM TO RETURN ({orderData.order_number})
                  </h2>
                </div>

                <div className="space-y-3">
                  {orderData.items.map((item) => {
                    const selected = selectedItemId === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setSelectedItemId(item.id)}
                        className={cn(
                          "flex w-full cursor-pointer items-center gap-4 rounded-none border p-4 text-left transition-colors",
                          selected
                            ? "border-[#111111] bg-[#F7F6F3]"
                            : "border-[#E5E4E0] bg-white hover:border-[#666666]"
                        )}
                      >
                        <div className="h-20 w-16 shrink-0 overflow-hidden border border-[#E5E4E0] bg-[#EAE9E4]">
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
                            {item.color_name} · SIZE {item.size} · QTY{" "}
                            {item.quantity}
                          </p>
                          <p className="mt-1 text-xs font-medium text-[#111111]">
                            {formatINR(item.line_total)}
                          </p>
                        </div>
                        <span
                          className={cn(
                            "flex size-5 items-center justify-center border",
                            selected
                              ? "border-[#111111] bg-[#111111] text-white"
                              : "border-[#E5E4E0] bg-white"
                          )}
                        >
                          {selected && (
                            <Check className="size-3.5" strokeWidth={1.75} />
                          )}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <div className="border-t border-[#E5E4E0] pt-6">
                  <h2 className="font-heading text-base font-bold tracking-[0.16em] text-[#111111] uppercase">
                    2. RETURN DETAILS
                  </h2>

                  <div className="mt-5 space-y-5">
                    <div>
                      <label className="mb-1.5 block text-[10px] font-semibold tracking-[0.18em] text-[#111111] uppercase">
                        REASON FOR RETURN
                      </label>
                      <Select value={reason} onValueChange={setReason}>
                        <SelectTrigger className="h-11 w-full rounded-none border border-[#E5E4E0] bg-white px-3 text-xs text-[#111111] shadow-none focus-visible:border-[#111111] focus-visible:ring-0">
                          <SelectValue placeholder="Select a reason" />
                        </SelectTrigger>
                        <SelectContent className="rounded-none border border-[#E5E4E0] bg-white shadow-none ring-0">
                          {RETURN_REASONS.map((r) => (
                            <SelectItem
                              key={r}
                              value={r}
                              className="rounded-none text-xs"
                            >
                              {r}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>

                    <div>
                      <label className="mb-2 block text-[10px] font-semibold tracking-[0.18em] text-[#111111] uppercase">
                        RESOLUTION TYPE
                      </label>
                      <div className="grid grid-cols-2 gap-3">
                        <button
                          type="button"
                          onClick={() => setResolutionType("exchange")}
                          className={cn(
                            "h-11 cursor-pointer rounded-none border text-[11px] font-semibold tracking-[0.18em] uppercase transition-colors",
                            resolutionType === "exchange"
                              ? "border-[#111111] bg-[#111111] text-white"
                              : "border-[#E5E4E0] bg-white text-[#111111] hover:border-[#111111]"
                          )}
                        >
                          EXCHANGE SIZE
                        </button>
                        <button
                          type="button"
                          onClick={() => setResolutionType("refund")}
                          className={cn(
                            "h-11 cursor-pointer rounded-none border text-[11px] font-semibold tracking-[0.18em] uppercase transition-colors",
                            resolutionType === "refund"
                              ? "border-[#111111] bg-[#111111] text-white"
                              : "border-[#E5E4E0] bg-white text-[#111111] hover:border-[#111111]"
                          )}
                        >
                          REFUND
                        </button>
                      </div>
                    </div>

                    {resolutionType === "exchange" && (
                      <div>
                        <label className="mb-2 block text-[10px] font-semibold tracking-[0.18em] text-[#111111] uppercase">
                          SELECT EXCHANGE SIZE
                        </label>
                        <div className="grid grid-cols-5 gap-2">
                          {EXCHANGE_SIZES.map((s) => (
                            <button
                              key={s}
                              type="button"
                              onClick={() => setExchangeSize(s)}
                              className={cn(
                                "h-10 cursor-pointer rounded-none border text-xs font-medium uppercase transition-colors",
                                exchangeSize === s
                                  ? "border-[#111111] bg-[#111111] text-white"
                                  : "border-[#E5E4E0] bg-white text-[#111111] hover:border-[#111111]"
                              )}
                            >
                              {s}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    <div>
                      <label
                        htmlFor="ret-notes"
                        className="mb-1.5 block text-[10px] font-semibold tracking-[0.18em] text-[#111111] uppercase"
                      >
                        ADDITIONAL NOTES (OPTIONAL)
                      </label>
                      <Textarea
                        id="ret-notes"
                        value={notes}
                        onChange={(e) => setNotes(e.target.value)}
                        placeholder="Share fit feedback or pickup instructions..."
                        className="min-h-24 rounded-none border border-[#E5E4E0] bg-white text-xs text-[#111111] focus-visible:border-[#111111] focus-visible:ring-0"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="ret-proof"
                        className="mb-1.5 block text-[10px] font-semibold tracking-[0.18em] text-[#111111] uppercase"
                      >
                        PROOF IMAGE URL (OPTIONAL)
                      </label>
                      <input
                        id="ret-proof"
                        type="url"
                        value={proofImageUrl}
                        onChange={(e) => setProofImageUrl(e.target.value)}
                        placeholder="https://..."
                        className="h-11 w-full rounded-none border border-[#E5E4E0] bg-white px-3 text-xs text-[#111111] focus:border-[#111111] focus:outline-none"
                      />
                    </div>
                  </div>
                </div>

                {submitError && (
                  <p className="border border-[#B91C1C]/30 bg-[#F7F6F3] px-3 py-2 text-xs text-[#B91C1C]">
                    {submitError}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="flex h-12 w-full cursor-pointer items-center justify-center rounded-none bg-[#111111] text-[11px] font-semibold tracking-[0.2em] text-white uppercase transition-colors hover:bg-[#262626] disabled:opacity-50"
                >
                  {isSubmitting
                    ? "SUBMITTING REQUEST..."
                    : "SUBMIT RETURN REQUEST"}
                </button>
              </form>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

export default function ReturnsPage() {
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
      <ReturnsContent />
    </Suspense>
  );
}

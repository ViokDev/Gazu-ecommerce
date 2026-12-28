"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Check,
  CreditCard,
  Lock,
  MapPin,
  ShoppingBag,
  Smartphone,
  Tag,
  Truck,
  Wallet,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { Skeleton } from "@/components/ui/skeleton";
import { useApp } from "@/context/AppContext";
import {
  ACTIVE_PROMO_STORAGE_KEY,
  ApiError,
  apiFetch,
  formatINR,
} from "@/lib/api";
import { cn } from "@/lib/utils";
import type { Address, Order, PromoValidation } from "@/types";

type CheckoutStep = 1 | 2 | 3;
type DeliveryMethod = "standard" | "express";
type PaymentMethod = "card" | "upi" | "ewallet" | "cod";

const STEPS: { num: CheckoutStep; label: string }[] = [
  { num: 1, label: "01 SHIPPING" },
  { num: 2, label: "02 DELIVERY" },
  { num: 3, label: "03 PAYMENT" },
];

function CheckoutContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, token, cart, refreshCart } = useApp();

  const [step, setStep] = useState<CheckoutStep>(1);
  const [savedAddresses, setSavedAddresses] = useState<Address[]>([]);
  const [selectedAddressId, setSelectedAddressId] = useState<number | null>(
    null
  );

  // Step 1 fields
  const [customerEmail, setCustomerEmail] = useState("");
  const [shippingName, setShippingName] = useState("");
  const [shippingPhone, setShippingPhone] = useState("");
  const [shippingAddress, setShippingAddress] = useState("");
  const [shippingCity, setShippingCity] = useState("");
  const [shippingPostalCode, setShippingPostalCode] = useState("");
  const [shippingError, setShippingError] = useState<string | null>(null);

  // Step 2 fields
  const [deliveryMethod, setDeliveryMethod] =
    useState<DeliveryMethod>("standard");

  // Step 3 fields
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("card");
  const [cardNumber, setCardNumber] = useState("");
  const [cardExpiry, setCardExpiry] = useState("");
  const [cardCvv, setCardCvv] = useState("");
  const [upiId, setUpiId] = useState("");
  const [paymentError, setPaymentError] = useState<string | null>(null);
  const [isPlacingOrder, setIsPlacingOrder] = useState(false);
  const [isRedirecting, setIsRedirecting] = useState(false);

  // Promo state
  const [promoCodeInput, setPromoCodeInput] = useState("");
  const [appliedPromo, setAppliedPromo] = useState<PromoValidation | null>(null);
  const [promoError, setPromoError] = useState<string | null>(null);
  const [isValidatingPromo, setIsValidatingPromo] = useState(false);

  const queryPromo = searchParams.get("promo") ?? "";

  // Prefill member email & fetch saved addresses when logged in
  useEffect(() => {
    if (!token || !user) {
      return;
    }

    let cancelled = false;
    apiFetch<Address[]>("/addresses")
      .then((addresses) => {
        if (cancelled) return;
        const list = addresses ?? [];
        setSavedAddresses(list);

        setCustomerEmail((prev) => prev || user.email);
        const defaultAddr = list.find((a) => a.is_default) ?? list[0];
        if (defaultAddr) {
          setSelectedAddressId(defaultAddr.id);
          setShippingName((prev) => prev || defaultAddr.recipient_name);
          setShippingPhone((prev) => prev || defaultAddr.phone);
          setShippingAddress((prev) => prev || defaultAddr.street_address);
          setShippingCity((prev) => prev || defaultAddr.city);
          setShippingPostalCode((prev) => prev || defaultAddr.postal_code);
        } else {
          setShippingName((prev) => prev || user.full_name);
          setShippingPhone((prev) => prev || user.phone || "");
        }
      })
      .catch(() => {
        if (!cancelled) {
          setCustomerEmail((prev) => prev || user.email);
          setShippingName((prev) => prev || user.full_name);
          setShippingPhone((prev) => prev || user.phone || "");
        }
      });

    return () => {
      cancelled = true;
    };
  }, [token, user]);

  // Auto-load & validate promo from URL query or sessionStorage
  useEffect(() => {
    if (cart.subtotal <= 0) {
      return;
    }

    const storedPromo =
      typeof window !== "undefined"
        ? window.sessionStorage.getItem(ACTIVE_PROMO_STORAGE_KEY) || ""
        : "";
    const codeToValidate = (
      appliedPromo?.code ||
      queryPromo ||
      storedPromo
    ).trim();
    if (!codeToValidate) {
      return;
    }

    let cancelled = false;
    apiFetch<PromoValidation>("/promo/validate", {
      method: "POST",
      body: JSON.stringify({
        code: codeToValidate,
        subtotal: cart.subtotal,
      }),
    })
      .then((res) => {
        if (!cancelled) {
          setAppliedPromo(res);
          setPromoError(null);
        }
      })
      .catch((err) => {
        if (!cancelled && appliedPromo) {
          setAppliedPromo(null);
          setPromoError(
            err instanceof ApiError
              ? err.message
              : "Promo code no longer applies"
          );
        }
      });

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cart.subtotal, queryPromo]);

  const applySavedAddress = (addr: Address) => {
    setSelectedAddressId(addr.id);
    setShippingName(addr.recipient_name);
    setShippingPhone(addr.phone);
    setShippingAddress(addr.street_address);
    setShippingCity(addr.city);
    setShippingPostalCode(addr.postal_code);
    setShippingError(null);
  };

  const handleContinueToDelivery = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const emailClean = customerEmail.trim();
    if (
      !emailClean ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailClean) ||
      !shippingName.trim() ||
      !shippingPhone.trim() ||
      !shippingAddress.trim() ||
      !shippingCity.trim() ||
      !shippingPostalCode.trim()
    ) {
      setShippingError("Please complete all required contact and shipping fields");
      return;
    }
    setShippingError(null);
    setStep(2);
  };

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
      const res = await apiFetch<PromoValidation>("/promo/validate", {
        method: "POST",
        body: JSON.stringify({
          code: trimmed,
          subtotal: cart.subtotal,
        }),
      });
      setAppliedPromo(res);
      setPromoCodeInput("");
      if (typeof window !== "undefined") {
        window.sessionStorage.setItem(ACTIVE_PROMO_STORAGE_KEY, res.code);
      }
      toast.success(`Promo ${res.code} applied`);
    } catch (err) {
      setAppliedPromo(null);
      setPromoError(
        err instanceof ApiError ? err.message : "Invalid promo code"
      );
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

  const deliveryFee = useMemo(() => {
    if (deliveryMethod === "express") {
      return 149;
    }
    return cart.subtotal >= (cart.free_delivery_threshold || 999) ? 0 : 99;
  }, [deliveryMethod, cart.subtotal, cart.free_delivery_threshold]);

  const discountAmount = appliedPromo ? appliedPromo.discount_amount : 0;
  const totalAmount = Math.max(0, cart.subtotal - discountAmount + deliveryFee);

  const handlePlaceOrder = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    if (paymentMethod === "card") {
      if (!cardNumber.trim() || !cardExpiry.trim() || !cardCvv.trim()) {
        setPaymentError("Please enter your card details");
        return;
      }
    } else if (paymentMethod === "upi") {
      if (!upiId.trim() || !upiId.includes("@")) {
        setPaymentError("Please enter a valid UPI ID (e.g. name@okaxis)");
        return;
      }
    }

    setPaymentError(null);
    setIsPlacingOrder(true);

    try {
      const order = await apiFetch<Order>("/orders/checkout", {
        method: "POST",
        body: JSON.stringify({
          customer_email: customerEmail.trim(),
          shipping_name: shippingName.trim(),
          shipping_phone: shippingPhone.trim(),
          shipping_address: shippingAddress.trim(),
          shipping_city: shippingCity.trim(),
          shipping_postal_code: shippingPostalCode.trim(),
          delivery_method: deliveryMethod,
          payment_method: paymentMethod,
          promo_code: appliedPromo ? appliedPromo.code : null,
        }),
      });

      setIsRedirecting(true);
      if (typeof window !== "undefined") {
        window.sessionStorage.removeItem(ACTIVE_PROMO_STORAGE_KEY);
      }
      await refreshCart();
      toast.success(`Order ${order.order_number} confirmed`);
      router.replace(
        `/order-confirmation/${encodeURIComponent(order.order_number)}?email=${encodeURIComponent(order.customer_email)}`
      );
    } catch (err) {
      const message =
        err instanceof ApiError
          ? err.message
          : "Unable to complete checkout. Please try again.";
      setPaymentError(message);
      toast.error(message);
    } finally {
      setIsPlacingOrder(false);
    }
  };

  if (cart.items.length === 0 && !isRedirecting) {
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
              YOUR BAG IS EMPTY
            </h1>
            <p className="mt-2 text-xs leading-relaxed text-[#666666]">
              Add pieces to your shopping bag before proceeding to checkout.
            </p>
            <Link
              href="/shop"
              className="mt-6 inline-flex h-11 items-center justify-center rounded-none bg-[#111111] px-8 text-[11px] font-semibold tracking-[0.18em] text-white uppercase transition-colors hover:bg-[#262626]"
            >
              RETURN TO SHOP
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white py-10 sm:py-12">
      <div className="mx-auto max-w-[1200px] px-4 sm:px-8">
        <div className="border-b border-[#E5E4E0] pb-6">
          <p className="text-[10px] font-medium tracking-[0.2em] text-[#666666] uppercase">
            {user ? `MEMBER CHECKOUT · ${user.email}` : "GUEST CHECKOUT"}
          </p>
          <h1 className="mt-2 font-heading text-2xl font-bold tracking-[0.14em] text-[#111111] uppercase sm:text-3xl">
            CHECKOUT
          </h1>

          {/* Horizontal Sharp Stepper */}
          <div className="mt-6 grid grid-cols-3 border border-[#E5E4E0]">
            {STEPS.map((s) => {
              const isCurrent = step === s.num;
              const isCompleted = step > s.num;
              return (
                <button
                  key={s.num}
                  type="button"
                  disabled={s.num > step}
                  onClick={() => {
                    if (s.num < step) setStep(s.num);
                  }}
                  className={cn(
                    "flex h-11 items-center justify-center gap-2 border-r border-[#E5E4E0] px-2 text-[10px] font-semibold tracking-[0.16em] uppercase transition-colors last:border-r-0 sm:text-[11px]",
                    isCurrent
                      ? "bg-[#111111] text-white"
                      : isCompleted
                        ? "cursor-pointer bg-[#F3F2EE] text-[#111111] hover:bg-[#EAE9E4]"
                        : "cursor-default bg-white text-[#666666]"
                  )}
                >
                  {isCompleted && <Check className="size-3.5" strokeWidth={1.5} />}
                  <span>{s.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="mt-8 grid grid-cols-1 gap-10 lg:grid-cols-12">
          {/* Left Column (7 cols): Step Form */}
          <div className="lg:col-span-7">
            {step === 1 && (
              <form onSubmit={handleContinueToDelivery} className="space-y-6">
                {savedAddresses.length > 0 && (
                  <div className="space-y-3 border border-[#E5E4E0] bg-[#F7F6F3] p-4">
                    <div className="flex items-center gap-2 text-[10px] font-semibold tracking-[0.18em] text-[#111111] uppercase">
                      <MapPin className="size-3.5" strokeWidth={1.5} />
                      <span>SAVED ADDRESSES — 1-CLICK AUTOFILL</span>
                    </div>
                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                      {savedAddresses.map((addr) => {
                        const active = selectedAddressId === addr.id;
                        return (
                          <button
                            key={addr.id}
                            type="button"
                            onClick={() => applySavedAddress(addr)}
                            className={cn(
                              "cursor-pointer rounded-none border p-3 text-left transition-colors",
                              active
                                ? "border-[#111111] bg-white"
                                : "border-[#E5E4E0] bg-white hover:border-[#666666]"
                            )}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-[10px] font-semibold tracking-[0.16em] text-[#111111] uppercase">
                                {addr.label}
                              </span>
                              {addr.is_default && (
                                <span className="border border-[#E5E4E0] bg-[#F3F2EE] px-1.5 py-0.5 text-[9px] font-medium tracking-[0.14em] text-[#111111] uppercase">
                                  DEFAULT
                                </span>
                              )}
                            </div>
                            <p className="mt-1 text-xs font-medium text-[#111111]">
                              {addr.recipient_name}
                            </p>
                            <p className="mt-0.5 truncate text-[11px] text-[#666666]">
                              {addr.street_address}, {addr.city}{" "}
                              {addr.postal_code}
                            </p>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                <div className="space-y-4">
                  <h2 className="font-heading text-sm font-bold tracking-[0.18em] text-[#111111] uppercase">
                    CONTACT &amp; SHIPPING DETAILS
                  </h2>

                  <div>
                    <label
                      htmlFor="co-email"
                      className="mb-1.5 block text-[10px] font-semibold tracking-[0.18em] text-[#111111] uppercase"
                    >
                      EMAIL ADDRESS (FOR ORDER UPDATES)
                    </label>
                    <input
                      id="co-email"
                      type="email"
                      required
                      value={customerEmail}
                      onChange={(e) => setCustomerEmail(e.target.value)}
                      placeholder="you@example.com"
                      className="h-11 w-full rounded-none border border-[#E5E4E0] bg-white px-3 text-xs text-[#111111] focus:border-[#111111] focus:outline-none"
                    />
                  </div>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <label
                        htmlFor="co-name"
                        className="mb-1.5 block text-[10px] font-semibold tracking-[0.18em] text-[#111111] uppercase"
                      >
                        RECIPIENT FULL NAME
                      </label>
                      <input
                        id="co-name"
                        type="text"
                        required
                        value={shippingName}
                        onChange={(e) => setShippingName(e.target.value)}
                        placeholder="Aarav Sharma"
                        className="h-11 w-full rounded-none border border-[#E5E4E0] bg-white px-3 text-xs text-[#111111] focus:border-[#111111] focus:outline-none"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="co-phone"
                        className="mb-1.5 block text-[10px] font-semibold tracking-[0.18em] text-[#111111] uppercase"
                      >
                        PHONE NUMBER
                      </label>
                      <input
                        id="co-phone"
                        type="tel"
                        required
                        value={shippingPhone}
                        onChange={(e) => setShippingPhone(e.target.value)}
                        placeholder="+91 98765 43210"
                        className="h-11 w-full rounded-none border border-[#E5E4E0] bg-white px-3 text-xs text-[#111111] focus:border-[#111111] focus:outline-none"
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="co-address"
                      className="mb-1.5 block text-[10px] font-semibold tracking-[0.18em] text-[#111111] uppercase"
                    >
                      STREET ADDRESS
                    </label>
                    <input
                      id="co-address"
                      type="text"
                      required
                      value={shippingAddress}
                      onChange={(e) => setShippingAddress(e.target.value)}
                      placeholder="14 Linking Road, Bandra West"
                      className="h-11 w-full rounded-none border border-[#E5E4E0] bg-white px-3 text-xs text-[#111111] focus:border-[#111111] focus:outline-none"
                    />
                  </div>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <label
                        htmlFor="co-city"
                        className="mb-1.5 block text-[10px] font-semibold tracking-[0.18em] text-[#111111] uppercase"
                      >
                        CITY
                      </label>
                      <input
                        id="co-city"
                        type="text"
                        required
                        value={shippingCity}
                        onChange={(e) => setShippingCity(e.target.value)}
                        placeholder="Mumbai"
                        className="h-11 w-full rounded-none border border-[#E5E4E0] bg-white px-3 text-xs text-[#111111] focus:border-[#111111] focus:outline-none"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="co-postal"
                        className="mb-1.5 block text-[10px] font-semibold tracking-[0.18em] text-[#111111] uppercase"
                      >
                        POSTAL / PIN CODE
                      </label>
                      <input
                        id="co-postal"
                        type="text"
                        required
                        value={shippingPostalCode}
                        onChange={(e) => setShippingPostalCode(e.target.value)}
                        placeholder="400050"
                        className="h-11 w-full rounded-none border border-[#E5E4E0] bg-white px-3 text-xs text-[#111111] focus:border-[#111111] focus:outline-none"
                      />
                    </div>
                  </div>
                </div>

                {shippingError && (
                  <p className="border border-[#B91C1C]/30 bg-[#F7F6F3] px-3 py-2 text-xs text-[#B91C1C]">
                    {shippingError}
                  </p>
                )}

                <button
                  type="submit"
                  className="flex h-12 w-full cursor-pointer items-center justify-center rounded-none bg-[#111111] text-[11px] font-semibold tracking-[0.2em] text-white uppercase transition-colors hover:bg-[#262626]"
                >
                  CONTINUE TO DELIVERY
                </button>
              </form>
            )}

            {step === 2 && (
              <div className="space-y-6">
                <h2 className="font-heading text-sm font-bold tracking-[0.18em] text-[#111111] uppercase">
                  SELECT DELIVERY METHOD
                </h2>

                <div className="space-y-3">
                  <button
                    type="button"
                    onClick={() => setDeliveryMethod("standard")}
                    className={cn(
                      "flex w-full cursor-pointer items-start justify-between rounded-none border p-5 text-left transition-colors",
                      deliveryMethod === "standard"
                        ? "border-[#111111] bg-[#F7F6F3]"
                        : "border-[#E5E4E0] bg-white hover:border-[#666666]"
                    )}
                  >
                    <div className="flex items-start gap-3">
                      <Truck
                        className="mt-0.5 size-5 shrink-0 text-[#111111]"
                        strokeWidth={1.5}
                      />
                      <div>
                        <p className="text-xs font-semibold tracking-[0.14em] text-[#111111] uppercase">
                          STANDARD DELIVERY
                        </p>
                        <p className="mt-1 text-xs text-[#666666]">
                          Estimated delivery in 5 business days · Free above
                          ₹999
                        </p>
                      </div>
                    </div>
                    <span className="text-xs font-semibold text-[#111111]">
                      {cart.subtotal >= 999 ? "FREE" : formatINR(99)}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setDeliveryMethod("express")}
                    className={cn(
                      "flex w-full cursor-pointer items-start justify-between rounded-none border p-5 text-left transition-colors",
                      deliveryMethod === "express"
                        ? "border-[#111111] bg-[#F7F6F3]"
                        : "border-[#E5E4E0] bg-white hover:border-[#666666]"
                    )}
                  >
                    <div className="flex items-start gap-3">
                      <Truck
                        className="mt-0.5 size-5 shrink-0 text-[#111111]"
                        strokeWidth={1.5}
                      />
                      <div>
                        <p className="text-xs font-semibold tracking-[0.14em] text-[#111111] uppercase">
                          EXPRESS DELIVERY
                        </p>
                        <p className="mt-1 text-xs text-[#666666]">
                          Priority dispatch · Estimated delivery in 2 business
                          days
                        </p>
                      </div>
                    </div>
                    <span className="text-xs font-semibold text-[#111111]">
                      {formatINR(149)}
                    </span>
                  </button>
                </div>

                <div className="flex gap-3">
                  <button
                    type="button"
                    onClick={() => setStep(1)}
                    className="h-12 flex-1 cursor-pointer rounded-none border border-[#111111] bg-white text-[11px] font-semibold tracking-[0.18em] text-[#111111] uppercase transition-colors hover:bg-[#F3F2EE]"
                  >
                    BACK
                  </button>
                  <button
                    type="button"
                    onClick={() => setStep(3)}
                    className="h-12 flex-2 cursor-pointer rounded-none bg-[#111111] text-[11px] font-semibold tracking-[0.18em] text-white uppercase transition-colors hover:bg-[#262626]"
                  >
                    CONTINUE TO PAYMENT
                  </button>
                </div>
              </div>
            )}

            {step === 3 && (
              <form onSubmit={handlePlaceOrder} className="space-y-6">
                <div className="flex items-center justify-between">
                  <h2 className="font-heading text-sm font-bold tracking-[0.18em] text-[#111111] uppercase">
                    PAYMENT METHOD
                  </h2>
                  <div className="flex items-center gap-1.5 text-[10px] tracking-[0.16em] text-[#666666] uppercase">
                    <Lock className="size-3.5" strokeWidth={1.5} />
                    <span>SECURE CHECKOUT</span>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  {(
                    [
                      { id: "card", label: "CARD", icon: CreditCard },
                      { id: "upi", label: "UPI", icon: Smartphone },
                      { id: "ewallet", label: "WALLET", icon: Wallet },
                      { id: "cod", label: "COD", icon: Truck },
                    ] as const
                  ).map((opt) => {
                    const Icon = opt.icon;
                    const active = paymentMethod === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          setPaymentMethod(opt.id);
                          setPaymentError(null);
                        }}
                        className={cn(
                          "flex h-20 cursor-pointer flex-col items-center justify-center gap-2 rounded-none border transition-colors",
                          active
                            ? "border-[#111111] bg-[#111111] text-white"
                            : "border-[#E5E4E0] bg-white text-[#111111] hover:border-[#111111]"
                        )}
                      >
                        <Icon className="size-4" strokeWidth={1.5} />
                        <span className="text-[10px] font-semibold tracking-[0.18em] uppercase">
                          {opt.label}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {paymentMethod === "card" && (
                  <div className="space-y-4 border border-[#E5E4E0] bg-[#F7F6F3] p-5">
                    <div>
                      <label
                        htmlFor="card-num"
                        className="mb-1.5 block text-[10px] font-semibold tracking-[0.18em] text-[#111111] uppercase"
                      >
                        CARD NUMBER
                      </label>
                      <input
                        id="card-num"
                        type="text"
                        inputMode="numeric"
                        value={cardNumber}
                        onChange={(e) => setCardNumber(e.target.value)}
                        placeholder="4532 •••• •••• 1094"
                        className="h-10 w-full rounded-none border border-[#E5E4E0] bg-white px-3 text-xs text-[#111111] focus:border-[#111111] focus:outline-none"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label
                          htmlFor="card-exp"
                          className="mb-1.5 block text-[10px] font-semibold tracking-[0.18em] text-[#111111] uppercase"
                        >
                          EXPIRY (MM/YY)
                        </label>
                        <input
                          id="card-exp"
                          type="text"
                          value={cardExpiry}
                          onChange={(e) => setCardExpiry(e.target.value)}
                          placeholder="08/29"
                          className="h-10 w-full rounded-none border border-[#E5E4E0] bg-white px-3 text-xs text-[#111111] focus:border-[#111111] focus:outline-none"
                        />
                      </div>
                      <div>
                        <label
                          htmlFor="card-cvv"
                          className="mb-1.5 block text-[10px] font-semibold tracking-[0.18em] text-[#111111] uppercase"
                        >
                          CVV
                        </label>
                        <input
                          id="card-cvv"
                          type="password"
                          maxLength={4}
                          value={cardCvv}
                          onChange={(e) => setCardCvv(e.target.value)}
                          placeholder="•••"
                          className="h-10 w-full rounded-none border border-[#E5E4E0] bg-white px-3 text-xs text-[#111111] focus:border-[#111111] focus:outline-none"
                        />
                      </div>
                    </div>
                  </div>
                )}

                {paymentMethod === "upi" && (
                  <div className="border border-[#E5E4E0] bg-[#F7F6F3] p-5">
                    <label
                      htmlFor="upi-id"
                      className="mb-1.5 block text-[10px] font-semibold tracking-[0.18em] text-[#111111] uppercase"
                    >
                      UPI ID
                    </label>
                    <input
                      id="upi-id"
                      type="text"
                      value={upiId}
                      onChange={(e) => setUpiId(e.target.value)}
                      placeholder="username@okaxis"
                      className="h-10 w-full rounded-none border border-[#E5E4E0] bg-white px-3 text-xs text-[#111111] focus:border-[#111111] focus:outline-none"
                    />
                  </div>
                )}

                {paymentMethod === "ewallet" && (
                  <div className="border border-[#E5E4E0] bg-[#F7F6F3] p-5 text-xs leading-relaxed text-[#666666]">
                    Instant simulated wallet authorization will confirm your
                    order immediately upon placing it.
                  </div>
                )}

                {paymentMethod === "cod" && (
                  <div className="border border-[#E5E4E0] bg-[#F7F6F3] p-5 text-xs leading-relaxed text-[#666666]">
                    Pay with cash or UPI at your doorstep when your GAZU order
                    arrives. Payment status will remain pending until delivery.
                  </div>
                )}

                {paymentError && (
                  <p className="border border-[#B91C1C]/30 bg-[#F7F6F3] px-3 py-2 text-xs text-[#B91C1C]">
                    {paymentError}
                  </p>
                )}

                <div className="flex gap-3">
                  <button
                    type="button"
                    onClick={() => setStep(2)}
                    className="h-12 flex-1 cursor-pointer rounded-none border border-[#111111] bg-white text-[11px] font-semibold tracking-[0.18em] text-[#111111] uppercase transition-colors hover:bg-[#F3F2EE]"
                  >
                    BACK
                  </button>
                  <button
                    type="submit"
                    disabled={isPlacingOrder}
                    className="h-12 flex-2 cursor-pointer rounded-none bg-[#111111] px-4 text-[11px] font-semibold tracking-[0.18em] text-white uppercase transition-colors hover:bg-[#262626] disabled:opacity-50"
                  >
                    {isPlacingOrder
                      ? "PROCESSING..."
                      : `PLACE ORDER · ${formatINR(totalAmount)}`}
                  </button>
                </div>
              </form>
            )}
          </div>

          {/* Right Column (5 cols): Sticky Order Summary */}
          <div className="lg:sticky lg:top-28 lg:col-span-5 lg:self-start">
            <div className="border border-[#E5E4E0] bg-[#F7F6F3] p-6">
              <h2 className="border-b border-[#E5E4E0] pb-4 font-heading text-sm font-bold tracking-[0.18em] text-[#111111] uppercase">
                ORDER SUMMARY ({cart.total_items})
              </h2>

              <div className="max-h-72 divide-y divide-[#E5E4E0] overflow-y-auto">
                {cart.items.map((item) => (
                  <div key={item.cart_item_id} className="flex gap-3 py-4">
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
                      <p className="truncate text-xs font-medium text-[#111111]">
                        {item.product_name}
                      </p>
                      <p className="mt-0.5 text-[10px] tracking-[0.1em] text-[#666666] uppercase">
                        {item.color_name} · SIZE {item.size} · QTY {item.quantity}
                      </p>
                      <p className="mt-1.5 text-xs font-semibold text-[#111111]">
                        {formatINR(item.line_total)}
                      </p>
                    </div>
                  </div>
                ))}
              </div>

              {/* Promo Code */}
              <div className="border-t border-b border-[#E5E4E0] py-4">
                <p className="mb-2 text-[10px] font-medium tracking-[0.18em] text-[#666666] uppercase">
                  PROMO CODE
                </p>
                {appliedPromo ? (
                  <div className="flex items-center justify-between border border-[#111111] bg-white px-3 py-2">
                    <div className="flex items-center gap-2">
                      <Tag className="size-3.5 text-[#111111]" strokeWidth={1.5} />
                      <span className="text-[11px] font-semibold tracking-[0.14em] text-[#111111] uppercase">
                        {appliedPromo.code}
                      </span>
                      <span className="text-[11px] text-[#15803D]">
                        (-{formatINR(appliedPromo.discount_amount)})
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
                      className="h-10 cursor-pointer rounded-none bg-[#111111] px-4 text-[10px] font-semibold tracking-[0.18em] text-white uppercase transition-colors hover:bg-[#262626] disabled:opacity-50"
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
              <div className="space-y-2.5 pt-4 text-xs">
                <div className="flex justify-between text-[#666666]">
                  <span className="tracking-[0.12em] uppercase">Subtotal</span>
                  <span className="font-medium text-[#111111]">
                    {formatINR(cart.subtotal)}
                  </span>
                </div>

                {appliedPromo && (
                  <div className="flex justify-between text-[#15803D]">
                    <span className="tracking-[0.12em] uppercase">
                      Discount ({appliedPromo.code})
                    </span>
                    <span className="font-medium">
                      -{formatINR(appliedPromo.discount_amount)}
                    </span>
                  </div>
                )}

                <div className="flex justify-between text-[#666666]">
                  <span className="tracking-[0.12em] uppercase">
                    Delivery ({deliveryMethod})
                  </span>
                  <span className="font-medium text-[#111111]">
                    {deliveryFee === 0 ? "FREE" : formatINR(deliveryFee)}
                  </span>
                </div>

                <div className="flex justify-between border-t border-[#E5E4E0] pt-3 text-sm font-semibold text-[#111111]">
                  <span className="tracking-[0.14em] uppercase">Total</span>
                  <span>{formatINR(totalAmount)}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function CheckoutPage() {
  return (
    <Suspense
      fallback={
        <div className="bg-white py-12">
          <div className="mx-auto max-w-[1200px] px-4 sm:px-8">
            <Skeleton className="h-10 w-48 rounded-none bg-[#F3F2EE]" />
            <div className="mt-8 grid grid-cols-1 gap-10 lg:grid-cols-12">
              <Skeleton className="h-96 rounded-none bg-[#F3F2EE] lg:col-span-7" />
              <Skeleton className="h-80 rounded-none bg-[#F3F2EE] lg:col-span-5" />
            </div>
          </div>
        </div>
      }
    >
      <CheckoutContent />
    </Suspense>
  );
}

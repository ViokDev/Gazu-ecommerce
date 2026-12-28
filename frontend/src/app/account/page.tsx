"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  LogOut,
  MapPin,
  Package,
  Pencil,
  Plus,
  RotateCcw,
  Trash2,
  User as UserIcon,
} from "lucide-react";
import { toast } from "sonner";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { useApp } from "@/context/AppContext";
import { ApiError, apiFetch, formatDate, formatINR } from "@/lib/api";
import { cn } from "@/lib/utils";
import type { Address, Order, OrderReturn, User } from "@/types";

type AccountTab = "profile" | "orders" | "addresses" | "returns";

const TABS: { id: AccountTab; label: string; icon: typeof UserIcon }[] = [
  { id: "profile", label: "PROFILE", icon: UserIcon },
  { id: "orders", label: "ORDERS", icon: Package },
  { id: "addresses", label: "ADDRESSES", icon: MapPin },
  { id: "returns", label: "RETURNS", icon: RotateCcw },
];

function ProfileSection({ initialUser }: { initialUser: User }) {
  const [userProfile, setUserProfile] = useState<User>(initialUser);
  const [fullName, setFullName] = useState(initialUser.full_name);
  const [phone, setPhone] = useState(initialUser.phone ?? "");
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSaveProfile = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const trimmedName = fullName.trim();
    if (!trimmedName) {
      setError("Full name cannot be empty");
      return;
    }

    setIsSaving(true);
    setError(null);
    try {
      const updated = await apiFetch<User>("/auth/profile", {
        method: "PUT",
        body: JSON.stringify({
          full_name: trimmedName,
          phone: phone.trim() || null,
        }),
      });
      setUserProfile(updated);
      setFullName(updated.full_name);
      setPhone(updated.phone ?? "");
      toast.success("Profile updated");
    } catch (err) {
      const message =
        err instanceof ApiError ? err.message : "Failed to update profile";
      setError(message);
      toast.error(message);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="border border-[#E5E4E0] bg-white p-6 sm:p-8">
      <h2 className="border-b border-[#E5E4E0] pb-4 font-heading text-base font-bold tracking-[0.16em] text-[#111111] uppercase">
        PROFILE DETAILS
      </h2>

      <form onSubmit={handleSaveProfile} className="mt-6 max-w-lg space-y-4">
        <div>
          <label
            htmlFor="prof-email"
            className="mb-1.5 block text-[10px] font-semibold tracking-[0.18em] text-[#666666] uppercase"
          >
            EMAIL ADDRESS
          </label>
          <input
            id="prof-email"
            type="email"
            disabled
            value={userProfile.email}
            className="h-11 w-full cursor-not-allowed rounded-none border border-[#E5E4E0] bg-[#F7F6F3] px-3 text-xs text-[#666666]"
          />
        </div>

        <div>
          <label
            htmlFor="prof-name"
            className="mb-1.5 block text-[10px] font-semibold tracking-[0.18em] text-[#111111] uppercase"
          >
            FULL NAME
          </label>
          <input
            id="prof-name"
            type="text"
            required
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            className="h-11 w-full rounded-none border border-[#E5E4E0] bg-white px-3 text-xs text-[#111111] focus:border-[#111111] focus:outline-none"
          />
        </div>

        <div>
          <label
            htmlFor="prof-phone"
            className="mb-1.5 block text-[10px] font-semibold tracking-[0.18em] text-[#111111] uppercase"
          >
            PHONE NUMBER
          </label>
          <input
            id="prof-phone"
            type="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="+91 98765 43210"
            className="h-11 w-full rounded-none border border-[#E5E4E0] bg-white px-3 text-xs text-[#111111] focus:border-[#111111] focus:outline-none"
          />
        </div>

        {error && <p className="text-xs text-[#B91C1C]">{error}</p>}

        <button
          type="submit"
          disabled={isSaving}
          className="h-11 cursor-pointer rounded-none bg-[#111111] px-8 text-[11px] font-semibold tracking-[0.18em] text-white uppercase transition-colors hover:bg-[#262626] disabled:opacity-50"
        >
          {isSaving ? "SAVING..." : "SAVE CHANGES"}
        </button>
      </form>
    </div>
  );
}

export default function AccountPage() {
  const router = useRouter();
  const { user, token, isLoadingAuth, logout } = useApp();

  const [activeTab, setActiveTab] = useState<AccountTab>("profile");

  // Orders state
  const [orders, setOrders] = useState<Order[]>([]);
  const [ordersLoadedFor, setOrdersLoadedFor] = useState<number | null>(null);
  const [ordersError, setOrdersError] = useState<string | null>(null);

  // Addresses state
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [addressesLoadedFor, setAddressesLoadedFor] = useState<number | null>(
    null
  );
  const [addressModalOpen, setAddressModalOpen] = useState(false);
  const [editingAddress, setEditingAddress] = useState<Address | null>(null);
  const [addrLabel, setAddrLabel] = useState("");
  const [addrRecipient, setAddrRecipient] = useState("");
  const [addrPhone, setAddrPhone] = useState("");
  const [addrStreet, setAddrStreet] = useState("");
  const [addrCity, setAddrCity] = useState("");
  const [addrState, setAddrState] = useState("");
  const [addrPostal, setAddrPostal] = useState("");
  const [addrIsDefault, setAddrIsDefault] = useState(false);
  const [addrError, setAddrError] = useState<string | null>(null);
  const [isSavingAddress, setIsSavingAddress] = useState(false);

  // Returns state
  const [returns, setReturns] = useState<OrderReturn[]>([]);
  const [returnsLoadedFor, setReturnsLoadedFor] = useState<number | null>(null);
  const [returnsError, setReturnsError] = useState<string | null>(null);

  useEffect(() => {
    if (!isLoadingAuth && !user) {
      router.replace("/login?redirect=/account");
    }
  }, [isLoadingAuth, user, router]);

  useEffect(() => {
    if (!token || !user) return;
    let cancelled = false;

    apiFetch<Order[]>("/orders")
      .then((data) => {
        if (!cancelled) {
          setOrders(data ?? []);
          setOrdersError(null);
          setOrdersLoadedFor(user.id);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setOrdersError("Unable to load your order history.");
          setOrdersLoadedFor(user.id);
        }
      });

    apiFetch<Address[]>("/addresses")
      .then((data) => {
        if (!cancelled) {
          setAddresses(data ?? []);
          setAddressesLoadedFor(user.id);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setAddressesLoadedFor(user.id);
        }
      });

    apiFetch<OrderReturn[]>("/returns")
      .then((data) => {
        if (!cancelled) {
          setReturns(data ?? []);
          setReturnsError(null);
          setReturnsLoadedFor(user.id);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setReturnsError("Unable to load return requests.");
          setReturnsLoadedFor(user.id);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [token, user]);

  const openAddAddress = () => {
    setEditingAddress(null);
    setAddrLabel("Home");
    setAddrRecipient(user?.full_name ?? "");
    setAddrPhone(user?.phone ?? "");
    setAddrStreet("");
    setAddrCity("");
    setAddrState("");
    setAddrPostal("");
    setAddrIsDefault(addresses.length === 0);
    setAddrError(null);
    setAddressModalOpen(true);
  };

  const openEditAddress = (addr: Address) => {
    setEditingAddress(addr);
    setAddrLabel(addr.label);
    setAddrRecipient(addr.recipient_name);
    setAddrPhone(addr.phone);
    setAddrStreet(addr.street_address);
    setAddrCity(addr.city);
    setAddrState(addr.state ?? "");
    setAddrPostal(addr.postal_code);
    setAddrIsDefault(addr.is_default);
    setAddrError(null);
    setAddressModalOpen(true);
  };

  const refreshAddresses = async () => {
    const fresh = await apiFetch<Address[]>("/addresses");
    setAddresses(fresh ?? []);
  };

  const handleSaveAddress = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (
      !addrLabel.trim() ||
      !addrRecipient.trim() ||
      !addrPhone.trim() ||
      !addrStreet.trim() ||
      !addrCity.trim() ||
      !addrPostal.trim()
    ) {
      setAddrError("Please fill all required address fields");
      return;
    }

    setIsSavingAddress(true);
    setAddrError(null);

    const payload = {
      label: addrLabel.trim(),
      recipient_name: addrRecipient.trim(),
      phone: addrPhone.trim(),
      street_address: addrStreet.trim(),
      city: addrCity.trim(),
      state: addrState.trim() || null,
      postal_code: addrPostal.trim(),
      is_default: addrIsDefault,
    };

    try {
      if (editingAddress) {
        await apiFetch<Address>(`/addresses/${editingAddress.id}`, {
          method: "PUT",
          body: JSON.stringify(payload),
        });
        toast.success("Address updated");
      } else {
        await apiFetch<Address>("/addresses", {
          method: "POST",
          body: JSON.stringify(payload),
        });
        toast.success("Address added");
      }
      await refreshAddresses();
      setAddressModalOpen(false);
    } catch (err) {
      const msg =
        err instanceof ApiError ? err.message : "Failed to save address";
      setAddrError(msg);
      toast.error(msg);
    } finally {
      setIsSavingAddress(false);
    }
  };

  const handleSetDefaultAddress = async (addr: Address) => {
    try {
      await apiFetch<Address>(`/addresses/${addr.id}`, {
        method: "PUT",
        body: JSON.stringify({
          label: addr.label,
          recipient_name: addr.recipient_name,
          phone: addr.phone,
          street_address: addr.street_address,
          city: addr.city,
          state: addr.state,
          postal_code: addr.postal_code,
          is_default: true,
        }),
      });
      await refreshAddresses();
      toast.success("Default address updated");
    } catch {
      toast.error("Unable to update default address");
    }
  };

  const handleDeleteAddress = async (id: number) => {
    try {
      await apiFetch(`/addresses/${id}`, { method: "DELETE" });
      await refreshAddresses();
      toast.success("Address deleted");
    } catch {
      toast.error("Unable to delete address");
    }
  };

  const handleLogout = async () => {
    await logout();
    router.replace("/");
  };

  if (isLoadingAuth || !user) {
    return (
      <div className="bg-[#F7F6F3] py-12">
        <div className="mx-auto max-w-[1440px] px-4 sm:px-8 lg:px-12">
          <Skeleton className="h-10 w-56 rounded-none bg-[#EAE9E4]" />
          <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12">
            <Skeleton className="h-64 rounded-none bg-[#EAE9E4] lg:col-span-3" />
            <Skeleton className="h-96 rounded-none bg-[#EAE9E4] lg:col-span-9" />
          </div>
        </div>
      </div>
    );
  }

  const isLoadingOrders = ordersLoadedFor !== user.id;
  const isLoadingAddresses = addressesLoadedFor !== user.id;
  const isLoadingReturns = returnsLoadedFor !== user.id;

  return (
    <div className="bg-[#F7F6F3] py-10 sm:py-12">
      <div className="mx-auto max-w-[1440px] px-4 sm:px-8 lg:px-12">
        {/* Header */}
        <div className="border-b border-[#E5E4E0] pb-6">
          <p className="text-[10px] font-medium tracking-[0.2em] text-[#666666] uppercase">
            MEMBER DASHBOARD
          </p>
          <h1 className="mt-2 font-heading text-2xl font-bold tracking-[0.14em] text-[#111111] uppercase sm:text-3xl">
            WELCOME, {user.full_name.toUpperCase()}
          </h1>
        </div>

        {/* Mobile Horizontal Tabs */}
        <div className="mt-6 flex overflow-x-auto border border-[#E5E4E0] bg-white lg:hidden">
          {TABS.map((t) => {
            const Icon = t.icon;
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTab(t.id)}
                className={cn(
                  "flex flex-1 cursor-pointer items-center justify-center gap-1.5 border-r border-[#E5E4E0] px-3 py-3 text-[10px] font-semibold tracking-[0.16em] whitespace-nowrap uppercase last:border-r-0",
                  active
                    ? "bg-[#111111] text-white"
                    : "bg-white text-[#111111] hover:bg-[#F3F2EE]"
                )}
              >
                <Icon className="size-3.5" strokeWidth={1.5} />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>

        <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12">
          {/* Desktop Sidebar (3 cols) */}
          <aside className="hidden lg:col-span-3 lg:block">
            <div className="border border-[#E5E4E0] bg-white">
              <nav className="flex flex-col divide-y divide-[#E5E4E0]">
                {TABS.map((t) => {
                  const Icon = t.icon;
                  const active = activeTab === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setActiveTab(t.id)}
                      className={cn(
                        "flex cursor-pointer items-center gap-3 px-5 py-4 text-left text-[11px] font-semibold tracking-[0.18em] uppercase transition-colors",
                        active
                          ? "bg-[#111111] text-white"
                          : "bg-white text-[#111111] hover:bg-[#F3F2EE]"
                      )}
                    >
                      <Icon className="size-4" strokeWidth={1.5} />
                      <span>{t.label}</span>
                    </button>
                  );
                })}
                <button
                  type="button"
                  onClick={() => void handleLogout()}
                  className="flex cursor-pointer items-center gap-3 bg-white px-5 py-4 text-left text-[11px] font-semibold tracking-[0.18em] text-[#B91C1C] uppercase transition-colors hover:bg-[#F7F6F3]"
                >
                  <LogOut className="size-4" strokeWidth={1.5} />
                  <span>SIGN OUT</span>
                </button>
              </nav>
            </div>
          </aside>

          {/* Content Area (9 cols) */}
          <div className="lg:col-span-9">
            {activeTab === "profile" && (
              <div className="space-y-4">
                <ProfileSection key={user.id} initialUser={user} />
                <button
                  type="button"
                  onClick={() => void handleLogout()}
                  className="flex h-10 w-full cursor-pointer items-center justify-center gap-2 border border-[#E5E4E0] bg-white text-[11px] font-semibold tracking-[0.18em] text-[#B91C1C] uppercase lg:hidden"
                >
                  <LogOut className="size-4" strokeWidth={1.5} />
                  <span>SIGN OUT</span>
                </button>
              </div>
            )}

            {activeTab === "orders" && (
              <div className="border border-[#E5E4E0] bg-white p-6 sm:p-8">
                <h2 className="border-b border-[#E5E4E0] pb-4 font-heading text-base font-bold tracking-[0.16em] text-[#111111] uppercase">
                  ORDER HISTORY ({orders.length})
                </h2>

                {isLoadingOrders ? (
                  <div className="mt-6 space-y-4">
                    <Skeleton className="h-32 w-full rounded-none bg-[#F3F2EE]" />
                    <Skeleton className="h-32 w-full rounded-none bg-[#F3F2EE]" />
                  </div>
                ) : ordersError ? (
                  <p className="mt-6 text-xs text-[#B91C1C]">{ordersError}</p>
                ) : orders.length === 0 ? (
                  <div className="mt-6 border border-[#E5E4E0] bg-[#F7F6F3] p-10 text-center">
                    <p className="text-xs text-[#666666]">
                      You have not placed any orders yet.
                    </p>
                    <Link
                      href="/shop"
                      className="mt-4 inline-flex h-10 items-center justify-center bg-[#111111] px-6 text-[10px] font-semibold tracking-[0.18em] text-white uppercase"
                    >
                      EXPLORE SHOP
                    </Link>
                  </div>
                ) : (
                  <div className="mt-6 space-y-5">
                    {orders.map((order) => (
                      <div
                        key={order.id}
                        className="border border-[#E5E4E0] bg-[#F7F6F3] p-5"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E5E4E0] pb-4">
                          <div className="space-y-1">
                            <p className="text-xs font-semibold tracking-[0.1em] text-[#111111] uppercase">
                              {order.order_number}
                            </p>
                            <p className="text-[11px] text-[#666666]">
                              Placed on {formatDate(order.created_at)} ·{" "}
                              {order.items.length}{" "}
                              {order.items.length === 1 ? "item" : "items"}
                            </p>
                          </div>

                          <div className="flex items-center gap-3">
                            <span
                              className={cn(
                                "border px-2.5 py-1 text-[10px] font-semibold tracking-[0.16em] uppercase",
                                order.order_status === "delivered"
                                  ? "border-[#15803D] bg-white text-[#15803D]"
                                  : order.order_status === "cancelled"
                                    ? "border-[#B91C1C] bg-white text-[#B91C1C]"
                                    : "border-[#111111] bg-white text-[#111111]"
                              )}
                            >
                              {order.order_status.replaceAll("_", " ")}
                            </span>
                            <span className="text-sm font-semibold text-[#111111]">
                              {formatINR(order.total_amount)}
                            </span>
                          </div>
                        </div>

                        <div className="divide-y divide-[#E5E4E0] py-2">
                          {order.items.map((item) => (
                            <div
                              key={item.id}
                              className="flex items-center justify-between gap-3 py-2.5 text-xs"
                            >
                              <div className="min-w-0">
                                <p className="truncate font-medium text-[#111111]">
                                  {item.product_name}
                                </p>
                                <p className="text-[10px] tracking-[0.1em] text-[#666666] uppercase">
                                  {item.color_name} · SIZE {item.size} · QTY{" "}
                                  {item.quantity}
                                </p>
                              </div>
                              <span className="font-medium text-[#111111]">
                                {formatINR(item.line_total)}
                              </span>
                            </div>
                          ))}
                        </div>

                        <div className="mt-3 flex flex-wrap gap-2.5 border-t border-[#E5E4E0] pt-4">
                          <Link
                            href={`/track-order?order=${encodeURIComponent(order.order_number)}&email=${encodeURIComponent(order.customer_email)}`}
                            className="inline-flex h-9 items-center justify-center border border-[#111111] bg-white px-4 text-[10px] font-semibold tracking-[0.16em] text-[#111111] uppercase transition-colors hover:bg-[#111111] hover:text-white"
                          >
                            TRACK ORDER
                          </Link>

                          {order.order_status === "delivered" && (
                            <Link
                              href={`/returns?order=${encodeURIComponent(order.order_number)}&email=${encodeURIComponent(order.customer_email)}`}
                              className="inline-flex h-9 items-center justify-center bg-[#111111] px-4 text-[10px] font-semibold tracking-[0.16em] text-white uppercase transition-colors hover:bg-[#262626]"
                            >
                              REQUEST RETURN
                            </Link>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {activeTab === "addresses" && (
              <div className="border border-[#E5E4E0] bg-white p-6 sm:p-8">
                <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E5E4E0] pb-4">
                  <h2 className="font-heading text-base font-bold tracking-[0.16em] text-[#111111] uppercase">
                    SAVED ADDRESSES ({addresses.length})
                  </h2>
                  <button
                    type="button"
                    onClick={openAddAddress}
                    className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-none bg-[#111111] px-4 text-[10px] font-semibold tracking-[0.16em] text-white uppercase transition-colors hover:bg-[#262626]"
                  >
                    <Plus className="size-3.5" strokeWidth={1.5} />
                    <span>ADD NEW ADDRESS</span>
                  </button>
                </div>

                {isLoadingAddresses ? (
                  <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <Skeleton className="h-40 rounded-none bg-[#F3F2EE]" />
                    <Skeleton className="h-40 rounded-none bg-[#F3F2EE]" />
                  </div>
                ) : addresses.length === 0 ? (
                  <div className="mt-6 border border-[#E5E4E0] bg-[#F7F6F3] p-10 text-center">
                    <p className="text-xs text-[#666666]">
                      No saved shipping addresses yet.
                    </p>
                  </div>
                ) : (
                  <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
                    {addresses.map((addr) => (
                      <div
                        key={addr.id}
                        className="flex flex-col justify-between border border-[#E5E4E0] bg-[#F7F6F3] p-5"
                      >
                        <div>
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[11px] font-bold tracking-[0.16em] text-[#111111] uppercase">
                              {addr.label}
                            </span>
                            {addr.is_default && (
                              <span className="border border-[#111111] bg-[#111111] px-2 py-0.5 text-[9px] font-semibold tracking-[0.16em] text-white uppercase">
                                DEFAULT
                              </span>
                            )}
                          </div>
                          <p className="mt-2 text-xs font-semibold text-[#111111]">
                            {addr.recipient_name}
                          </p>
                          <p className="mt-1 text-xs text-[#666666]">
                            {addr.street_address}
                          </p>
                          <p className="text-xs text-[#666666]">
                            {addr.city}
                            {addr.state ? `, ${addr.state}` : ""} —{" "}
                            {addr.postal_code}
                          </p>
                          <p className="mt-1 text-xs text-[#666666]">
                            {addr.phone}
                          </p>
                        </div>

                        <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-[#E5E4E0] pt-3">
                          <button
                            type="button"
                            onClick={() => openEditAddress(addr)}
                            className="inline-flex h-8 cursor-pointer items-center gap-1 border border-[#E5E4E0] bg-white px-3 text-[10px] font-semibold tracking-[0.14em] text-[#111111] uppercase hover:border-[#111111]"
                          >
                            <Pencil className="size-3" strokeWidth={1.5} />
                            <span>EDIT</span>
                          </button>

                          {!addr.is_default && (
                            <button
                              type="button"
                              onClick={() => void handleSetDefaultAddress(addr)}
                              className="inline-flex h-8 cursor-pointer items-center border border-[#E5E4E0] bg-white px-3 text-[10px] font-semibold tracking-[0.14em] text-[#111111] uppercase hover:border-[#111111]"
                            >
                              SET DEFAULT
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => void handleDeleteAddress(addr.id)}
                            className="ml-auto inline-flex h-8 cursor-pointer items-center gap-1 border border-[#E5E4E0] bg-white px-3 text-[10px] font-semibold tracking-[0.14em] text-[#B91C1C] uppercase hover:border-[#B91C1C]"
                          >
                            <Trash2 className="size-3" strokeWidth={1.5} />
                            <span>DELETE</span>
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {activeTab === "returns" && (
              <div className="border border-[#E5E4E0] bg-white p-6 sm:p-8">
                <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E5E4E0] pb-4">
                  <h2 className="font-heading text-base font-bold tracking-[0.16em] text-[#111111] uppercase">
                    RETURN &amp; EXCHANGE REQUESTS ({returns.length})
                  </h2>
                  <Link
                    href="/returns"
                    className="inline-flex h-9 items-center justify-center border border-[#111111] bg-white px-4 text-[10px] font-semibold tracking-[0.16em] text-[#111111] uppercase hover:bg-[#111111] hover:text-white"
                  >
                    NEW RETURN REQUEST
                  </Link>
                </div>

                {isLoadingReturns ? (
                  <div className="mt-6 space-y-4">
                    <Skeleton className="h-28 w-full rounded-none bg-[#F3F2EE]" />
                  </div>
                ) : returnsError ? (
                  <p className="mt-6 text-xs text-[#B91C1C]">{returnsError}</p>
                ) : returns.length === 0 ? (
                  <div className="mt-6 border border-[#E5E4E0] bg-[#F7F6F3] p-10 text-center">
                    <p className="text-xs text-[#666666]">
                      No return or exchange requests submitted yet.
                    </p>
                  </div>
                ) : (
                  <div className="mt-6 space-y-4">
                    {returns.map((ret) => (
                      <div
                        key={ret.id}
                        className="flex flex-col justify-between gap-4 border border-[#E5E4E0] bg-[#F7F6F3] p-5 sm:flex-row sm:items-center"
                      >
                        <div className="flex items-center gap-4">
                          <div className="h-20 w-16 shrink-0 overflow-hidden border border-[#E5E4E0] bg-[#EAE9E4]">
                            {ret.image_url ? (
                              <img
                                src={ret.image_url}
                                alt={ret.product_name || "Returned item"}
                                className="h-full w-full object-cover"
                              />
                            ) : (
                              <div className="flex h-full w-full items-center justify-center text-[9px] text-[#666666]">
                                GAZU
                              </div>
                            )}
                          </div>
                          <div className="space-y-1 text-xs">
                            <p className="text-[10px] font-semibold tracking-[0.14em] text-[#666666] uppercase">
                              {ret.order_number} · {formatDate(ret.created_at)}
                            </p>
                            <p className="font-semibold text-[#111111]">
                              {ret.product_name}
                            </p>
                            <p className="text-[11px] text-[#666666] uppercase">
                              {ret.color_name} · SIZE {ret.size} ·{" "}
                              {ret.resolution_type}
                              {ret.exchange_size
                                ? ` → ${ret.exchange_size}`
                                : ""}
                            </p>
                            <p className="text-[11px] text-[#666666]">
                              Reason: {ret.reason}
                            </p>
                          </div>
                        </div>

                        <span className="self-start border border-[#111111] bg-white px-3 py-1 text-[10px] font-semibold tracking-[0.16em] text-[#111111] uppercase sm:self-center">
                          {ret.status.replaceAll("_", " ")}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Add / Edit Address Modal */}
      <Dialog open={addressModalOpen} onOpenChange={setAddressModalOpen}>
        <DialogContent className="rounded-none border border-[#E5E4E0] bg-white p-6 shadow-none ring-0 sm:max-w-lg sm:p-8">
          <DialogHeader className="text-left">
            <DialogTitle className="font-heading text-base font-bold tracking-[0.16em] text-[#111111] uppercase">
              {editingAddress ? "EDIT ADDRESS" : "ADD NEW ADDRESS"}
            </DialogTitle>
          </DialogHeader>

          <form onSubmit={handleSaveAddress} className="mt-2 space-y-3.5">
            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-[10px] font-semibold tracking-[0.16em] text-[#111111] uppercase">
                  LABEL (E.G. HOME, OFFICE)
                </label>
                <input
                  type="text"
                  required
                  value={addrLabel}
                  onChange={(e) => setAddrLabel(e.target.value)}
                  className="h-10 w-full rounded-none border border-[#E5E4E0] bg-white px-3 text-xs text-[#111111] focus:border-[#111111] focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-[10px] font-semibold tracking-[0.16em] text-[#111111] uppercase">
                  RECIPIENT NAME
                </label>
                <input
                  type="text"
                  required
                  value={addrRecipient}
                  onChange={(e) => setAddrRecipient(e.target.value)}
                  className="h-10 w-full rounded-none border border-[#E5E4E0] bg-white px-3 text-xs text-[#111111] focus:border-[#111111] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-[10px] font-semibold tracking-[0.16em] text-[#111111] uppercase">
                PHONE NUMBER
              </label>
              <input
                type="tel"
                required
                value={addrPhone}
                onChange={(e) => setAddrPhone(e.target.value)}
                className="h-10 w-full rounded-none border border-[#E5E4E0] bg-white px-3 text-xs text-[#111111] focus:border-[#111111] focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-[10px] font-semibold tracking-[0.16em] text-[#111111] uppercase">
                STREET ADDRESS
              </label>
              <input
                type="text"
                required
                value={addrStreet}
                onChange={(e) => setAddrStreet(e.target.value)}
                className="h-10 w-full rounded-none border border-[#E5E4E0] bg-white px-3 text-xs text-[#111111] focus:border-[#111111] focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-[10px] font-semibold tracking-[0.16em] text-[#111111] uppercase">
                  CITY
                </label>
                <input
                  type="text"
                  required
                  value={addrCity}
                  onChange={(e) => setAddrCity(e.target.value)}
                  className="h-10 w-full rounded-none border border-[#E5E4E0] bg-white px-3 text-xs text-[#111111] focus:border-[#111111] focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-[10px] font-semibold tracking-[0.16em] text-[#111111] uppercase">
                  STATE (OPT.)
                </label>
                <input
                  type="text"
                  value={addrState}
                  onChange={(e) => setAddrState(e.target.value)}
                  className="h-10 w-full rounded-none border border-[#E5E4E0] bg-white px-3 text-xs text-[#111111] focus:border-[#111111] focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-[10px] font-semibold tracking-[0.16em] text-[#111111] uppercase">
                  POSTAL CODE
                </label>
                <input
                  type="text"
                  required
                  value={addrPostal}
                  onChange={(e) => setAddrPostal(e.target.value)}
                  className="h-10 w-full rounded-none border border-[#E5E4E0] bg-white px-3 text-xs text-[#111111] focus:border-[#111111] focus:outline-none"
                />
              </div>
            </div>

            <label className="flex cursor-pointer items-center gap-2.5 pt-1 text-xs text-[#111111]">
              <Checkbox
                checked={addrIsDefault}
                onCheckedChange={(checked) =>
                  setAddrIsDefault(Boolean(checked))
                }
                className="rounded-none border-[#111111]"
              />
              <span>Set as default shipping address</span>
            </label>

            {addrError && <p className="text-xs text-[#B91C1C]">{addrError}</p>}

            <div className="flex gap-3 pt-2">
              <button
                type="button"
                onClick={() => setAddressModalOpen(false)}
                className="h-10 flex-1 cursor-pointer rounded-none border border-[#111111] bg-white text-[10px] font-semibold tracking-[0.18em] text-[#111111] uppercase"
              >
                CANCEL
              </button>
              <button
                type="submit"
                disabled={isSavingAddress}
                className="h-10 flex-1 cursor-pointer rounded-none bg-[#111111] text-[10px] font-semibold tracking-[0.18em] text-white uppercase disabled:opacity-50"
              >
                {isSavingAddress ? "SAVING..." : "SAVE ADDRESS"}
              </button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

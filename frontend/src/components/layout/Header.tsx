"use client";

import { useState } from "react";
import Link from "next/link";
import { Heart, Menu, Search, ShoppingBag, User } from "lucide-react";
import { useApp } from "@/context/AppContext";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";

const NAV_CATEGORIES = [
  { label: "MEN", href: "/shop?category=men" },
  { label: "WOMEN", href: "/shop?category=women" },
  { label: "KIDS", href: "/shop?category=kids" },
  { label: "BEAUTY", href: "/shop?category=beauty" },
];

export function Header() {
  const { user, cart, wishlistIds, setIsCartOpen, setIsSearchOpen } = useApp();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 border-b border-[#E5E4E0] bg-[#EAE9E4]/95 backdrop-blur-sm">
      <div className="mx-auto grid h-16 max-w-[1440px] grid-cols-3 items-center px-4 sm:px-8 lg:px-12">
        {/* Left: Desktop Categories & Mobile Menu Trigger */}
        <div className="flex items-center">
          <Sheet open={mobileMenuOpen} onOpenChange={setMobileMenuOpen}>
            <SheetTrigger asChild>
              <button
                type="button"
                aria-label="Open menu"
                className="inline-flex cursor-pointer items-center gap-2 py-2 text-[#111111] transition-opacity hover:opacity-70 lg:hidden"
              >
                <Menu className="size-5" strokeWidth={1.5} />
                <span className="hidden text-[11px] font-medium tracking-[0.18em] uppercase sm:inline">
                  MENU
                </span>
              </button>
            </SheetTrigger>
            <SheetContent
              side="left"
              className="w-80 rounded-none border-r border-[#E5E4E0] bg-white p-0 shadow-none"
            >
              <SheetHeader className="border-b border-[#E5E4E0] px-6 py-5 text-left">
                <SheetTitle className="font-heading text-xl font-bold tracking-[0.22em] text-[#111111] uppercase">
                  GAZU
                </SheetTitle>
              </SheetHeader>

              <div className="flex flex-1 flex-col justify-between p-6">
                <nav className="flex flex-col space-y-4">
                  <p className="text-[10px] font-medium tracking-[0.18em] text-[#666666] uppercase">
                    CATEGORIES
                  </p>
                  {NAV_CATEGORIES.map((item) => (
                    <Link
                      key={item.label}
                      href={item.href}
                      onClick={() => setMobileMenuOpen(false)}
                      className="border-b border-[#E5E4E0] pb-3 text-xs font-medium tracking-[0.18em] text-[#111111] uppercase transition-opacity hover:opacity-60"
                    >
                      {item.label}
                    </Link>
                  ))}
                  <Link
                    href="/shop"
                    onClick={() => setMobileMenuOpen(false)}
                    className="border-b border-[#E5E4E0] pb-3 text-xs font-medium tracking-[0.18em] text-[#111111] uppercase transition-opacity hover:opacity-60"
                  >
                    SHOP ALL
                  </Link>
                </nav>

                <div className="space-y-3 border-t border-[#E5E4E0] pt-6 text-[11px] tracking-[0.18em] text-[#111111] uppercase">
                  <Link
                    href={user ? "/account" : "/login"}
                    onClick={() => setMobileMenuOpen(false)}
                    className="block py-1 transition-opacity hover:opacity-60"
                  >
                    {user ? "MY ACCOUNT" : "LOGIN / REGISTER"}
                  </Link>
                  <Link
                    href="/wishlist"
                    onClick={() => setMobileMenuOpen(false)}
                    className="block py-1 transition-opacity hover:opacity-60"
                  >
                    WISHLIST ({wishlistIds.length})
                  </Link>
                  <Link
                    href="/track-order"
                    onClick={() => setMobileMenuOpen(false)}
                    className="block py-1 transition-opacity hover:opacity-60"
                  >
                    TRACK ORDER
                  </Link>
                  <Link
                    href="/help"
                    onClick={() => setMobileMenuOpen(false)}
                    className="block py-1 transition-opacity hover:opacity-60"
                  >
                    HELP &amp; RETURNS
                  </Link>
                </div>
              </div>
            </SheetContent>
          </Sheet>

          <nav
            aria-label="Primary categories"
            className="hidden items-center gap-6 lg:flex"
          >
            {NAV_CATEGORIES.map((item) => (
              <Link
                key={item.label}
                href={item.href}
                className="text-[11px] font-medium tracking-[0.18em] text-[#111111] uppercase transition-opacity hover:opacity-60"
              >
                {item.label}
              </Link>
            ))}
          </nav>
        </div>

        {/* Center: Brand Wordmark */}
        <div className="flex justify-center">
          <Link
            href="/"
            className="font-heading text-2xl font-bold tracking-[0.22em] text-[#111111] uppercase"
          >
            GAZU
          </Link>
        </div>

        {/* Right: Actions */}
        <div className="flex items-center justify-end gap-4 sm:gap-5">
          <button
            type="button"
            onClick={() => setIsSearchOpen(true)}
            aria-label="Open search"
            className="inline-flex cursor-pointer items-center gap-1.5 text-[11px] font-medium tracking-[0.18em] text-[#111111] uppercase transition-opacity hover:opacity-60"
          >
            <Search className="size-4" strokeWidth={1.5} />
            <span className="hidden xl:inline">SEARCH</span>
          </button>

          <Link
            href={user ? "/account" : "/login"}
            aria-label={user ? "Account" : "Login"}
            className="hidden items-center gap-1.5 text-[11px] font-medium tracking-[0.18em] text-[#111111] uppercase transition-opacity hover:opacity-60 sm:inline-flex"
          >
            <User className="size-4" strokeWidth={1.5} />
            <span className="hidden xl:inline">
              {user ? "ACCOUNT" : "LOGIN"}
            </span>
          </Link>

          <Link
            href="/wishlist"
            aria-label="Wishlist"
            className="relative inline-flex items-center gap-1.5 text-[11px] font-medium tracking-[0.18em] text-[#111111] uppercase transition-opacity hover:opacity-60"
          >
            <Heart className="size-4" strokeWidth={1.5} />
            <span className="hidden xl:inline">WISHLIST</span>
            {wishlistIds.length > 0 && (
              <span className="inline-flex h-4 min-w-4 items-center justify-center bg-[#111111] px-1 text-[9px] font-semibold tracking-normal text-white">
                {wishlistIds.length}
              </span>
            )}
          </Link>

          <button
            type="button"
            onClick={() => setIsCartOpen(true)}
            aria-label="Open shopping bag"
            className="inline-flex cursor-pointer items-center gap-1.5 text-[11px] font-medium tracking-[0.18em] text-[#111111] uppercase transition-opacity hover:opacity-60"
          >
            <ShoppingBag className="size-4" strokeWidth={1.5} />
            <span className="hidden sm:inline">CART ({cart.total_items})</span>
            <span className="text-[10px] sm:hidden">({cart.total_items})</span>
          </button>
        </div>
      </div>
    </header>
  );
}

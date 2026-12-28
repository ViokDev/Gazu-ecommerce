"use client";

import { useState } from "react";
import Link from "next/link";
import { toast } from "sonner";

export function Footer() {
  const [email, setEmail] = useState("");

  const handleNewsletterSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const trimmed = email.trim();
    if (!trimmed) {
      toast.error("Please enter your email address");
      return;
    }
    toast.success("Subscribed to GAZU editorial updates");
    setEmail("");
  };

  return (
    <footer className="border-t border-[#E5E4E0] bg-[#111111] text-white">
      <div className="mx-auto max-w-[1440px] px-4 py-14 sm:px-8 lg:px-12">
        <div className="grid grid-cols-1 gap-10 md:grid-cols-2 lg:grid-cols-12">
          {/* Column 1: Brand + Newsletter */}
          <div className="space-y-4 lg:col-span-5">
            <Link
              href="/"
              className="inline-block font-heading text-2xl font-bold tracking-[0.22em] text-white uppercase"
            >
              GAZU
            </Link>
            <p className="max-w-sm text-xs leading-relaxed text-[#A3A3A3]">
              Fashion That Moves With You. Minimalist monochrome essentials
              crafted for modern everyday silhouettes.
            </p>

            <form
              onSubmit={handleNewsletterSubmit}
              className="mt-4 flex max-w-sm rounded-none border border-white/25 bg-[#111111] transition-colors focus-within:border-white"
            >
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="ENTER YOUR EMAIL"
                aria-label="Newsletter email"
                className="h-10 flex-1 rounded-none bg-transparent px-3 text-[11px] tracking-[0.14em] text-white placeholder:text-white/40 focus:outline-none"
              />
              <button
                type="submit"
                className="h-10 cursor-pointer rounded-none bg-white px-5 text-[11px] font-semibold tracking-[0.18em] text-[#111111] uppercase transition-colors hover:bg-[#EAE9E4]"
              >
                JOIN
              </button>
            </form>
          </div>

          {/* Column 2: Shop */}
          <div className="space-y-3 lg:col-span-2">
            <h3 className="text-[11px] font-semibold tracking-[0.18em] text-white uppercase">
              SHOP
            </h3>
            <ul className="space-y-2.5 text-xs text-[#A3A3A3]">
              <li>
                <Link
                  href="/shop?category=men"
                  className="transition-colors hover:text-white"
                >
                  Men
                </Link>
              </li>
              <li>
                <Link
                  href="/shop?category=women"
                  className="transition-colors hover:text-white"
                >
                  Women
                </Link>
              </li>
              <li>
                <Link
                  href="/shop?category=kids"
                  className="transition-colors hover:text-white"
                >
                  Kids
                </Link>
              </li>
              <li>
                <Link
                  href="/shop?category=beauty"
                  className="transition-colors hover:text-white"
                >
                  Beauty
                </Link>
              </li>
              <li>
                <Link
                  href="/shop?is_new_in=true"
                  className="transition-colors hover:text-white"
                >
                  New In
                </Link>
              </li>
            </ul>
          </div>

          {/* Column 3: Customer Care */}
          <div className="space-y-3 lg:col-span-3">
            <h3 className="text-[11px] font-semibold tracking-[0.18em] text-white uppercase">
              CUSTOMER CARE
            </h3>
            <ul className="space-y-2.5 text-xs text-[#A3A3A3]">
              <li>
                <Link
                  href="/track-order"
                  className="transition-colors hover:text-white"
                >
                  Track Order
                </Link>
              </li>
              <li>
                <Link
                  href="/returns"
                  className="transition-colors hover:text-white"
                >
                  15-Day Easy Returns
                </Link>
              </li>
              <li>
                <Link
                  href="/help"
                  className="transition-colors hover:text-white"
                >
                  Help &amp; FAQ
                </Link>
              </li>
              <li>
                <Link
                  href="/help#shipping"
                  className="transition-colors hover:text-white"
                >
                  Shipping Info
                </Link>
              </li>
            </ul>
          </div>

          {/* Column 4: About */}
          <div className="space-y-3 lg:col-span-2">
            <h3 className="text-[11px] font-semibold tracking-[0.18em] text-white uppercase">
              ABOUT
            </h3>
            <ul className="space-y-2.5 text-xs text-[#A3A3A3]">
              <li>
                <Link
                  href="/shop"
                  className="transition-colors hover:text-white"
                >
                  Our Editorial
                </Link>
              </li>
              <li>
                <Link
                  href="/shop?is_best_seller=true"
                  className="transition-colors hover:text-white"
                >
                  Best of GAZU
                </Link>
              </li>
              <li>
                <Link
                  href="/help"
                  className="transition-colors hover:text-white"
                >
                  Contact Support
                </Link>
              </li>
              <li>
                <Link
                  href="/account"
                  className="transition-colors hover:text-white"
                >
                  Member Account
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-12 flex flex-col items-start justify-between gap-4 border-t border-white/15 pt-6 text-[10px] tracking-[0.18em] text-[#888888] uppercase sm:flex-row sm:items-center">
          <p>© 2026 GAZU. ALL RIGHTS RESERVED.</p>
          <p>CURRENCY: INR (₹)</p>
        </div>
      </div>
    </footer>
  );
}

"use client";

import { useState } from "react";
import Link from "next/link";
import { QrCode, Smartphone } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

export function TopBar() {
  const [appModalOpen, setAppModalOpen] = useState(false);

  return (
    <>
      <div className="h-9 bg-[#111111] text-white">
        <div className="mx-auto flex h-full max-w-[1440px] items-center justify-between px-4 text-[10px] tracking-[0.18em] uppercase sm:px-8 lg:px-12">
          <p className="truncate font-medium">
            FREE DELIVERY ON ORDERS ABOVE ₹999
          </p>

          <nav
            aria-label="Utility links"
            className="hidden items-center gap-3 sm:flex"
          >
            <button
              type="button"
              onClick={() => setAppModalOpen(true)}
              className="cursor-pointer transition-opacity hover:opacity-75"
            >
              DOWNLOAD APP
            </button>
            <span className="text-white/30" aria-hidden="true">
              |
            </span>
            <Link
              href="/track-order"
              className="transition-opacity hover:opacity-75"
            >
              TRACK ORDER
            </Link>
            <span className="text-white/30" aria-hidden="true">
              |
            </span>
            <Link href="/help" className="transition-opacity hover:opacity-75">
              HELP
            </Link>
          </nav>

          <div className="flex items-center gap-2.5 sm:hidden">
            <Link
              href="/track-order"
              className="transition-opacity hover:opacity-75"
            >
              TRACK
            </Link>
            <span className="text-white/30" aria-hidden="true">
              |
            </span>
            <Link href="/help" className="transition-opacity hover:opacity-75">
              HELP
            </Link>
          </div>
        </div>
      </div>

      <Dialog open={appModalOpen} onOpenChange={setAppModalOpen}>
        <DialogContent className="rounded-none border border-[#E5E4E0] bg-white p-8 shadow-none ring-0 sm:max-w-md">
          <DialogHeader className="space-y-2 text-left">
            <div className="flex items-center gap-2 text-[10px] tracking-[0.18em] text-[#666666] uppercase">
              <Smartphone className="size-3.5" strokeWidth={1.5} />
              <span>GAZU MOBILE</span>
            </div>
            <DialogTitle className="font-heading text-xl font-bold tracking-[0.14em] text-[#111111] uppercase">
              DOWNLOAD THE GAZU APP
            </DialogTitle>
            <DialogDescription className="text-xs leading-relaxed text-[#666666]">
              Early access to capsule drops, instant order tracking, and
              seamless 15-day returns on iOS &amp; Android.
            </DialogDescription>
          </DialogHeader>

          <div className="mt-2 flex flex-col items-center border border-[#E5E4E0] bg-[#F7F6F3] p-6 text-center">
            <div className="flex size-32 items-center justify-center border border-[#E5E4E0] bg-white">
              <QrCode className="size-20 text-[#111111]" strokeWidth={1.25} />
            </div>
            <p className="mt-4 text-[11px] font-medium tracking-[0.16em] text-[#111111] uppercase">
              SCAN TO DOWNLOAD
            </p>
            <p className="mt-1 text-[11px] text-[#666666]">
              Available soon on App Store &amp; Google Play
            </p>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}

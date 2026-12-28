"use client";

import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

interface SizeGuideModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const SIZE_CHART_CM = [
  { size: "XS", chest: 102, shoulder: 46, length: 68 },
  { size: "S", chest: 108, shoulder: 48, length: 70 },
  { size: "M", chest: 114, shoulder: 50, length: 72 },
  { size: "L", chest: 120, shoulder: 52, length: 74 },
  { size: "XL", chest: 126, shoulder: 54, length: 76 },
];

function formatMeasurement(cmValue: number, unit: "CM" | "IN"): string {
  if (unit === "CM") {
    return `${cmValue}`;
  }
  return (cmValue / 2.54).toFixed(1);
}

export function SizeGuideModal({ open, onOpenChange }: SizeGuideModalProps) {
  const [unit, setUnit] = useState<"CM" | "IN">("CM");

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="rounded-none border border-[#E5E4E0] bg-white p-6 shadow-none ring-0 sm:max-w-lg sm:p-8">
        <DialogHeader className="space-y-2 text-left">
          <DialogTitle className="font-heading text-lg font-bold tracking-[0.16em] text-[#111111] uppercase">
            SIZE GUIDE
          </DialogTitle>
          <DialogDescription className="text-xs leading-relaxed text-[#666666]">
            Garment measurements are taken flat. Compare against a similar
            piece you own.
          </DialogDescription>
        </DialogHeader>

        {/* CM / IN Toggle */}
        <div className="mt-2 flex items-center justify-between">
          <span className="text-[10px] font-medium tracking-[0.18em] text-[#666666] uppercase">
            UNIT OF MEASUREMENT
          </span>
          <div className="inline-flex border border-[#E5E4E0]">
            {(["CM", "IN"] as const).map((option) => (
              <button
                key={option}
                type="button"
                onClick={() => setUnit(option)}
                className={cn(
                  "h-8 cursor-pointer rounded-none px-4 text-[10px] font-semibold tracking-[0.16em] uppercase transition-colors",
                  unit === option
                    ? "bg-[#111111] text-white"
                    : "bg-white text-[#111111] hover:bg-[#F3F2EE]"
                )}
              >
                {option}
              </button>
            ))}
          </div>
        </div>

        {/* Size Table */}
        <div className="mt-2 overflow-x-auto border border-[#E5E4E0]">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-[#E5E4E0] bg-[#F3F2EE] text-[10px] font-semibold tracking-[0.16em] text-[#111111] uppercase">
                <th className="px-4 py-3">SIZE</th>
                <th className="px-4 py-3">CHEST ({unit})</th>
                <th className="px-4 py-3">SHOULDER ({unit})</th>
                <th className="px-4 py-3">LENGTH ({unit})</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E4E0]">
              {SIZE_CHART_CM.map((row) => (
                <tr key={row.size} className="bg-white text-[#111111]">
                  <td className="px-4 py-3 font-semibold">{row.size}</td>
                  <td className="px-4 py-3">
                    {formatMeasurement(row.chest, unit)}
                  </td>
                  <td className="px-4 py-3">
                    {formatMeasurement(row.shoulder, unit)}
                  </td>
                  <td className="px-4 py-3">
                    {formatMeasurement(row.length, unit)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <p className="mt-2 border-l-2 border-[#111111] bg-[#F7F6F3] px-3.5 py-2.5 text-xs leading-relaxed text-[#666666]">
          Relaxed editorial fit. Take your usual size, or size down for a
          closer fit.
        </p>
      </DialogContent>
    </Dialog>
  );
}

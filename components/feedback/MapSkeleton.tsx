/**
 * @file MapSkeleton Component - Loading placeholder for public and authenticated interactive seller maps using SINTAS mint-sage tokens.
 */

import { MapPin } from "lucide-react";
import { cn } from "@/lib/utils";
import type { WithClassName } from "@/types/common";

export function MapSkeleton({ className }: WithClassName) {
  return (
    <div
      role="status"
      aria-busy="true"
      aria-label="Memuat peta lokasi penjual sayur"
      className={cn(
        "relative w-full h-[70svh] rounded-2xl border border-[#C4DEC9] bg-[#EBF4EC] overflow-hidden flex items-center justify-center animate-pulse",
        className,
      )}
    >
      <div className="flex flex-col items-center gap-2 text-[#355242]">
        <span className="size-11 rounded-full bg-[#FEFEFE] border border-[#C4DEC9] inline-flex items-center justify-center">
          <MapPin size={20} className="text-[#014F2F]" aria-hidden="true" />
        </span>
        <span className="text-xs font-medium">Memuat peta lokasi penjual sayur...</span>
      </div>
    </div>
  );
}

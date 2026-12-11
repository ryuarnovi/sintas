/**
 * @file SellerMarkerPin Component - Grade-colored map marker pin representing a vegetable seller location with lot count badge and live pulse.
 */

"use client";

import { memo } from "react";
import { Sprout } from "lucide-react";
import { GRADES } from "@/constants/grades";
import { cn } from "@/lib/utils";
import type { Grade } from "@/types/domain";

export interface SellerMarkerPinProps {
  readonly grade: Grade;
  readonly activeLotCount: number;
  readonly hasFreshLot?: boolean;
  readonly isSelected?: boolean;
  readonly isHighlighted?: boolean;
  readonly sellerName: string;
  readonly onClick?: () => void;
  readonly onHoverChange?: (hovered: boolean) => void;
}

export const SellerMarkerPin = memo(function SellerMarkerPin({
  grade,
  activeLotCount,
  hasFreshLot = false,
  isSelected = false,
  isHighlighted = false,
  sellerName,
  onClick,
  onHoverChange,
}: SellerMarkerPinProps) {
  const gradeMeta = GRADES[grade];
  const emphasized = isSelected || isHighlighted;

  return (
    <button
      type="button"
      onClick={(event) => {
        event.stopPropagation();
        onClick?.();
      }}
      onMouseEnter={() => onHoverChange?.(true)}
      onMouseLeave={() => onHoverChange?.(false)}
      onFocus={() => onHoverChange?.(true)}
      onBlur={() => onHoverChange?.(false)}
      aria-label={`Penjual ${sellerName}, Grade ${grade}, ${activeLotCount} lot aktif`}
      className={cn(
        "relative inline-flex items-center justify-center rounded-full border-2 border-white shadow-md transition-transform duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#014F2F] focus-visible:ring-offset-2",
        emphasized ? "size-11 scale-115 ring-2 ring-[#014F2F]/40 z-20" : "size-9 hover:scale-110 z-10",
        gradeMeta.badgeClass,
      )}
    >
      {hasFreshLot ? (
        <span
          aria-hidden="true"
          className="absolute -bottom-0.5 -left-0.5 z-20 size-2.5 rounded-full border border-white bg-[#65AF3E] pointer-events-none"
        />
      ) : null}

      <Sprout size={emphasized ? 18 : 15} className="relative z-10" aria-hidden="true" />

      {activeLotCount > 1 ? (
        <span className="absolute -top-1.5 -right-1.5 z-20 min-w-[18px] h-[18px] px-1 rounded-full bg-[#014F2F] text-[#FEFEFE] border border-white font-mono text-[10px] font-bold inline-flex items-center justify-center tabular-nums">
          {activeLotCount}
        </span>
      ) : null}
    </button>
  );
});

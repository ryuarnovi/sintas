/**
 * @file DisclaimerBanner Component - Mandatory food-safety disclaimer styled with left-accent bar for AI grading results and lot details.
 */

import { Info } from "lucide-react";
import { FOOD_SAFETY_DISCLAIMER_ID } from "@/constants/ai";
import { cn } from "@/lib/utils";
import type { WithClassName } from "@/types/common";

export interface DisclaimerBannerProps extends WithClassName {
  readonly compact?: boolean;
}

export function DisclaimerBanner({ compact = false, className }: DisclaimerBannerProps) {
  return (
    <div
      role="note"
      className={cn(
        "flex items-start gap-2.5 rounded-lg border border-[#D48C2A]/35 border-l-[3px] border-l-[#D48C2A] bg-[#FDF8EE] text-[#5C3A16]",
        compact ? "px-3 py-2 text-xs" : "px-4 py-3 text-xs sm:text-sm",
        className,
      )}
    >
      <Info size={15} className="shrink-0 mt-0.5 text-[#B87314]" aria-hidden="true" />
      <p className="leading-relaxed">{FOOD_SAFETY_DISCLAIMER_ID}</p>
    </div>
  );
}

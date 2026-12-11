/**
 * @file EmptyState Component - Reusable empty view that states why there is no data and offers the one action that fills it.
 */

import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import type { WithClassName } from "@/types/common";

export interface EmptyStateProps extends WithClassName {
  readonly icon: LucideIcon;
  readonly title: string;
  readonly description: string;
  readonly action?: ReactNode;
  readonly size?: "sm" | "md";
  readonly bordered?: boolean;
}

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  size = "md",
  bordered = false,
  className,
}: EmptyStateProps) {
  return (
    <div
      className={cn(
        "text-center space-y-3",
        size === "sm" ? "p-8" : "p-10",
        bordered ? "rounded-2xl border border-dashed border-[#C4DEC9] bg-[#EBF4EC]/25" : "",
        className,
      )}
    >
      <span
        className={cn(
          "mx-auto rounded-xl bg-[#EBF4EC] text-[#014F2F] inline-flex items-center justify-center",
          size === "sm" ? "size-10" : "size-12",
        )}
      >
        <Icon size={size === "sm" ? 18 : 22} aria-hidden="true" />
      </span>

      <div className="space-y-1 max-w-sm mx-auto">
        <h3 className="font-display text-sm sm:text-base font-bold text-[#072E1B]">{title}</h3>
        <p className="text-xs sm:text-sm leading-relaxed text-[#567564]">{description}</p>
      </div>

      {action ? <div className="pt-1 flex justify-center">{action}</div> : null}
    </div>
  );
}

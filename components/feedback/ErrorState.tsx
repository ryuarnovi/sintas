/**
 * @file ErrorState Component - Reusable recoverable error view (page card or inline banner) with retry action and optional support reference code.
 */

import type { ReactNode } from "react";
import { AlertTriangle, Loader2, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { cn } from "@/lib/utils";
import type { WithClassName } from "@/types/common";

export interface ErrorStateProps extends WithClassName {
  readonly title: string;
  readonly description: string;
  readonly onRetry?: () => void;
  readonly retryLabel?: string;
  readonly isRetrying?: boolean;
  readonly action?: ReactNode;
  readonly reference?: string | null;
  readonly variant?: "page" | "inline";
}

export function ErrorState({
  title,
  description,
  onRetry,
  retryLabel = "Coba Lagi",
  isRetrying = false,
  action,
  reference = null,
  variant = "page",
  className,
}: ErrorStateProps) {
  if (variant === "inline") {
    return (
      <div
        role="alert"
        className={cn(
          "rounded-xl border border-[#D48C2A]/45 bg-[#FDF8EE] px-3 py-2.5 flex items-start justify-between gap-3 text-xs text-[#5C3A16]",
          className,
        )}
      >
        <div className="flex items-start gap-2 min-w-0">
          <AlertTriangle
            size={14}
            className="text-[#B87314] shrink-0 mt-0.5"
            aria-hidden="true"
          />
          <div className="space-y-0.5 min-w-0">
            <p className="font-semibold">{title}</p>
            <p className="leading-relaxed">{description}</p>
          </div>
        </div>

        {onRetry ? (
          <button
            type="button"
            onClick={onRetry}
            disabled={isRetrying}
            className="inline-flex items-center gap-1 rounded-md border border-[#D48C2A]/45 bg-[#FEFEFE] px-2 py-1 font-semibold text-[11px] text-[#5C3A16] hover:bg-[#FDF8EE] disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer shrink-0"
          >
            {isRetrying ? (
              <Loader2 size={11} className="animate-spin" aria-hidden="true" />
            ) : (
              <RotateCcw size={11} aria-hidden="true" />
            )}
            <span>{retryLabel}</span>
          </button>
        ) : null}
      </div>
    );
  }

  return (
    <div
      role="alert"
      className={cn(
        "mx-auto max-w-lg rounded-3xl border border-[#C4DEC9] bg-[#EBF4EC]/60 p-8 sm:p-10 text-center space-y-4",
        className,
      )}
    >
      <span className="mx-auto size-12 rounded-xl bg-[#FDF8EE] border border-[#D48C2A]/45 text-[#B87314] inline-flex items-center justify-center">
        <AlertTriangle size={22} aria-hidden="true" />
      </span>

      <div className="space-y-1.5">
        <h2 className="font-display text-xl sm:text-2xl font-bold text-[#072E1B]">{title}</h2>
        <p className="text-sm leading-relaxed text-[#355242]">{description}</p>
      </div>

      <div className="flex flex-wrap items-center justify-center gap-3">
        {onRetry ? (
          <Button
            type="button"
            variant="primary"
            disabled={isRetrying}
            onClick={onRetry}
            leadingIcon={
              isRetrying ? (
                <Loader2 size={16} className="animate-spin" aria-hidden="true" />
              ) : (
                <RotateCcw size={16} aria-hidden="true" />
              )
            }
          >
            {retryLabel}
          </Button>
        ) : null}
        {action}
      </div>

      {reference ? (
        <p className="font-mono text-[11px] text-[#567564]">Kode referensi: {reference}</p>
      ) : null}
    </div>
  );
}

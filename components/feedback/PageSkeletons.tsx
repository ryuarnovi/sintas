/**
 * @file PageSkeletons Component - Layout-matched loading placeholders (list, form, and detail) for authenticated /sintas/* pages and Suspense fallbacks.
 */

import { cn } from "@/lib/utils";
import type { WithClassName } from "@/types/common";

const BLOCK_CLASS = "rounded-lg bg-[#DCECE0]";

function SkeletonCard({ lines = 3 }: { readonly lines?: number }) {
  return (
    <div className="rounded-2xl border border-[#C4DEC9] bg-[#FEFEFE] p-5 space-y-3 animate-pulse">
      <div className="flex items-center justify-between gap-3">
        <div className={cn(BLOCK_CLASS, "h-5 w-40")} />
        <div className={cn(BLOCK_CLASS, "h-5 w-24")} />
      </div>
      {Array.from({ length: lines }, (_, index) => (
        <div
          key={index}
          className={cn(BLOCK_CLASS, "h-3.5", index === lines - 1 ? "w-2/3" : "w-full")}
        />
      ))}
    </div>
  );
}

export interface AppPageSkeletonProps extends WithClassName {
  readonly variant?: "list" | "form";
}

export function AppPageSkeleton({ variant = "list", className }: AppPageSkeletonProps) {
  return (
    <div
      role="status"
      aria-busy="true"
      aria-live="polite"
      className={cn("space-y-6", className)}
    >
      <span className="sr-only">Memuat halaman...</span>
      <div className="h-28 rounded-2xl border border-[#C4DEC9] bg-[#EBF4EC] animate-pulse" />

      {variant === "list" ? (
        <div className="space-y-4">
          <SkeletonCard lines={3} />
          <SkeletonCard lines={3} />
          <SkeletonCard lines={2} />
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 h-80 rounded-2xl border border-[#C4DEC9] bg-[#EBF4EC] animate-pulse" />
          <div className="lg:col-span-7">
            <SkeletonCard lines={6} />
          </div>
        </div>
      )}
    </div>
  );
}

export function DetailPageSkeleton({ className }: WithClassName) {
  return (
    <div
      role="status"
      aria-busy="true"
      aria-live="polite"
      className={cn("space-y-6", className)}
    >
      <span className="sr-only">Memuat detail lot panen...</span>
      <div className="flex items-center justify-between gap-3 pb-4 border-b border-[#C4DEC9] animate-pulse">
        <div className={cn(BLOCK_CLASS, "h-8 w-64")} />
        <div className={cn(BLOCK_CLASS, "h-7 w-28")} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 space-y-5">
          <div className="aspect-[16/10] w-full rounded-2xl border border-[#C4DEC9] bg-[#EBF4EC] animate-pulse" />
          <SkeletonCard lines={4} />
        </div>
        <div className="lg:col-span-5 space-y-5">
          <SkeletonCard lines={5} />
          <SkeletonCard lines={4} />
        </div>
      </div>
    </div>
  );
}

/**
 * @file HarvestMapCanvas Component - Dynamic SSR-disabled wrapper around HarvestMapInner with MapSkeleton fallback.
 */

"use client";

import dynamic from "next/dynamic";
import { MapSkeleton } from "@/components/feedback/MapSkeleton";
import type { HarvestMapInnerProps } from "@/components/map/HarvestMapInner";
import { cn } from "@/lib/utils";
import type { WithClassName } from "@/types/common";

const HarvestMapInner = dynamic(() => import("@/components/map/HarvestMapInner"), {
  ssr: false,
  loading: () => <MapSkeleton className="h-full rounded-none border-0" />,
});

export interface HarvestMapCanvasProps extends HarvestMapInnerProps, WithClassName {}

export function HarvestMapCanvas({ className, ...props }: HarvestMapCanvasProps) {
  return (
    <div className={cn("relative w-full h-full overflow-hidden", className)}>
      <HarvestMapInner {...props} />
    </div>
  );
}

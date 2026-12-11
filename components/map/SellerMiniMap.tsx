/**
 * @file SellerMiniMap Component - Reusable read-only mini map with external navigation link for lot details and order pages.
 */

"use client";

import dynamic from "next/dynamic";
import { MapPin, Navigation } from "lucide-react";
import { cn } from "@/lib/utils";
import type { WithClassName } from "@/types/common";
import type { Grade } from "@/types/domain";
import type { GeoCoordinates } from "@/types/map";

const SellerMiniMapInner = dynamic(
  () => import("@/components/map/SellerMiniMapInner"),
  {
    ssr: false,
    loading: () => (
      <div className="w-full h-full bg-[#ECEBE2] animate-pulse flex items-center justify-center text-xs text-[#5F6F67]">
        Memuat peta lokasi penjual...
      </div>
    ),
  },
);

export interface SellerMiniMapProps extends WithClassName {
  readonly coordinates: GeoCoordinates;
  readonly sellerName: string;
  readonly locationLabel: string;
  readonly regency: string;
  readonly district?: string | null;
  readonly grade: Grade;
}

export function SellerMiniMap({
  coordinates,
  sellerName,
  locationLabel,
  regency,
  district,
  grade,
  className,
}: SellerMiniMapProps) {
  const directionsUrl = `https://www.google.com/maps/search/?api=1&query=${coordinates.lat},${coordinates.lng}`;

  return (
    <div
      className={cn(
        "rounded-3xl border border-[#014F2F]/12 bg-white overflow-hidden",
        className,
      )}
    >
      <div className="h-52 w-full">
        <SellerMiniMapInner
          coordinates={coordinates}
          sellerName={sellerName}
          grade={grade}
        />
      </div>
      <div className="p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-0.5 min-w-0">
          <p className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#014F2F]">
            <MapPin size={15} className="text-[#1F7A47] shrink-0" aria-hidden="true" />
            <span className="truncate">{locationLabel}</span>
          </p>
          <p className="text-xs text-[#5F6F67]">
            {[district, regency].filter(Boolean).join(", ")}
          </p>
        </div>

        <a
          href={directionsUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 rounded-full border border-[#014F2F]/15 bg-[#F4F8EE] px-3.5 py-2 text-xs font-semibold text-[#014F2F] hover:bg-[#E7F2DA] transition-colors"
        >
          <Navigation size={14} aria-hidden="true" />
          <span>Buka di Google Maps</span>
        </a>
      </div>
    </div>
  );
}

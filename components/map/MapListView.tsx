/**
 * @file MapListView Component - Hairline-divided seller directory synchronized with the interactive map viewport and filters.
 */

"use client";

import { BadgeCheck, MapPin, Sprout } from "lucide-react";
import { LotCard } from "@/components/common/LotCard";
import { EmptyState } from "@/components/feedback/EmptyState";
import { GradeBadge } from "@/components/ui/GradeBadge";
import { formatDistanceKm } from "@/lib/geo";
import { cn } from "@/lib/utils";
import type { MapMarkerItem, SellerMarkerMeta } from "@/types/map";

export interface MapListViewProps {
  readonly markers: readonly MapMarkerItem<SellerMarkerMeta>[];
  readonly mode: "public" | "authenticated";
  readonly selectedMarkerId: string | null;
  readonly hasActiveFilters?: boolean;
  readonly isLoading?: boolean;
  readonly onResetFilters?: () => void;
  readonly onSelectMarker: (marker: MapMarkerItem<SellerMarkerMeta>) => void;
  readonly onHoverMarker?: (markerId: string | null) => void;
}

export function MapListView({
  markers,
  mode,
  selectedMarkerId,
  hasActiveFilters = false,
  isLoading = false,
  onResetFilters,
  onSelectMarker,
  onHoverMarker,
}: MapListViewProps) {
  if (markers.length === 0 && isLoading) {
    return (
      <div role="status" aria-busy="true" className="divide-y divide-[#C4DEC9]/70">
        <span className="sr-only">Memuat daftar penjual...</span>
        {[0, 1, 2].map((item) => (
          <div key={item} className="p-4 space-y-3 animate-pulse">
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-2 flex-1">
                <div className="h-4 w-2/3 rounded bg-[#DCECE0]" />
                <div className="h-3 w-1/2 rounded bg-[#DCECE0]" />
              </div>
              <div className="h-6 w-16 rounded-full bg-[#DCECE0]" />
            </div>
            <div className="h-16 rounded-xl bg-[#EBF4EC]" />
          </div>
        ))}
      </div>
    );
  }

  if (markers.length === 0) {
    return (
      <EmptyState
        icon={Sprout}
        size="sm"
        title={
          hasActiveFilters
            ? "Tidak ada penjual yang cocok dengan filter"
            : "Belum ada penjual aktif di area ini"
        }
        description={
          hasActiveFilters
            ? "Longgarkan filter grade, komoditas, atau jarak agar lebih banyak titik penjual muncul."
            : "Geser atau perkecil peta untuk menjangkau area lain, atau cek lagi nanti saat petani menayangkan panen baru."
        }
        action={
          hasActiveFilters && onResetFilters ? (
            <button
              type="button"
              onClick={onResetFilters}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#C4DEC9] bg-[#FEFEFE] px-3.5 py-2 text-xs font-semibold text-[#014F2F] hover:bg-[#EBF4EC] cursor-pointer transition-colors"
            >
              Hapus Semua Filter
            </button>
          ) : undefined
        }
      />
    );
  }

  return (
    <div className="divide-y divide-[#C4DEC9]/70 min-w-0 overflow-x-hidden">
      {markers.map((marker) => {
        const { meta } = marker;
        const isSelected = selectedMarkerId === marker.id;

        return (
          <article
            key={marker.id}
            onMouseEnter={() => onHoverMarker?.(marker.id)}
            onMouseLeave={() => onHoverMarker?.(null)}
            className={cn(
              "p-4 space-y-3 transition-colors border-l-[3px] min-w-0 overflow-hidden",
              isSelected
                ? "border-l-[#014F2F] bg-[#EBF4EC]/55"
                : "border-l-transparent bg-[#FEFEFE] hover:bg-[#EBF4EC]/25",
            )}
          >
            <button
              type="button"
              onClick={() => onSelectMarker(marker)}
              className="w-full min-w-0 text-left flex items-start justify-between gap-3 cursor-pointer"
            >
              <div className="space-y-0.5 flex-1 min-w-0">
                <div className="flex items-center gap-1.5 min-w-0">
                  <h3 className="font-display text-sm font-bold text-[#072E1B] truncate">
                    {meta.sellerName}
                  </h3>
                  {meta.isVerified ? (
                    <BadgeCheck
                      size={15}
                      className="text-[#65AF3E] shrink-0"
                      aria-label="Penjual terverifikasi"
                    />
                  ) : null}
                </div>
                {meta.farmerGroup ? (
                  <p className="text-xs font-medium text-[#0B6B3A] truncate">
                    {meta.farmerGroup}
                  </p>
                ) : null}
                <p className="flex w-full min-w-0 items-center gap-1 text-xs text-[#567564]">
                  <MapPin size={12} className="shrink-0" aria-hidden="true" />
                  <span className="truncate">
                    {[meta.locationLabel, meta.district, meta.regency].filter(Boolean).join(" · ")}
                  </span>
                </p>
              </div>

              <div className="flex flex-col items-end gap-1 shrink-0">
                <GradeBadge grade={meta.bestGrade} size="sm" />
                {meta.distanceKm !== null ? (
                  <span className="font-mono text-[11px] text-[#567564] tabular-nums">
                    {formatDistanceKm(meta.distanceKm)}
                  </span>
                ) : null}
              </div>
            </button>

            <div className="space-y-2">
              {meta.lots.map((lot) => (
                <LotCard key={lot.id} lot={lot} mode={mode} />
              ))}
            </div>
          </article>
        );
      })}
    </div>
  );
}

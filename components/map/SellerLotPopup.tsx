/**
 * @file SellerLotPopup Component - Side-anchored detail card next to a clicked seller marker, supporting SWR GET lot refresh, in-map pickup truck routing, and Google Maps location link.
 */

"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  BadgeCheck,
  ExternalLink,
  Loader2,
  MapPin,
  PackageOpen,
  RefreshCw,
  Route,
  X,
} from "lucide-react";
import { LotCard } from "@/components/common/LotCard";
import { GradeBadge } from "@/components/ui/GradeBadge";
import { GRADE_ORDER } from "@/constants/grades";
import { MAP_REFRESH_INTERVAL_MS } from "@/constants/map";
import { formatDistanceKm } from "@/lib/geo";
import { fetchSellerLocationLots } from "@/lib/queries/mapMarkers";
import { createBrowserSupabaseClient } from "@/lib/supabase/client";
import type { Grade } from "@/types/domain";
import type {
  LotMapFilter,
  MapMarkerItem,
  SellerLotSummary,
  SellerMarkerMeta,
} from "@/types/map";

export interface SellerLotPopupProps {
  readonly marker: MapMarkerItem<SellerMarkerMeta>;
  readonly filter: LotMapFilter;
  readonly mode: "public" | "authenticated";
  readonly isRoutingPickup?: boolean;
  readonly hasActiveRoute?: boolean;
  readonly onRequestPickupRoute?: (marker: MapMarkerItem<SellerMarkerMeta>) => void;
  readonly onClose: () => void;
  readonly onLotsSynced?: (
    locationId: string,
    freshLots: readonly SellerLotSummary[],
  ) => void;
}

type PopupLotsState =
  | { readonly status: "revalidating"; readonly lots: readonly SellerLotSummary[] }
  | { readonly status: "ready"; readonly lots: readonly SellerLotSummary[] }
  | {
      readonly status: "error";
      readonly lots: readonly SellerLotSummary[];
      readonly message: string;
    };

function resolveBestGrade(
  lots: readonly SellerLotSummary[],
  fallback: Grade,
): Grade {
  if (lots.length === 0) {
    return fallback;
  }
  for (const grade of GRADE_ORDER) {
    if (lots.some((lot) => lot.grade === grade)) {
      return grade;
    }
  }
  return fallback;
}

export function SellerLotPopup({
  marker,
  filter,
  mode,
  isRoutingPickup = false,
  hasActiveRoute = false,
  onRequestPickupRoute,
  onClose,
  onLotsSynced,
}: SellerLotPopupProps) {
  const [lotsState, setLotsState] = useState<PopupLotsState>(() => ({
    status: "revalidating",
    lots: marker.meta.lots,
  }));
  const [reloadNonce, setReloadNonce] = useState<number>(0);

  const onLotsSyncedRef = useRef(onLotsSynced);
  useEffect(() => {
    onLotsSyncedRef.current = onLotsSynced;
  }, [onLotsSynced]);

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent): void {
      if (event.key === "Escape") {
        onClose();
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    async function loadFreshSellerLots(): Promise<void> {
      try {
        const supabase = createBrowserSupabaseClient();
        const freshLots = await fetchSellerLocationLots(supabase, {
          locationId: marker.id,
          filter,
          signal: controller.signal,
        });

        if (!active || controller.signal.aborted) {
          return;
        }

        setLotsState({ status: "ready", lots: freshLots });
        onLotsSyncedRef.current?.(marker.id, freshLots);
      } catch (err: unknown) {
        if (!active || controller.signal.aborted) {
          return;
        }
        if (err instanceof DOMException && err.name === "AbortError") {
          return;
        }
        setLotsState((prev) => ({
          status: "error",
          lots: prev.lots,
          message: "Gagal menyegarkan stok terbaru dari server.",
        }));
      }
    }

    void loadFreshSellerLots();

    return () => {
      active = false;
      controller.abort();
    };
  }, [marker.id, filter, reloadNonce]);

  // Segarkan stok lot penjual yang sedang dibuka tiap 1 menit selama tab terlihat.
  useEffect(() => {
    const id = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        setReloadNonce((prev) => prev + 1);
      }
    }, MAP_REFRESH_INTERVAL_MS);
    return () => window.clearInterval(id);
  }, [marker.id]);

  const handleRetry = useCallback(() => {
    setLotsState((prev) => ({ status: "revalidating", lots: prev.lots }));
    setReloadNonce((prev) => prev + 1);
  }, []);

  const { meta, coordinates } = marker;
  const displayedLots = lotsState.lots;
  const activeBestGrade = resolveBestGrade(displayedLots, meta.bestGrade);
  const googleMapsLocationUrl = `https://www.google.com/maps/search/?api=1&query=${coordinates.lat},${coordinates.lng}`;

  return (
    <div
      role="dialog"
      aria-label={`Detail penjual ${meta.sellerName}`}
      onClick={(event) => event.stopPropagation()}
      onDoubleClick={(event) => event.stopPropagation()}
      className="w-full lg:w-[356px] rounded-2xl border border-[#C4DEC9] bg-[#FEFEFE] shadow-card-hover overflow-hidden font-sans text-left"
    >
      <div className="p-3.5 bg-[#014F2F] text-[#FEFEFE] flex items-start justify-between gap-3">
        <div className="space-y-1 min-w-0">
          <div className="flex items-center gap-1.5">
            <h3 className="font-display text-sm sm:text-base font-bold truncate">
              {meta.sellerName}
            </h3>
            {meta.isVerified ? (
              <BadgeCheck
                size={15}
                className="text-[#8FD16A] shrink-0"
                aria-label="Penjual terverifikasi"
              />
            ) : null}
          </div>
          {meta.farmerGroup ? (
            <p className="text-xs font-medium text-[#D6EBD9] truncate">{meta.farmerGroup}</p>
          ) : null}
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[#D6EBD9]/85">
            <span className="inline-flex items-center gap-1">
              <MapPin size={12} aria-hidden="true" />
              {[meta.locationLabel, meta.district, meta.regency].filter(Boolean).join(" · ")}
            </span>
            {meta.distanceKm !== null ? (
              <span className="font-mono font-semibold text-[#FEFEFE] tabular-nums">
                {formatDistanceKm(meta.distanceKm)}
              </span>
            ) : null}
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Tutup detail penjual"
          className="size-7 rounded-lg border border-[#FEFEFE]/20 bg-[#FEFEFE]/10 inline-flex items-center justify-center text-[#FEFEFE] hover:bg-[#FEFEFE]/20 cursor-pointer shrink-0"
        >
          <X size={15} aria-hidden="true" />
        </button>
      </div>

      <div
        onWheel={(event) => event.stopPropagation()}
        className="p-3 max-h-[250px] overflow-y-auto space-y-2 bg-[#EBF4EC]/40"
      >
        <div className="flex items-center justify-between gap-2 text-xs text-[#355242] px-0.5">
          <div className="flex items-center gap-2">
            <span>
              <strong className="font-mono text-[#072E1B] tabular-nums">
                {displayedLots.length}
              </strong>{" "}
              lot panen aktif
            </span>
            {lotsState.status === "revalidating" ? (
              <span className="inline-flex items-center gap-1 font-mono text-[10px] text-[#014F2F]">
                <Loader2 size={11} className="animate-spin" aria-hidden="true" />
                <span>Cek stok...</span>
              </span>
            ) : null}
          </div>

          {displayedLots.length > 0 ? (
            <GradeBadge grade={activeBestGrade} size="sm" prefix="Terbaik" />
          ) : null}
        </div>

        {lotsState.status === "error" ? (
          <div
            role="alert"
            className="rounded-xl border border-[#D48C2A]/45 bg-[#FDF8EE] px-3 py-2 flex items-center justify-between gap-2 text-xs text-[#5C3A16]"
          >
            <span className="inline-flex items-center gap-1.5">
              <AlertCircle size={13} className="text-[#D48C2A] shrink-0" aria-hidden="true" />
              <span>{lotsState.message}</span>
            </span>
            <button
              type="button"
              onClick={handleRetry}
              className="inline-flex items-center gap-1 rounded-md border border-[#D48C2A]/45 bg-[#FEFEFE] px-2 py-1 font-semibold text-[11px] text-[#5C3A16] hover:bg-[#FDF8EE] cursor-pointer shrink-0"
            >
              <RefreshCw size={11} aria-hidden="true" />
              <span>Ulangi</span>
            </button>
          </div>
        ) : null}

        {lotsState.status === "revalidating" && displayedLots.length === 0 ? (
          <div className="space-y-2" aria-label="Memuat daftar lot penjual">
            <div className="h-16 rounded-xl border border-[#C4DEC9] bg-[#FEFEFE] animate-pulse" />
            <div className="h-16 rounded-xl border border-[#C4DEC9] bg-[#FEFEFE] animate-pulse" />
          </div>
        ) : displayedLots.length === 0 ? (
          <div className="rounded-xl border border-[#C4DEC9] bg-[#FEFEFE] p-5 text-center space-y-1.5">
            <span className="mx-auto size-9 rounded-lg bg-[#EBF4EC] text-[#014F2F] inline-flex items-center justify-center">
              <PackageOpen size={17} aria-hidden="true" />
            </span>
            <p className="text-xs font-semibold text-[#072E1B]">
              Stok lot pada filter ini sudah habis
            </p>
            <p className="text-[11px] text-[#567564]">
              Lot di lokasi ini baru saja terjual atau telah beralih ke grade lain. Pilih marker
              penjual lain di peta.
            </p>
          </div>
        ) : (
          displayedLots.map((lot) => <LotCard key={lot.id} lot={lot} mode={mode} />)
        )}
      </div>

      {/* Action Footer: Rute (In-Map Pickup Truck Route) & Lokasi (Google Maps) */}
      <div className="px-3.5 py-2.5 border-t border-[#C4DEC9] bg-[#FEFEFE] flex items-center justify-between gap-2 text-xs">
        <span className="font-mono text-[10px] text-[#567564] tabular-nums truncate">
          {coordinates.lat.toFixed(4)}, {coordinates.lng.toFixed(4)}
        </span>

        <div className="flex items-center gap-1.5 shrink-0">
          {onRequestPickupRoute ? (
            <button
              type="button"
              disabled={isRoutingPickup}
              onClick={() => onRequestPickupRoute(marker)}
              title="Ambil lokasi perangkat Anda dan tampilkan garis rute truk pickup terdekat di peta"
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#014F2F] px-2.5 py-1.5 text-xs font-semibold text-[#FEFEFE] hover:bg-[#072E1B] disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer transition-colors"
            >
              {isRoutingPickup ? (
                <>
                  <Loader2 size={12} className="animate-spin" aria-hidden="true" />
                  <span>Mencari...</span>
                </>
              ) : (
                <>
                  <Route size={12} aria-hidden="true" />
                  <span>{hasActiveRoute ? "Perbarui Rute" : "Rute"}</span>
                </>
              )}
            </button>
          ) : null}

          <a
            href={googleMapsLocationUrl}
            target="_blank"
            rel="noopener noreferrer"
            title="Lihat titik lokasi penjual di Google Maps"
            className="inline-flex items-center gap-1 rounded-lg border border-[#C4DEC9] bg-[#FEFEFE] px-2.5 py-1.5 text-xs font-semibold text-[#014F2F] hover:border-[#014F2F] hover:bg-[#EBF4EC]/50 transition-colors"
          >
            <ExternalLink size={12} aria-hidden="true" />
            <span>Lokasi</span>
          </a>
        </div>
      </div>
    </div>
  );
}

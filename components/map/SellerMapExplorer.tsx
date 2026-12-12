/**
 * @file SellerMapExplorer Component - Full-bleed map-first split workspace querying Supabase PostgREST directly, with side-anchored lot popup and in-map pickup truck routing.
 */

"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  ChevronDown,
  Clock,
  List,
  Loader2,
  Map as MapIcon,
  Route,
  SlidersHorizontal,
  Truck,
  X,
} from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { toast } from "sonner";
import { z } from "zod";
import { spring } from "@/lib/motion";
import { ErrorState } from "@/components/feedback/ErrorState";
import { HarvestMapCanvas } from "@/components/map/HarvestMapCanvas";
import type { MapFocusRequest, RegionFocusRequest } from "@/components/map/HarvestMapInner";
import { MapFilterBar } from "@/components/map/MapFilterBar";
import { MapGradeLegend } from "@/components/map/MapGradeLegend";
import { MapListView } from "@/components/map/MapListView";
import { SellerLotPopup } from "@/components/map/SellerLotPopup";
import { GRADE_ORDER, GRADES } from "@/constants/grades";
import {
  CENTRAL_JAVA_VIEW,
  DEFAULT_JAVA_VIEWPORT_BOUNDS,
  DEVICE_FOCUS_ZOOM,
  INDONESIA_COORDINATE_BOUNDS,
  MAP_REFRESH_INTERVAL_MS,
  MAP_REGENCY_OPTIONS,
  MAP_VIEWPORT_DEBOUNCE_MS,
} from "@/constants/map";
import { useDebounce } from "@/hooks/useDebounce";
import { useGeolocation } from "@/hooks/useGeolocation";
import { useLotFilters } from "@/hooks/useLotFilters";
import { useRealtimeLots, type RealtimeSyncStatus } from "@/hooks/useRealtimeLots";
import {
  executeMapSellerMarkersRpc,
  type MapCommodityOption,
} from "@/lib/queries/mapMarkers";
import { createBrowserSupabaseClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";
import type { BuyerSegmentId } from "@/types/domain";
import type {
  GeoCoordinates,
  MapMarkerItem,
  MapViewportBounds,
  PickupRouteResult,
  SellerLotSummary,
  SellerMarkerMeta,
} from "@/types/map";

export interface SellerMapExplorerProps {
  readonly mode: "public" | "authenticated";
  readonly initialMarkers: readonly MapMarkerItem<SellerMarkerMeta>[];
  readonly commodities: readonly MapCommodityOption[];
  readonly regencies?: readonly string[];
  readonly defaultSegment?: BuyerSegmentId | null;
  readonly initialUserCoords?: GeoCoordinates | null;
  readonly headerAction?: ReactNode;
  readonly fullHeight?: boolean;
}

const pickupRouteApiSchema = z.discriminatedUnion("ok", [
  z.object({
    ok: z.literal(true),
    data: z.object({
      distanceKm: z.number(),
      durationMinutes: z.number(),
      destinationAddress: z.string(),
      geometry: z.object({
        type: z.literal("LineString"),
        coordinates: z.array(z.tuple([z.number(), z.number()])).min(2),
      }),
    }),
  }),
  z.object({
    ok: z.literal(false),
    message: z.string(),
  }),
]);

const REALTIME_BADGE_META: Readonly<
  Record<
    RealtimeSyncStatus,
    {
      readonly label: string;
      readonly dotClass: string;
      readonly pillClass: string;
      readonly description: string;
    }
  >
> = {
  live: {
    label: "Live",
    dotClass: "bg-[#65AF3E]",
    pillClass: "border-[#65AF3E]/45 bg-[#FEFEFE] text-[#014F2F]",
    description: "Terhubung ke pembaruan stok, harga, dan grade lot secara real-time",
  },
  connecting: {
    label: "Sinkron",
    dotClass: "bg-[#D48C2A]",
    pillClass: "border-[#D48C2A]/45 bg-[#FDF8EE] text-[#8C5A10]",
    description: "Menghubungkan saluran pembaruan peta real-time",
  },
  offline: {
    label: "Statis",
    dotClass: "bg-[#567564]",
    pillClass: "border-[#C4DEC9] bg-[#F3F5F3] text-[#567564]",
    description: "Pembaruan real-time tidak aktif, geser peta untuk memuat ulang",
  },
};

export function SellerMapExplorer({
  mode,
  initialMarkers,
  commodities,
  regencies,
  defaultSegment = null,
  initialUserCoords = null,
  headerAction,
  fullHeight = false,
}: SellerMapExplorerProps) {
  const {
    filter,
    toggleCommodity,
    clearCommodities,
    toggleGrade,
    setSegment,
    setRadiusKm,
    setView,
    resetFilters,
  } = useLotFilters(defaultSegment);

  const {
    coords: userCoords,
    status: geoStatus,
    errorMessage: geoErrorMessage,
    requestLocation,
    requestLocationAsync,
  } = useGeolocation(initialUserCoords);

  const regencyOptions = useMemo(
    () =>
      regencies && regencies.length > 0
        ? regencies
        : MAP_REGENCY_OPTIONS.map((item) => item.label),
    [regencies],
  );

  const prefersReducedMotion = useReducedMotion();
  const [markers, setMarkers] =
    useState<readonly MapMarkerItem<SellerMarkerMeta>[]>(initialMarkers);
  const [selectedMarker, setSelectedMarker] =
    useState<MapMarkerItem<SellerMarkerMeta> | null>(null);
  const [focusRequest, setFocusRequest] = useState<MapFocusRequest | null>(null);
  const [regionFocusRequest, setRegionFocusRequest] = useState<RegionFocusRequest | null>(null);
  const [farmerQuery, setFarmerQuery] = useState("");
  const [selectedRegency, setSelectedRegency] = useState<string | null>(null);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const [hoveredMarkerId, setHoveredMarkerId] = useState<string | null>(null);
  const [bounds, setBounds] = useState<MapViewportBounds>(
    DEFAULT_JAVA_VIEWPORT_BOUNDS,
  );
  const [isFetching, setIsFetching] = useState<boolean>(false);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [activeRoute, setActiveRoute] = useState<PickupRouteResult | null>(null);
  const [routeError, setRouteError] = useState<{
    readonly marker: MapMarkerItem<SellerMarkerMeta>;
    readonly message: string;
  } | null>(null);
  const [routingMarkerId, setRoutingMarkerId] = useState<string | null>(null);

  const debouncedBounds = useDebounce(bounds, MAP_VIEWPORT_DEBOUNCE_MS);
  const debouncedFarmerQuery = useDebounce(farmerQuery, 300);
  const hasSkippedInitialFetchRef = useRef(false);
  const latestRequestSeqRef = useRef(0);
  const lastAutoFocusedSearchRef = useRef<string | null>(null);
  const pendingDynamicRegencyRef = useRef<string | null>(null);

  // Lewati fetch selama viewport masih berada di dalam area yang sudah dimuat (termasuk saat zoom in
  // atau geser di dalam wilayah pilihan). Jika benar-benar keluar, perluas area secara aman agar
  // zoom in -> geser -> zoom out tidak memicu fetch berulang dan tetap mencakup seluruh Indonesia.
  const handleViewportChange = useCallback((nextBounds: MapViewportBounds) => {
    setBounds((prev) => {
      const eps = 0.0005;
      const isInside =
        nextBounds.minLng >= prev.minLng - eps &&
        nextBounds.minLat >= prev.minLat - eps &&
        nextBounds.maxLng <= prev.maxLng + eps &&
        nextBounds.maxLat <= prev.maxLat + eps;
      if (isInside) {
        return prev;
      }

      const spanLng = nextBounds.maxLng - nextBounds.minLng;
      const spanLat = nextBounds.maxLat - nextBounds.minLat;
      const padLng = Math.min(2.5, Math.max(0.25, spanLng * 0.25));
      const padLat = Math.min(2.5, Math.max(0.25, spanLat * 0.25));
      const paddedMinLng = Math.max(INDONESIA_COORDINATE_BOUNDS.minLng, nextBounds.minLng - padLng);
      const paddedMinLat = Math.max(INDONESIA_COORDINATE_BOUNDS.minLat, nextBounds.minLat - padLat);
      const paddedMaxLng = Math.min(INDONESIA_COORDINATE_BOUNDS.maxLng, nextBounds.maxLng + padLng);
      const paddedMaxLat = Math.min(INDONESIA_COORDINATE_BOUNDS.maxLat, nextBounds.maxLat + padLat);

      const unionMinLng = Math.min(prev.minLng, paddedMinLng);
      const unionMinLat = Math.min(prev.minLat, paddedMinLat);
      const unionMaxLng = Math.max(prev.maxLng, paddedMaxLng);
      const unionMaxLat = Math.max(prev.maxLat, paddedMaxLat);
      const canMerge = unionMaxLng - unionMinLng <= 15 && unionMaxLat - unionMinLat <= 10;

      return {
        minLng: Number((canMerge ? unionMinLng : paddedMinLng).toFixed(5)),
        minLat: Number((canMerge ? unionMinLat : paddedMinLat).toFixed(5)),
        maxLng: Number((canMerge ? unionMaxLng : paddedMaxLng).toFixed(5)),
        maxLat: Number((canMerge ? unionMaxLat : paddedMaxLat).toFixed(5)),
      };
    });
  }, []);

  const fetchMarkersDirectFromSupabase = useCallback(async () => {
    const seq = latestRequestSeqRef.current + 1;
    latestRequestSeqRef.current = seq;
    setIsFetching(true);

    const trimmedSearch = debouncedFarmerQuery.trim();
    const isGlobalDbQuery = selectedRegency !== null || trimmedSearch.length > 0;

    try {
      const supabase = createBrowserSupabaseClient();
      const nextMarkers = await executeMapSellerMarkersRpc(supabase, {
        bounds: isGlobalDbQuery ? INDONESIA_COORDINATE_BOUNDS : debouncedBounds,
        filter,
        userCoords,
        regency: selectedRegency,
        search: trimmedSearch.length > 0 ? trimmedSearch : null,
      });

      if (seq !== latestRequestSeqRef.current) {
        return;
      }

      setFetchError(null);
      setMarkers(nextMarkers);
      setSelectedMarker((prev) =>
        prev
          ? (nextMarkers.find((candidate) => candidate.id === prev.id) ?? null)
          : null,
      );

      // Opsi 1: saat pencarian nama petani menghasilkan tepat 1 lokasi, otomatis flyTo ke titik tersebut.
      if (trimmedSearch.length > 0) {
        if (nextMarkers.length === 1) {
          const single = nextMarkers[0];
          const searchKey = `${trimmedSearch.toLowerCase()}::${single.id}`;
          if (lastAutoFocusedSearchRef.current !== searchKey) {
            lastAutoFocusedSearchRef.current = searchKey;
            setFocusRequest((prev) => ({
              markerId: single.id,
              nonce: (prev?.nonce ?? 0) + 1,
            }));
          }
        }
      } else {
        lastAutoFocusedSearchRef.current = null;
      }

      // Opsi A: untuk daerah dinamis dari DB yang belum memiliki preset koordinat, hitung bounding box dari hasil marker.
      if (
        selectedRegency !== null &&
        pendingDynamicRegencyRef.current === selectedRegency
      ) {
        pendingDynamicRegencyRef.current = null;
        if (nextMarkers.length === 1) {
          const target = nextMarkers[0];
          setRegionFocusRequest((prev) => ({
            center: target.coordinates,
            zoom: 12.5,
            bounds: null,
            nonce: (prev?.nonce ?? 0) + 1,
          }));
        } else if (nextMarkers.length > 1) {
          let minLng = Infinity;
          let maxLng = -Infinity;
          let minLat = Infinity;
          let maxLat = -Infinity;
          for (const item of nextMarkers) {
            if (item.coordinates.lng < minLng) minLng = item.coordinates.lng;
            if (item.coordinates.lng > maxLng) maxLng = item.coordinates.lng;
            if (item.coordinates.lat < minLat) minLat = item.coordinates.lat;
            if (item.coordinates.lat > maxLat) maxLat = item.coordinates.lat;
          }
          const pad = 0.04;
          setRegionFocusRequest((prev) => ({
            center: { lng: (minLng + maxLng) / 2, lat: (minLat + maxLat) / 2 },
            zoom: 11.5,
            bounds: {
              minLng: Math.max(INDONESIA_COORDINATE_BOUNDS.minLng, minLng - pad),
              minLat: Math.max(INDONESIA_COORDINATE_BOUNDS.minLat, minLat - pad),
              maxLng: Math.min(INDONESIA_COORDINATE_BOUNDS.maxLng, maxLng + pad),
              maxLat: Math.min(INDONESIA_COORDINATE_BOUNDS.maxLat, maxLat + pad),
            },
            nonce: (prev?.nonce ?? 0) + 1,
          }));
        }
      }
    } catch {
      if (seq === latestRequestSeqRef.current) {
        setFetchError(
          "Titik penjual terbaru gagal dimuat. Data di peta mungkin belum yang terbaru.",
        );
      }
    } finally {
      if (seq === latestRequestSeqRef.current) {
        setIsFetching(false);
      }
    }
  }, [debouncedBounds, debouncedFarmerQuery, filter, selectedRegency, userCoords]);

  const { status: realtimeStatus } = useRealtimeLots({
    onLotsChanged: () => {
      void fetchMarkersDirectFromSupabase();
    },
  });

  useEffect(() => {
    if (!hasSkippedInitialFetchRef.current) {
      hasSkippedInitialFetchRef.current = true;
      return;
    }

    void fetchMarkersDirectFromSupabase();
  }, [fetchMarkersDirectFromSupabase]);

  // Segarkan titik penjual tiap 1 menit selama tab terlihat.
  useEffect(() => {
    const id = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        void fetchMarkersDirectFromSupabase();
      }
    }, MAP_REFRESH_INTERVAL_MS);
    return () => window.clearInterval(id);
  }, [fetchMarkersDirectFromSupabase]);

  const handleSelectFromList = useCallback(
    (marker: MapMarkerItem<SellerMarkerMeta>) => {
      setSelectedMarker(marker);
      setFocusRequest((prev) => ({
        markerId: marker.id,
        nonce: (prev?.nonce ?? 0) + 1,
      }));
      if (filter.view === "list") {
        setView("map");
      }
    },
    [filter.view, setView],
  );

  const handlePopupLotsSynced = useCallback(
    (locationId: string, freshLots: readonly SellerLotSummary[]) => {
      setMarkers((prevMarkers) => {
        if (freshLots.length === 0) {
          return prevMarkers.filter((item) => item.id !== locationId);
        }

        const nextBestGrade =
          GRADE_ORDER.find((grade) => freshLots.some((lot) => lot.grade === grade)) ?? "D";
        const nextMinPrice = Math.min(...freshLots.map((lot) => lot.finalPricePerKg));

        return prevMarkers.map((item) =>
          item.id === locationId
            ? {
                ...item,
                meta: {
                  ...item.meta,
                  bestGrade: nextBestGrade,
                  activeLotCount: freshLots.length,
                  minPricePerKg: nextMinPrice,
                  lots: freshLots,
                },
              }
            : item,
        );
      });
    },
    [],
  );

  // Meminta izin lokasi GPS perangkat pengguna, mencari rute jalan terdekat yang dapat dilalui
  // truk pickup dari titik petani ke alamat perangkat, lalu menggambar garis rute di peta.
  const handleRequestPickupRoute = useCallback(
    async (marker: MapMarkerItem<SellerMarkerMeta>): Promise<void> => {
      setRoutingMarkerId(marker.id);
      setRouteError(null);
      try {
        const deviceCoords = await requestLocationAsync();

        const params = new URLSearchParams({
          fromLng: String(marker.coordinates.lng),
          fromLat: String(marker.coordinates.lat),
          toLng: String(deviceCoords.lng),
          toLat: String(deviceCoords.lat),
        });

        const response = await fetch(`/api/routing/pickup?${params.toString()}`, {
          method: "GET",
        });
        const rawJson: unknown = await response.json();
        const parsed = pickupRouteApiSchema.safeParse(rawJson);

        if (!parsed.success || !parsed.data.ok) {
          const message =
            parsed.success && !parsed.data.ok
              ? parsed.data.message
              : "Gagal menghitung rute jalan truk pickup.";
          setRouteError({ marker, message });
          toast.error(message);
          return;
        }

        const { distanceKm, durationMinutes, destinationAddress, geometry } =
          parsed.data.data;

        setActiveRoute({
          routeId: `${marker.id}-${Date.now()}`,
          locationId: marker.id,
          sellerName: marker.meta.sellerName,
          originLabel: [marker.meta.locationLabel, marker.meta.district]
            .filter(Boolean)
            .join(", "),
          origin: marker.coordinates,
          destination: deviceCoords,
          destinationAddress,
          distanceKm,
          durationMinutes,
          geometry,
        });

        setSelectedMarker(null);
        toast.success(
          `Rute truk pickup ditampilkan (${distanceKm.toFixed(1).replace(".", ",")} km · ±${durationMinutes} mnt).`,
        );
      } catch (err: unknown) {
        const msg =
          err instanceof Error
            ? err.message
            : "Tidak dapat memperoleh lokasi perangkat Anda.";
        setRouteError({ marker, message: msg });
        toast.error(msg);
      } finally {
        setRoutingMarkerId(null);
      }
    },
    [requestLocationAsync],
  );

  const handleRequestLocationAndFocus = useCallback(() => {
    void requestLocationAsync()
      .then((coords) => {
        setSelectedRegency(null);
        setRegionFocusRequest((prev) => ({
          center: coords,
          zoom: DEVICE_FOCUS_ZOOM,
          bounds: null,
          nonce: (prev?.nonce ?? 0) + 1,
        }));
      })
      .catch(() => {
        // Status dan errorMessage sudah diperbarui di useGeolocation.
      });
  }, [requestLocationAsync]);

  const handleSelectRegency = useCallback((regency: string | null) => {
    setSelectedRegency(regency);
    setSelectedMarker(null);

    if (!regency) {
      pendingDynamicRegencyRef.current = null;
      setRegionFocusRequest((prev) => ({
        center: CENTRAL_JAVA_VIEW.center,
        zoom: null,
        bounds: null,
        nonce: (prev?.nonce ?? 0) + 1,
      }));
      return;
    }

    const preset = MAP_REGENCY_OPTIONS.find((item) => item.label === regency);
    if (preset) {
      pendingDynamicRegencyRef.current = null;
      setRegionFocusRequest((prev) => ({
        center: preset.center,
        zoom: preset.zoom,
        bounds: preset.bounds,
        nonce: (prev?.nonce ?? 0) + 1,
      }));
      return;
    }

    pendingDynamicRegencyRef.current = regency;
  }, []);

  const handleResetAllFilters = useCallback(() => {
    setFarmerQuery("");
    lastAutoFocusedSearchRef.current = null;
    if (selectedRegency !== null) {
      handleSelectRegency(null);
    }
    resetFilters();
  }, [handleSelectRegency, resetFilters, selectedRegency]);

  const totalLots = markers.reduce((sum, item) => sum + item.meta.activeLotCount, 0);
  const activeFilterCount =
    filter.commodities.length +
    filter.grades.length +
    (filter.segment !== null ? 1 : 0) +
    (filter.radiusKm !== null ? 1 : 0) +
    (filter.minPrice !== null ? 1 : 0) +
    (filter.maxPrice !== null ? 1 : 0) +
    (farmerQuery.trim().length > 0 ? 1 : 0) +
    (selectedRegency !== null ? 1 : 0);
  const hasActiveFilters = activeFilterCount > 0;
  const realtimeMeta = REALTIME_BADGE_META[realtimeStatus];

  return (
    <div
      className={cn(
        "flex flex-col lg:flex-row w-full bg-[#FEFEFE]",
        fullHeight
          ? "flex-1 min-h-0 h-full lg:flex-none lg:h-[calc(100svh-64px)]"
          : "border border-[#C4DEC9] rounded-2xl overflow-hidden lg:h-[76svh]",
      )}
    >
      {/* Left Rail: Compact Header, Live Status, Overlay Filters on Mobile, & Hairline Seller Directory */}
      <aside className="relative z-30 w-full lg:w-[400px] xl:w-[430px] shrink-0 flex flex-col border-b lg:border-b-0 lg:border-r border-[#C4DEC9] bg-[#FEFEFE]">
        <div className="relative p-3.5 sm:p-4 border-b border-[#C4DEC9] space-y-3 bg-[#EBF4EC]/35">
          <div className="flex items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#355242]">
              <span
                role="status"
                aria-live="polite"
                title={realtimeMeta.description}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider",
                  realtimeMeta.pillClass,
                )}
              >
                <span
                  className={cn("size-1.5 rounded-full", realtimeMeta.dotClass)}
                  aria-hidden="true"
                />
                <span>{realtimeMeta.label}</span>
              </span>

              <span className="font-mono tabular-nums">
                <strong className="text-[#072E1B]">{markers.length}</strong> penjual ·{" "}
                <strong className="text-[#072E1B]">{totalLots}</strong> lot
              </span>

              {isFetching ? (
                <Loader2
                  size={13}
                  className="animate-spin text-[#014F2F]"
                  aria-label="Memuat titik penjual"
                />
              ) : null}
            </div>

            <div className="flex items-center gap-1.5">
              {headerAction}

              <button
                type="button"
                aria-expanded={mobileFiltersOpen}
                aria-controls="mobile-map-filter-panel"
                onClick={() => setMobileFiltersOpen((prev) => !prev)}
                className={cn(
                  "inline-flex lg:hidden items-center gap-1.5 h-8 rounded-lg border px-2.5 text-xs font-semibold transition-colors cursor-pointer",
                  mobileFiltersOpen || activeFilterCount > 0
                    ? "border-[#014F2F] bg-[#EBF4EC] text-[#014F2F]"
                    : "border-[#C4DEC9] bg-[#FEFEFE] text-[#355242]",
                )}
              >
                <SlidersHorizontal size={13} aria-hidden="true" />
                <span>Filter</span>
                {activeFilterCount > 0 ? (
                  <span className="inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-[#014F2F] px-1 font-mono text-[10px] font-bold text-[#FEFEFE]">
                    {activeFilterCount}
                  </span>
                ) : null}
                <ChevronDown
                  size={12}
                  aria-hidden="true"
                  className={cn(
                    "transition-transform duration-200",
                    mobileFiltersOpen && "rotate-180",
                  )}
                />
              </button>

              <div className="inline-flex lg:hidden rounded-lg border border-[#C4DEC9] bg-[#FEFEFE] p-0.5">
                <button
                  type="button"
                  onClick={() => setView("map")}
                  className={cn(
                    "inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-semibold cursor-pointer transition-colors",
                    filter.view === "map"
                      ? "bg-[#014F2F] text-[#FEFEFE]"
                      : "text-[#355242]",
                  )}
                >
                  <MapIcon size={13} aria-hidden="true" />
                  <span>Peta</span>
                </button>
                <button
                  type="button"
                  onClick={() => setView("list")}
                  className={cn(
                    "inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-semibold cursor-pointer transition-colors",
                    filter.view === "list"
                      ? "bg-[#014F2F] text-[#FEFEFE]"
                      : "text-[#355242]",
                  )}
                >
                  <List size={13} aria-hidden="true" />
                  <span>Daftar</span>
                </button>
              </div>
            </div>
          </div>

          <div
            id="mobile-map-filter-panel"
            className={cn(
              mobileFiltersOpen
                ? "block absolute inset-x-0 top-full z-30 border-b border-[#C4DEC9] bg-[#FEFEFE]/98 backdrop-blur-md p-4 shadow-[0_18px_36px_-12px_rgba(7,46,27,0.22)] max-h-[62dvh] overflow-y-auto lg:static lg:bg-transparent lg:backdrop-blur-none lg:p-0 lg:border-0 lg:shadow-none lg:max-h-none lg:overflow-visible"
                : "hidden lg:block",
            )}
          >
            <MapFilterBar
              filter={filter}
              commodities={commodities}
              regencies={regencyOptions}
              farmerQuery={farmerQuery}
              selectedRegency={selectedRegency}
              hasUserLocation={userCoords !== null}
              isLocating={geoStatus === "locating"}
              onRequestLocation={handleRequestLocationAndFocus}
              onChangeFarmerQuery={setFarmerQuery}
              onSelectRegency={handleSelectRegency}
              onToggleCommodity={toggleCommodity}
              onClearCommodities={clearCommodities}
              onToggleGrade={toggleGrade}
              onSelectSegment={setSegment}
              onSelectRadiusKm={setRadiusKm}
              onReset={handleResetAllFilters}
            />
          </div>

          {geoStatus === "denied" || geoStatus === "unsupported" ? (
            <ErrorState
              variant="inline"
              title="Lokasi perangkat tidak tersedia"
              description={
                geoErrorMessage ??
                "Izinkan akses lokasi di browser untuk memakai filter jarak dan rute pickup."
              }
              onRetry={geoStatus === "denied" ? requestLocation : undefined}
              retryLabel="Izinkan"
            />
          ) : null}

          {fetchError ? (
            <ErrorState
              variant="inline"
              title="Gagal memuat penjual"
              description={fetchError}
              onRetry={() => {
                void fetchMarkersDirectFromSupabase();
              }}
              isRetrying={isFetching}
              retryLabel="Muat Ulang"
            />
          ) : null}
        </div>

        <div
          className={cn(
            "flex-1 overflow-y-auto overflow-x-hidden",
            filter.view === "list" ? "block" : "hidden lg:block",
          )}
        >
          <MapListView
            markers={markers}
            mode={mode}
            selectedMarkerId={selectedMarker?.id ?? null}
            hasActiveFilters={hasActiveFilters}
            isLoading={isFetching}
            onResetFilters={handleResetAllFilters}
            onSelectMarker={handleSelectFromList}
            onHoverMarker={setHoveredMarkerId}
          />
        </div>
      </aside>

      {/* Right Full-Bleed Map Canvas */}
      <div
        className={cn(
          "relative w-full flex-1 min-h-[380px] lg:min-h-0 bg-[#DCECE0] overflow-hidden",
          filter.view === "map" ? "block" : "hidden lg:block",
        )}
      >
        <HarvestMapCanvas
          markers={markers}
          selectedMarkerId={selectedMarker?.id ?? null}
          selectedMarker={selectedMarker}
          activeRoute={activeRoute}
          focusRequest={focusRequest}
          regionFocusRequest={regionFocusRequest}
          hoveredMarkerId={hoveredMarkerId}
          userCoords={userCoords}
          onSelectMarker={setSelectedMarker}
          onViewportChange={handleViewportChange}
          renderSelectedPopup={(activeMarker) => (
            <SellerLotPopup
              key={activeMarker.id}
              marker={activeMarker}
              filter={filter}
              mode={mode}
              isRoutingPickup={routingMarkerId === activeMarker.id}
              hasActiveRoute={activeRoute?.locationId === activeMarker.id}
              onRequestPickupRoute={(target) => {
                void handleRequestPickupRoute(target);
              }}
              onClose={() => setSelectedMarker(null)}
              onLotsSynced={handlePopupLotsSynced}
            />
          )}
        />

        {/* Single Frosted Legend Overlay */}
        <div className="hidden sm:flex items-center gap-3 absolute top-3 left-3 z-20 rounded-xl border border-[#C4DEC9] bg-[#FEFEFE]/90 backdrop-blur-md px-3.5 py-2 shadow-soft text-[11px]">
          <span className="font-mono font-bold uppercase tracking-wider text-[#072E1B]">
            Grade
          </span>
          <span className="h-3 w-px bg-[#C4DEC9]" aria-hidden="true" />
          {GRADE_ORDER.map((grade) => (
            <span key={grade} className="inline-flex items-center gap-1.5 text-[#355242]">
              <span
                className="size-2.5 rounded-sm"
                style={{ backgroundColor: GRADES[grade].hexColor }}
                aria-hidden="true"
              />
              <span className="font-mono font-semibold text-[#072E1B]">{grade}</span>
            </span>
          ))}
        </div>

        {/* Pickup Route Error Recovery Banner */}
        {routeError ? (
          <div className="absolute inset-x-3 bottom-3 sm:inset-x-auto sm:left-3 sm:bottom-3 z-20 sm:max-w-md shadow-card-hover">
            <ErrorState
              variant="inline"
              title={`Rute ke ${routeError.marker.meta.sellerName} gagal dimuat`}
              description={routeError.message}
              onRetry={() => {
                void handleRequestPickupRoute(routeError.marker);
              }}
              isRetrying={routingMarkerId === routeError.marker.id}
              retryLabel="Coba Lagi"
            />
          </div>
        ) : null}

        {/* Active Pickup Truck Route Summary Bar */}
        {activeRoute ? (
          <div
            role="status"
            aria-live="polite"
            className="absolute inset-x-3 bottom-3 sm:inset-x-auto sm:left-3 sm:bottom-3 z-20 sm:max-w-lg rounded-2xl border border-[#C4DEC9] bg-[#FEFEFE]/95 backdrop-blur-md p-3.5 shadow-card-hover flex items-start justify-between gap-3"
          >
            <div className="flex items-start gap-3 min-w-0">
              <span className="size-9 rounded-xl bg-[#014F2F] text-[#FEFEFE] inline-flex items-center justify-center shrink-0 mt-0.5">
                <Truck size={17} aria-hidden="true" />
              </span>

              <div className="space-y-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#014F2F] bg-[#EBF4EC] border border-[#C4DEC9] rounded-md px-2 py-0.5">
                    Rute Truk Pickup
                  </span>
                  <span className="font-mono text-xs font-bold text-[#072E1B] tabular-nums inline-flex items-center gap-1">
                    <Route size={12} className="text-[#65AF3E]" aria-hidden="true" />
                    {activeRoute.distanceKm.toFixed(1).replace(".", ",")} km
                  </span>
                  <span className="font-mono text-xs font-semibold text-[#355242] tabular-nums inline-flex items-center gap-1">
                    <Clock size={12} className="text-[#014F2F]" aria-hidden="true" />
                    ±{activeRoute.durationMinutes} mnt
                  </span>
                </div>

                <p className="text-xs text-[#072E1B] truncate">
                  <span className="font-semibold">{activeRoute.sellerName}</span>
                  <span className="text-[#567564]"> ({activeRoute.originLabel})</span>
                </p>
                <p
                  className="text-[11px] text-[#355242] truncate"
                  title={activeRoute.destinationAddress}
                >
                  Tujuan: <span className="font-medium">{activeRoute.destinationAddress}</span>
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => {
                  const found = markers.find((item) => item.id === activeRoute.locationId);
                  if (found) {
                    setSelectedMarker(found);
                  }
                }}
                className="rounded-lg border border-[#C4DEC9] bg-[#EBF4EC]/70 px-2.5 py-1.5 text-[11px] font-semibold text-[#014F2F] hover:bg-[#EBF4EC] cursor-pointer transition-colors"
              >
                Lihat Lot
              </button>
              <button
                type="button"
                onClick={() => setActiveRoute(null)}
                aria-label="Hapus garis rute pickup dari peta"
                className="size-7 rounded-lg border border-[#C4DEC9] bg-[#FEFEFE] inline-flex items-center justify-center text-[#567564] hover:text-[#072E1B] hover:bg-[#EBF4EC]/50 cursor-pointer"
              >
                <X size={14} aria-hidden="true" />
              </button>
            </div>
          </div>
        ) : null}
        {/* Mobile Bottom Sheet Panel for Selected Seller Marker (Sits Above Bottom Nav, Leaves Upper Map Visible) */}
        <AnimatePresence>
          {selectedMarker ? (
            <motion.div
              key={selectedMarker.id}
              initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 28 }}
              animate={{ opacity: 1, y: 0 }}
              exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 24 }}
              transition={prefersReducedMotion ? { duration: 0.12 } : spring.snappy}
              className="lg:hidden absolute inset-x-2 bottom-2 z-30 max-h-[48%] overflow-y-auto rounded-2xl shadow-[0_-12px_36px_-8px_rgba(7,46,27,0.28)]"
            >
              <SellerLotPopup
                marker={selectedMarker}
                filter={filter}
                mode={mode}
                isRoutingPickup={routingMarkerId === selectedMarker.id}
                hasActiveRoute={activeRoute?.locationId === selectedMarker.id}
                onRequestPickupRoute={(target) => {
                  void handleRequestPickupRoute(target);
                }}
                onClose={() => setSelectedMarker(null)}
                onLotsSynced={handlePopupLotsSynced}
              />
            </motion.div>
          ) : null}
        </AnimatePresence>

        {/* Bottom-Right Grade A-D Information Legend */}
        <div className={cn(selectedMarker ? "hidden lg:block" : "block")}>
          <MapGradeLegend />
        </div>
      </div>
    </div>
  );
}

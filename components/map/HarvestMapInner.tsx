/**
 * @file HarvestMapInner Component - Client-only MapLibre GL canvas bounded to Indonesia with Central Java default view, measure-before-mount and reveal-on-idle anti-blur handling, GeoJSON clustering, and pickup truck routing.
 */

"use client";

import "maplibre-gl/dist/maplibre-gl.css";

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import Map, {
  Layer,
  Marker,
  NavigationControl,
  Popup,
  Source,
  type MapLayerMouseEvent,
  type MapRef,
  type ViewStateChangeEvent,
} from "react-map-gl/maplibre";
import type { GeoJSONSource } from "maplibre-gl";
import { Truck } from "lucide-react";
import { MapSkeleton } from "@/components/feedback/MapSkeleton";
import { SellerMarkerPin } from "@/components/map/SellerMarkerPin";
import { GRADES } from "@/constants/grades";
import {
  CENTRAL_JAVA_VIEW,
  DEFAULT_JAVA_VIEWPORT_BOUNDS,
  INDONESIA_MAP_MAX_BOUNDS,
  MAP_CLUSTER_CONFIG,
  MAP_STYLE,
  MAP_ZOOM_LIMITS,
} from "@/constants/map";
import { formatRupiah } from "@/lib/format";
import { ensureMapLibreWorker } from "@/lib/maplibreWorker";
import type {
  GeoCoordinates,
  MapMarkerItem,
  MapViewportBounds,
  PickupRouteResult,
  SellerMarkerMeta,
} from "@/types/map";

export interface MapFocusRequest {
  readonly markerId: string;
  readonly nonce: number;
}

export interface RegionFocusRequest {
  readonly center: GeoCoordinates;
  /** null = zoom view awal Jawa Tengah (dihitung dari ukuran kanvas). */
  readonly zoom: number | null;
  readonly bounds?: MapViewportBounds | null;
  readonly nonce: number;
}

export interface HarvestMapInnerProps {
  readonly markers: readonly MapMarkerItem<SellerMarkerMeta>[];
  readonly selectedMarkerId: string | null;
  readonly selectedMarker?: MapMarkerItem<SellerMarkerMeta> | null;
  readonly renderSelectedPopup?: (
    marker: MapMarkerItem<SellerMarkerMeta>,
  ) => ReactNode;
  readonly activeRoute?: PickupRouteResult | null;
  readonly focusRequest?: MapFocusRequest | null;
  readonly regionFocusRequest?: RegionFocusRequest | null;
  readonly hoveredMarkerId?: string | null;
  readonly userCoords?: GeoCoordinates | null;
  readonly onSelectMarker: (marker: MapMarkerItem<SellerMarkerMeta> | null) => void;
  readonly onViewportChange?: (bounds: MapViewportBounds) => void;
}

type SidePopupAnchor =
  | "left"
  | "right"
  | "top"
  | "bottom"
  | "top-left"
  | "top-right"
  | "bottom-left"
  | "bottom-right";

interface MapCanvasDimensions {
  readonly width: number;
  readonly height: number;
}

const CLUSTER_SOURCE_ID = "sintas-sellers-source";
const CLUSTER_CIRCLE_LAYER_ID = "sintas-seller-clusters";
const CLUSTER_COUNT_LAYER_ID = "sintas-seller-cluster-count";
const CLUSTER_UNCLUSTERED_LAYER_ID = "sintas-seller-unclustered";
const ROUTE_SOURCE_ID = "sintas-pickup-route-source";
const ROUTE_CASING_LAYER_ID = "sintas-pickup-route-casing";
const ROUTE_LINE_LAYER_ID = "sintas-pickup-route-line";

const STATIC_INDONESIA_MAX_BOUNDS: [number, number, number, number] = [
  INDONESIA_MAP_MAX_BOUNDS[0][0],
  INDONESIA_MAP_MAX_BOUNDS[0][1],
  INDONESIA_MAP_MAX_BOUNDS[1][0],
  INDONESIA_MAP_MAX_BOUNDS[1][1],
];

// Zoom minimum saat viewport masih sepenuhnya di dalam maxBounds. Tanpa batas atas: nilai yang lebih
// kecil membuat MapLibre memaksa menggeser kamera (efek terpental).
function computeIndonesiaMinZoom(width: number, height: number): number {
  const safeWidth = Math.max(240, width);
  const safeHeight = Math.max(240, height);
  const [minLng, minLat, maxLng, maxLat] = STATIC_INDONESIA_MAX_BOUNDS;
  const lngSpan = Math.max(1, maxLng - minLng);
  const mercY = (lat: number) => Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360));
  const mercSpan = Math.max(0.01, mercY(maxLat) - mercY(minLat));
  const zoomX = Math.log2((safeWidth * 360) / (512 * lngSpan));
  const zoomY = Math.log2((safeHeight * 2 * Math.PI) / (512 * mercSpan));
  return Math.max(MAP_ZOOM_LIMITS.min, zoomX, zoomY) + 0.02;
}

function computeDefaultZoom(height: number): number {
  const zoom = Math.log2((height * 360) / (512 * CENTRAL_JAVA_VIEW.latSpan));
  return Math.min(CENTRAL_JAVA_VIEW.maxZoom, Math.max(CENTRAL_JAVA_VIEW.minZoom, zoom));
}

ensureMapLibreWorker();

function resolveSidePopupAnchor(
  coords: GeoCoordinates,
  viewport: MapViewportBounds,
  dimensions: MapCanvasDimensions,
): SidePopupAnchor {
  const lngSpan = viewport.maxLng - viewport.minLng;
  const latSpan = viewport.maxLat - viewport.minLat;

  const ratioX = lngSpan > 0 ? (coords.lng - viewport.minLng) / lngSpan : 0.5;
  const ratioY = latSpan > 0 ? (viewport.maxLat - coords.lat) / latSpan : 0.5;
  const pixelY = ratioY * dimensions.height;

  if (dimensions.width < 520) {
    return ratioY > 0.55 ? "bottom" : "top";
  }

  const side: "left" | "right" = ratioX <= 0.5 ? "left" : "right";

  if (pixelY < 175) {
    return side === "left" ? "top-left" : "top-right";
  }
  if (pixelY > dimensions.height - 175) {
    return side === "left" ? "bottom-left" : "bottom-right";
  }

  return side;
}

export default function HarvestMapInner({
  markers,
  selectedMarkerId,
  selectedMarker = null,
  renderSelectedPopup,
  activeRoute = null,
  focusRequest = null,
  regionFocusRequest = null,
  hoveredMarkerId = null,
  userCoords = null,
  onSelectMarker,
  onViewportChange,
}: HarvestMapInnerProps) {
  const mapRef = useRef<MapRef | null>(null);
  const containerWrapperRef = useRef<HTMLDivElement | null>(null);
  const [zoom, setZoom] = useState<number>(CENTRAL_JAVA_VIEW.minZoom);
  const [pinHoverId, setPinHoverId] = useState<string | null>(null);
  const [viewportBounds, setViewportBounds] = useState<MapViewportBounds>(
    DEFAULT_JAVA_VIEWPORT_BOUNDS,
  );
  // null sampai container terukur; Map baru dibuat setelahnya agar kanvas WebGL tidak blur.
  const [canvasDimensions, setCanvasDimensions] = useState<MapCanvasDimensions | null>(null);
  const [isMapRevealed, setIsMapRevealed] = useState<boolean>(false);
  const [isDesktopViewport, setIsDesktopViewport] = useState<boolean>(() =>
    typeof window !== "undefined" ? window.matchMedia("(min-width: 1024px)").matches : true,
  );
  const [isMapLoaded, setIsMapLoaded] = useState<boolean>(false);

  const lastHandledFocusNonceRef = useRef<number>(0);
  const lastHandledRegionNonceRef = useRef<number>(0);
  const lastFittedRouteIdRef = useRef<string | null>(null);

  useEffect(() => {
    const mediaQuery = window.matchMedia("(min-width: 1024px)");
    const handleChange = () => setIsDesktopViewport(mediaQuery.matches);
    handleChange();
    mediaQuery.addEventListener("change", handleChange);
    return () => mediaQuery.removeEventListener("change", handleChange);
  }, []);

  const syncViewportMetrics = useCallback(() => {
    const mapInstance = mapRef.current?.getMap();
    if (!mapInstance) {
      return;
    }

    const bounds = mapInstance.getBounds();
    const nextBounds: MapViewportBounds = {
      minLng: Number(bounds.getWest().toFixed(5)),
      minLat: Number(bounds.getSouth().toFixed(5)),
      maxLng: Number(bounds.getEast().toFixed(5)),
      maxLat: Number(bounds.getNorth().toFixed(5)),
    };
    setViewportBounds(nextBounds);
    onViewportChange?.(nextBounds);
  }, [onViewportChange]);

  // Ukur container (termasuk saat pindah tab Daftar -> Peta di mobile) lalu sesuaikan ukuran kanvas.
  // Ukuran 0 (tab tersembunyi) diabaikan agar Map yang sudah ada tidak dibongkar.
  useLayoutEffect(() => {
    const wrapper = containerWrapperRef.current;
    if (!wrapper) {
      return;
    }

    let rafId: number | null = null;
    const measure = () => {
      const { clientWidth: width, clientHeight: height } = wrapper;
      if (width <= 0 || height <= 0) {
        return;
      }
      setCanvasDimensions((prev) =>
        prev && prev.width === width && prev.height === height ? prev : { width, height },
      );
    };
    measure();

    const observer = new ResizeObserver(() => {
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
      }
      rafId = window.requestAnimationFrame(() => {
        measure();
        if (wrapper.clientWidth > 0 && wrapper.clientHeight > 0) {
          mapRef.current?.getMap().resize();
          syncViewportMetrics();
        }
      });
    });

    observer.observe(wrapper);
    return () => {
      observer.disconnect();
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
      }
    };
  }, [syncViewportMetrics]);

  // Cadangan bila event idle terlambat (jaringan lambat / tile gagal): tetap tampilkan peta.
  useEffect(() => {
    if (!isMapLoaded || isMapRevealed) {
      return;
    }
    const timer = window.setTimeout(() => setIsMapRevealed(true), 4000);
    return () => window.clearTimeout(timer);
  }, [isMapLoaded, isMapRevealed]);

  // Terbang halus ke daerah pilihan (tanpa mengunci maxBounds/minZoom agar user tetap bebas zoom out).
  useEffect(() => {
    const mapInstance = mapRef.current?.getMap();
    if (!isMapLoaded || !mapInstance || !regionFocusRequest) {
      return;
    }
    if (lastHandledRegionNonceRef.current === regionFocusRequest.nonce) {
      return;
    }
    lastHandledRegionNonceRef.current = regionFocusRequest.nonce;
    mapInstance.stop();

    if (regionFocusRequest.bounds) {
      const { minLng, minLat, maxLng, maxLat } = regionFocusRequest.bounds;
      mapInstance.fitBounds(
        [
          [minLng, minLat],
          [maxLng, maxLat],
        ],
        {
          padding: { top: 48, bottom: 48, left: 48, right: 48 },
          maxZoom: Math.min(MAP_ZOOM_LIMITS.max, Math.max(regionFocusRequest.zoom ?? 0, 12.5)),
          duration: 550,
          essential: true,
        },
      );
      return;
    }

    const targetZoom =
      regionFocusRequest.zoom ?? computeDefaultZoom(mapInstance.getContainer().clientHeight);
    mapInstance.flyTo({
      center: [regionFocusRequest.center.lng, regionFocusRequest.center.lat],
      zoom: Math.min(MAP_ZOOM_LIMITS.max, Math.max(MAP_ZOOM_LIMITS.min, targetZoom)),
      duration: 550,
      essential: true,
    });
  }, [isMapLoaded, regionFocusRequest]);

  // Fokus kamera ke marker tertentu (klik dari daftar kiri atau hasil pencarian tunggal).
  useEffect(() => {
    const mapInstance = mapRef.current?.getMap();
    if (!isMapLoaded || !mapInstance || !focusRequest) {
      return;
    }
    if (lastHandledFocusNonceRef.current === focusRequest.nonce) {
      return;
    }
    const targetMarker = markers.find((item) => item.id === focusRequest.markerId);
    if (!targetMarker) {
      return;
    }

    lastHandledFocusNonceRef.current = focusRequest.nonce;
    const currentZoom = mapInstance.getZoom();
    mapInstance.stop();
    mapInstance.flyTo({
      center: [targetMarker.coordinates.lng, targetMarker.coordinates.lat],
      zoom: Math.max(currentZoom, 12.5),
      duration: 500,
      essential: true,
    });
  }, [isMapLoaded, focusRequest, markers]);

  // Sesuaikan kamera peta (fitBounds) saat garis rute truk pickup terbentuk agar titik asal dan tujuan terlihat utuh.
  useEffect(() => {
    const mapInstance = mapRef.current?.getMap();
    if (!isMapLoaded || !activeRoute || !mapInstance) {
      if (!activeRoute) {
        lastFittedRouteIdRef.current = null;
      }
      return;
    }
    if (lastFittedRouteIdRef.current === activeRoute.routeId) {
      return;
    }

    const coords = activeRoute.geometry.coordinates;
    if (coords.length < 2) {
      return;
    }

    let minLng = coords[0][0];
    let maxLng = coords[0][0];
    let minLat = coords[0][1];
    let maxLat = coords[0][1];

    for (const [lng, lat] of coords) {
      if (lng < minLng) minLng = lng;
      if (lng > maxLng) maxLng = lng;
      if (lat < minLat) minLat = lat;
      if (lat > maxLat) maxLat = lat;
    }

    lastFittedRouteIdRef.current = activeRoute.routeId;
    mapInstance.stop();
    mapInstance.fitBounds(
      [
        [minLng, minLat],
        [maxLng, maxLat],
      ],
      {
        padding: { top: 76, bottom: 112, left: 64, right: 64 },
        maxZoom: 15,
        duration: 600,
        essential: true,
      },
    );
  }, [isMapLoaded, activeRoute]);

  const geoJsonData = useMemo(
    () => ({
      type: "FeatureCollection" as const,
      features: markers.map((marker) => ({
        type: "Feature" as const,
        geometry: {
          type: "Point" as const,
          coordinates: [marker.coordinates.lng, marker.coordinates.lat],
        },
        properties: {
          id: marker.id,
          bestGrade: marker.meta.bestGrade,
          activeLotCount: marker.meta.activeLotCount,
        },
      })),
    }),
    [markers],
  );

  const routeGeoJson = useMemo(() => {
    if (!activeRoute) {
      return null;
    }
    return {
      type: "Feature" as const,
      properties: {
        routeId: activeRoute.routeId,
      },
      geometry: {
        type: "LineString" as const,
        coordinates: activeRoute.geometry.coordinates.map(([lng, lat]) => [lng, lat]),
      },
    };
  }, [activeRoute]);

  function handleMoveEnd(event: ViewStateChangeEvent): void {
    setZoom(event.viewState.zoom);
    syncViewportMetrics();
  }

  async function handleMapClick(event: MapLayerMouseEvent): Promise<void> {
    const mapInstance = mapRef.current?.getMap();
    const clusterFeature = event.features?.find(
      (feature) => feature.layer.id === CLUSTER_CIRCLE_LAYER_ID,
    );

    if (clusterFeature && clusterFeature.properties && mapInstance) {
      const clusterId = Number(clusterFeature.properties.cluster_id);
      const source = mapInstance.getSource(CLUSTER_SOURCE_ID) as GeoJSONSource | undefined;
      if (source && Number.isFinite(clusterId)) {
        const nextZoom = await source.getClusterExpansionZoom(clusterId);
        if (clusterFeature.geometry.type === "Point") {
          const [lng, lat] = clusterFeature.geometry.coordinates;
          mapInstance.stop();
          mapInstance.flyTo({
            center: [lng, lat],
            zoom: Math.min(MAP_ZOOM_LIMITS.max, Math.max(nextZoom + 0.6, 10.5)),
            duration: 450,
            essential: true,
          });
        }
      }
      return;
    }

    const unclusteredFeature = event.features?.find(
      (feature) => feature.layer.id === CLUSTER_UNCLUSTERED_LAYER_ID,
    );
    if (unclusteredFeature && unclusteredFeature.properties && mapInstance) {
      const targetId = String(unclusteredFeature.properties.id ?? "");
      const foundMarker = markers.find((item) => item.id === targetId) ?? null;
      if (foundMarker) {
        onSelectMarker(foundMarker);
        mapInstance.stop();
        mapInstance.flyTo({
          center: [foundMarker.coordinates.lng, foundMarker.coordinates.lat],
          zoom: Math.max(mapInstance.getZoom(), 11.5),
          duration: 450,
          essential: true,
        });
      }
      return;
    }

    onSelectMarker(null);
  }

  const showClusterOnly = zoom < 9.5 && markers.length > 20 && !activeRoute;

  const activeSelectedMarker =
    selectedMarker ??
    (selectedMarkerId
      ? (markers.find((item) => item.id === selectedMarkerId) ?? null)
      : null);

  const rawTooltipId = showClusterOnly ? null : (pinHoverId ?? hoveredMarkerId);
  const tooltipId =
    rawTooltipId && rawTooltipId !== activeSelectedMarker?.id ? rawTooltipId : null;
  const tooltipMarker = tooltipId
    ? (markers.find((item) => item.id === tooltipId) ?? null)
    : null;

  const selectedPopupAnchor = activeSelectedMarker && canvasDimensions
    ? resolveSidePopupAnchor(
        activeSelectedMarker.coordinates,
        viewportBounds,
        canvasDimensions,
      )
    : "left";

  return (
    <div ref={containerWrapperRef} className="relative w-full h-full">
      {!isMapRevealed ? (
        <MapSkeleton className="absolute inset-0 z-10 h-full rounded-none border-0" />
      ) : null}
      {canvasDimensions ? (
      <Map
        ref={mapRef}
        initialViewState={{
          longitude: CENTRAL_JAVA_VIEW.center.lng,
          latitude: CENTRAL_JAVA_VIEW.center.lat,
          zoom: computeDefaultZoom(canvasDimensions.height),
        }}
        maxBounds={STATIC_INDONESIA_MAX_BOUNDS}
        minZoom={computeIndonesiaMinZoom(canvasDimensions.width, canvasDimensions.height)}
        maxZoom={MAP_ZOOM_LIMITS.max}
        renderWorldCopies={false}
        dragRotate={false}
        pitchWithRotate={false}
        touchPitch={false}
        fadeDuration={0}
        maxTileCacheSize={128}
        mapStyle={MAP_STYLE}
        interactiveLayerIds={
          showClusterOnly ? [CLUSTER_CIRCLE_LAYER_ID, CLUSTER_UNCLUSTERED_LAYER_ID] : []
        }
        onClick={handleMapClick}
        onMoveEnd={handleMoveEnd}
        onLoad={(event) => {
          setIsMapLoaded(true);
          setZoom(event.target.getZoom());
          syncViewportMetrics();
        }}
        onIdle={() => setIsMapRevealed(true)}
        style={{ width: "100%", height: "100%" }}
      >
        <NavigationControl position="top-right" showCompass={false} />

        {/* Pickup Truck Road Polyline Layer */}
        {routeGeoJson ? (
          <Source id={ROUTE_SOURCE_ID} type="geojson" data={routeGeoJson}>
            <Layer
              id={ROUTE_CASING_LAYER_ID}
              type="line"
              layout={{
                "line-cap": "round",
                "line-join": "round",
              }}
              paint={{
                "line-color": "#014F2F",
                "line-width": 8.5,
                "line-opacity": 0.92,
              }}
            />
            <Layer
              id={ROUTE_LINE_LAYER_ID}
              type="line"
              layout={{
                "line-cap": "round",
                "line-join": "round",
              }}
              paint={{
                "line-color": "#65AF3E",
                "line-width": 4.5,
              }}
            />
          </Source>
        ) : null}

        {showClusterOnly ? (
          <Source
            id={CLUSTER_SOURCE_ID}
            type="geojson"
            data={geoJsonData}
            cluster
            clusterMaxZoom={MAP_CLUSTER_CONFIG.clusterMaxZoom}
            clusterRadius={MAP_CLUSTER_CONFIG.clusterRadius}
          >
            <Layer
              id={CLUSTER_CIRCLE_LAYER_ID}
              type="circle"
              filter={["has", "point_count"]}
              paint={{
                "circle-color": "#014F2F",
                "circle-radius": ["step", ["get", "point_count"], 18, 10, 22, 30, 28],
                "circle-stroke-width": 2.5,
                "circle-stroke-color": "#FEFEFE",
              }}
            />
            <Layer
              id={CLUSTER_COUNT_LAYER_ID}
              type="symbol"
              filter={["has", "point_count"]}
              layout={{
                "text-field": "{point_count_abbreviated}",
                "text-size": 12,
                "text-font": ["Noto Sans Bold"],
              }}
              paint={{
                "text-color": "#FEFEFE",
              }}
            />
            <Layer
              id={CLUSTER_UNCLUSTERED_LAYER_ID}
              type="circle"
              filter={["!", ["has", "point_count"]]}
              paint={{
                "circle-color": "#65AF3E",
                "circle-radius": 8,
                "circle-stroke-width": 2,
                "circle-stroke-color": "#FEFEFE",
              }}
            />
          </Source>
        ) : (
          markers.map((marker) => (
            <Marker
              key={marker.id}
              longitude={marker.coordinates.lng}
              latitude={marker.coordinates.lat}
              anchor="center"
            >
              <SellerMarkerPin
                grade={marker.meta.bestGrade}
                activeLotCount={marker.meta.activeLotCount}
                hasFreshLot={marker.meta.hasFreshLot}
                isSelected={
                  selectedMarkerId === marker.id || activeRoute?.locationId === marker.id
                }
                isHighlighted={hoveredMarkerId === marker.id}
                sellerName={marker.meta.sellerName}
                onClick={() => onSelectMarker(marker)}
                onHoverChange={(hovered) =>
                  setPinHoverId((current) =>
                    hovered ? marker.id : current === marker.id ? null : current,
                  )
                }
              />
            </Marker>
          ))
        )}

        {isDesktopViewport && activeSelectedMarker && renderSelectedPopup ? (
          <Popup
            longitude={activeSelectedMarker.coordinates.lng}
            latitude={activeSelectedMarker.coordinates.lat}
            anchor={selectedPopupAnchor}
            offset={28}
            closeButton={false}
            closeOnClick={false}
            focusAfterOpen={false}
            maxWidth="360px"
            className="sintas-lot-popup"
          >
            {renderSelectedPopup(activeSelectedMarker)}
          </Popup>
        ) : null}

        {isDesktopViewport && tooltipMarker ? (
          <Popup
            longitude={tooltipMarker.coordinates.lng}
            latitude={tooltipMarker.coordinates.lat}
            anchor="bottom"
            offset={26}
            closeButton={false}
            closeOnClick={false}
            focusAfterOpen={false}
            maxWidth="240px"
            className="pointer-events-none"
          >
            <div className="space-y-0.5 text-xs text-[#072E1B]" data-testid="seller-marker-tooltip">
              <p className="font-semibold leading-snug">{tooltipMarker.meta.sellerName}</p>
              <p className="text-[#355242]">
                Grade {tooltipMarker.meta.bestGrade} · {GRADES[tooltipMarker.meta.bestGrade].label}
              </p>
              <p className="text-[#355242]">
                {tooltipMarker.meta.activeLotCount} lot aktif · mulai{" "}
                {formatRupiah(tooltipMarker.meta.minPricePerKg)}/kg
              </p>
            </div>
          </Popup>
        ) : null}

        {/* Destination / Device GPS Marker */}
        {activeRoute ? (
          <Marker
            longitude={activeRoute.destination.lng}
            latitude={activeRoute.destination.lat}
            anchor="bottom"
          >
            <div className="flex flex-col items-center pointer-events-none">
              <span className="mb-1 rounded-md border border-[#C4DEC9] bg-[#FEFEFE] px-2 py-0.5 font-mono text-[10px] font-bold text-[#072E1B] shadow-soft whitespace-nowrap">
                Tujuan Pickup Anda
              </span>
              <span
                aria-label="Titik alamat tujuan truk pickup Anda"
                className="size-9 rounded-full bg-[#072E1B] text-[#FEFEFE] border-2 border-[#FEFEFE] shadow-md ring-4 ring-[#65AF3E]/35 inline-flex items-center justify-center"
              >
                <Truck size={16} aria-hidden="true" />
              </span>
            </div>
          </Marker>
        ) : userCoords ? (
          <Marker longitude={userCoords.lng} latitude={userCoords.lat} anchor="center">
            <div
              aria-label="Lokasi perangkat Anda saat ini"
              className="size-4 rounded-full bg-sky-600 border-2 border-white shadow-md ring-4 ring-sky-500/25"
            />
          </Marker>
        ) : null}
      </Map>
      ) : null}
    </div>
  );
}

/**
 * @file HarvestMapInner Component - Client-only MapLibre GL canvas rendering seller markers, GeoJSON clusters, side-anchored lot popup, and pickup truck route polyline.
 */

"use client";

import "maplibre-gl/dist/maplibre-gl.css";

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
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
import { SellerMarkerPin } from "@/components/map/SellerMarkerPin";
import { GRADES } from "@/constants/grades";
import {
  DEFAULT_MAP_CENTER,
  DEFAULT_SEMARANG_VIEWPORT_BOUNDS,
  DEVICE_LOCK_HALF_SPAN_DEG,
  INDONESIA_COORDINATE_BOUNDS,
  RADIUS_LOCK_MARGIN,
  DEVICE_FOCUS_ZOOM,
  MAP_CLUSTER_CONFIG,
  MAP_ZOOM_LIMITS,
  MAP_STYLE,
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
  readonly zoom: number;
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
  readonly radiusKm?: number | null;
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
const ROUTE_SOURCE_ID = "sintas-pickup-route-source";
const ROUTE_CASING_LAYER_ID = "sintas-pickup-route-casing";
const ROUTE_LINE_LAYER_ID = "sintas-pickup-route-line";

ensureMapLibreWorker();

type LngLatBoundsTuple = [number, number, number, number];

function clampToIndonesiaBounds([minLng, minLat, maxLng, maxLat]: LngLatBoundsTuple): LngLatBoundsTuple {
  return [
    Math.max(INDONESIA_COORDINATE_BOUNDS.minLng, minLng),
    Math.max(INDONESIA_COORDINATE_BOUNDS.minLat, minLat),
    Math.min(INDONESIA_COORDINATE_BOUNDS.maxLng, maxLng),
    Math.min(INDONESIA_COORDINATE_BOUNDS.maxLat, maxLat),
  ];
}

function isPointInsideBounds(point: GeoCoordinates, bounds: MapViewportBounds): boolean {
  return (
    point.lng >= bounds.minLng &&
    point.lng <= bounds.maxLng &&
    point.lat >= bounds.minLat &&
    point.lat <= bounds.maxLat
  );
}

// Zoom terjauh agar viewport tidak pernah lebih besar daripada maxBounds (mencegah peta terpental saat zoom out).
function computeCoverZoom(
  [minLng, minLat, maxLng, maxLat]: LngLatBoundsTuple,
  width: number,
  height: number,
): number {
  const safeWidth = Math.max(240, width);
  const safeHeight = Math.max(240, height);
  const lngSpan = Math.max(0.01, maxLng - minLng);
  const mercY = (lat: number) => Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360));
  const mercSpan = Math.max(0.0001, mercY(maxLat) - mercY(minLat));
  const zoomX = Math.log2((safeWidth * 360) / (512 * lngSpan));
  const zoomY = Math.log2((safeHeight * 2 * Math.PI) / (512 * mercSpan));
  return Math.min(MAP_ZOOM_LIMITS.max - 1, Math.max(MAP_ZOOM_LIMITS.min, zoomX, zoomY) + 0.12);
}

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
  radiusKm = null,
  onSelectMarker,
  onViewportChange,
}: HarvestMapInnerProps) {
  const mapRef = useRef<MapRef | null>(null);
  const [zoom, setZoom] = useState<number>(DEFAULT_MAP_CENTER.zoom);
  const [pinHoverId, setPinHoverId] = useState<string | null>(null);
  const [viewportBounds, setViewportBounds] = useState<MapViewportBounds>(
    DEFAULT_SEMARANG_VIEWPORT_BOUNDS,
  );
  const [canvasDimensions, setCanvasDimensions] = useState<MapCanvasDimensions>({
    width: 1024,
    height: 680,
  });
  const [isDesktopViewport, setIsDesktopViewport] = useState<boolean>(() =>
    typeof window !== "undefined" ? window.matchMedia("(min-width: 1024px)").matches : true,
  );
  const lastHandledFocusNonceRef = useRef<number>(0);

  useEffect(() => {
    const mediaQuery = window.matchMedia("(min-width: 1024px)");
    const handleChange = () => setIsDesktopViewport(mediaQuery.matches);
    handleChange();
    mediaQuery.addEventListener("change", handleChange);
    return () => mediaQuery.removeEventListener("change", handleChange);
  }, []);
  const lastFittedRouteIdRef = useRef<string | null>(null);
  const [isMapLoaded, setIsMapLoaded] = useState<boolean>(false);
  const [appliedMinZoom, setAppliedMinZoom] = useState<number>(MAP_ZOOM_LIMITS.min);
  const isTransitioningLockRef = useRef<boolean>(false);

  // Kunci area geser peta. Urutan: radius jarak dari lokasi perangkat (dropdown "Jarak"),
  // batas wilayah kabupaten/kota yang dipilih, sekitar lokasi perangkat (jika di luar Semarang Raya),
  // lalu koridor layanan default (Semarang Raya). Jika ada rute pickup aktif, kotak diperluas secukupnya.
  const isRadiusLock = userCoords !== null && radiusKm !== null;
  const hasExplicitRegion = regionFocusRequest?.bounds != null;
  const lockCenter = isRadiusLock
    ? userCoords
    : hasExplicitRegion
      ? regionFocusRequest.center
      : (regionFocusRequest?.center ?? userCoords ?? DEFAULT_MAP_CENTER);

  const maxBounds = useMemo<LngLatBoundsTuple>(() => {
    let base: LngLatBoundsTuple;

    if (isRadiusLock) {
      // Margin 1.6x agar lingkaran radius tetap terlihat utuh pada sisi layar yang lebih pendek.
      const halfLat = (radiusKm * RADIUS_LOCK_MARGIN) / 111;
      const halfLng = halfLat / Math.cos((userCoords.lat * Math.PI) / 180);
      const rawMaxLat = userCoords.lat + halfLat;
      const cappedMaxLat = isPointInsideBounds(userCoords, DEFAULT_SEMARANG_VIEWPORT_BOUNDS)
        ? Math.min(rawMaxLat, DEFAULT_SEMARANG_VIEWPORT_BOUNDS.maxLat)
        : rawMaxLat;
      base = clampToIndonesiaBounds([
        userCoords.lng - halfLng,
        userCoords.lat - halfLat,
        userCoords.lng + halfLng,
        cappedMaxLat,
      ]);
    } else if (regionFocusRequest?.bounds) {
      const b = regionFocusRequest.bounds;
      base = clampToIndonesiaBounds([b.minLng, b.minLat, b.maxLng, b.maxLat]);
    } else if (
      userCoords &&
      !isPointInsideBounds(userCoords, DEFAULT_SEMARANG_VIEWPORT_BOUNDS)
    ) {
      base = clampToIndonesiaBounds([
        userCoords.lng - DEVICE_LOCK_HALF_SPAN_DEG,
        userCoords.lat - DEVICE_LOCK_HALF_SPAN_DEG,
        userCoords.lng + DEVICE_LOCK_HALF_SPAN_DEG,
        userCoords.lat + DEVICE_LOCK_HALF_SPAN_DEG,
      ]);
    } else {
      base = [
        DEFAULT_SEMARANG_VIEWPORT_BOUNDS.minLng,
        DEFAULT_SEMARANG_VIEWPORT_BOUNDS.minLat,
        DEFAULT_SEMARANG_VIEWPORT_BOUNDS.maxLng,
        DEFAULT_SEMARANG_VIEWPORT_BOUNDS.maxLat,
      ];
    }

    if (activeRoute && activeRoute.geometry.coordinates.length >= 2) {
      let [minLng, minLat, maxLng, maxLat] = base;
      for (const [lng, lat] of activeRoute.geometry.coordinates) {
        if (lng - 0.04 < minLng) minLng = lng - 0.04;
        if (lng + 0.04 > maxLng) maxLng = lng + 0.04;
        if (lat - 0.04 < minLat) minLat = lat - 0.04;
        if (lat + 0.04 > maxLat) maxLat = lat + 0.04;
      }
      return clampToIndonesiaBounds([minLng, minLat, maxLng, maxLat]);
    }

    return base;
  }, [isRadiusLock, radiusKm, userCoords, regionFocusRequest, activeRoute]);

  const maxBoundsKey = maxBounds.join(",");

  const coverZoom = useCallback((): number => {
    const container = mapRef.current?.getMap().getContainer();
    const width = container?.clientWidth || canvasDimensions.width;
    const height = container?.clientHeight || canvasDimensions.height;
    return computeCoverZoom(maxBounds, width, height);
  }, [maxBounds, canvasDimensions]);

  // Pindah kunci tanpa "terpental": hentikan animasi sebelumnya, lepas kunci lama, animasikan kamera
  // ke pusat kunci baru, pastikan kamera berada di dalam kotak, lalu kunci maxBounds + minZoom secara
  // sinkron dengan prop React agar re-render tidak pernah mereset minZoom kembali ke 7.
  const syncViewportMetricsRef = useRef<() => void>(() => {});
  const lastLockNonceRef = useRef<number>(0);
  const hasLockedOnUserRef = useRef<boolean>(false);
  const regionNonce = regionFocusRequest?.nonce ?? 0;
  useEffect(() => {
    const map = mapRef.current?.getMap();
    if (!isMapLoaded || !map) {
      return;
    }

    const minZoom = coverZoom();
    const isNewRegion = !isRadiusLock && regionNonce !== lastLockNonceRef.current && regionFocusRequest;
    lastLockNonceRef.current = regionNonce;
    const isFirstUserLock =
      userCoords !== null && !hasLockedOnUserRef.current && !hasExplicitRegion;
    if (userCoords) {
      hasLockedOnUserRef.current = true;
    }

    const currentZoom = map.getZoom();
    const targetZoom = isRadiusLock
      ? minZoom
      : isNewRegion
        ? regionFocusRequest.zoom
        : isFirstUserLock
          ? Math.max(currentZoom, DEVICE_FOCUS_ZOOM)
          : currentZoom;

    let cancelled = false;
    let applied = false;
    let fallbackTimer: number | null = null;

    const applyLock = () => {
      if (cancelled || applied) {
        return;
      }
      applied = true;
      if (fallbackTimer !== null) {
        window.clearTimeout(fallbackTimer);
        fallbackTimer = null;
      }
      map.off("moveend", applyLock);

      const [minLng, minLat, maxLng, maxLat] = maxBounds;
      const currentCenter = map.getCenter();
      const clampedLng = Math.min(maxLng, Math.max(minLng, currentCenter.lng));
      const clampedLat = Math.min(maxLat, Math.max(minLat, currentCenter.lat));
      const clampedZoom = Math.max(map.getZoom(), minZoom);

      if (
        clampedLng !== currentCenter.lng ||
        clampedLat !== currentCenter.lat ||
        clampedZoom !== map.getZoom()
      ) {
        map.jumpTo({
          center: [clampedLng, clampedLat],
          zoom: clampedZoom,
        });
      }

      map.setMinZoom(minZoom);
      map.setMaxBounds(maxBounds);
      setAppliedMinZoom(minZoom);
      setZoom(map.getZoom());
      isTransitioningLockRef.current = false;
      syncViewportMetricsRef.current();
    };

    const needsCameraMove =
      isRadiusLock ||
      Boolean(isNewRegion) ||
      isFirstUserLock ||
      currentZoom < minZoom ||
      !isPointInsideBounds(
        { lng: map.getCenter().lng, lat: map.getCenter().lat },
        {
          minLng: maxBounds[0],
          minLat: maxBounds[1],
          maxLng: maxBounds[2],
          maxLat: maxBounds[3],
        },
      );

    if (!needsCameraMove) {
      applyLock();
      return () => {
        cancelled = true;
      };
    }

    isTransitioningLockRef.current = true;
    map.stop();
    map.setMaxBounds(null);
    map.setMinZoom(MAP_ZOOM_LIMITS.min);
    setAppliedMinZoom(MAP_ZOOM_LIMITS.min);
    map.once("moveend", applyLock);
    fallbackTimer = window.setTimeout(applyLock, 650);
    map.easeTo({
      center: [lockCenter.lng, lockCenter.lat],
      zoom: Math.max(targetZoom, minZoom),
      duration: 450,
    });
    if (!map.isMoving()) {
      applyLock();
    }

    return () => {
      cancelled = true;
      if (fallbackTimer !== null) {
        window.clearTimeout(fallbackTimer);
      }
      map.off("moveend", applyLock);
    };
    // Sengaja hanya bereaksi pada perubahan kotak kunci / permintaan wilayah baru / peta siap.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isMapLoaded, maxBoundsKey, regionNonce]);

  // Ukuran kanvas berubah (resize/rotasi): perbarui batas zoom agar viewport tetap muat di kotak.
  useEffect(() => {
    const map = mapRef.current?.getMap();
    if (!isMapLoaded || !map || isTransitioningLockRef.current) {
      return;
    }
    const nextMinZoom = coverZoom();
    map.setMinZoom(nextMinZoom);
    setAppliedMinZoom(nextMinZoom);
    if (map.getZoom() < nextMinZoom) {
      map.setZoom(nextMinZoom);
    }
  }, [isMapLoaded, coverZoom]);

  useEffect(() => {
    if (!focusRequest || !mapRef.current) {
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
    const currentZoom = mapRef.current.getZoom();
    mapRef.current.flyTo({
      center: [targetMarker.coordinates.lng, targetMarker.coordinates.lat],
      zoom: Math.max(currentZoom, 12.5),
      duration: 500,
    });
  }, [focusRequest, markers]);

  // Sesuaikan kamera peta (fitBounds) secara otomatis saat garis rute truk pickup baru terbentuk
  // agar titik petani, jalur jalan raya, dan alamat perangkat pengguna terlihat utuh.
  useEffect(() => {
    if (!activeRoute || !mapRef.current) {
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
    mapRef.current.fitBounds(
      [
        [minLng, minLat],
        [maxLng, maxLat],
      ],
      {
        padding: { top: 76, bottom: 112, left: 64, right: 64 },
        maxZoom: 15,
        duration: 650,
      },
    );
  }, [activeRoute]);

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

  const syncViewportMetrics = useCallback(() => {
    const mapInstance = mapRef.current?.getMap();
    if (!mapInstance) {
      return;
    }

    const container = mapInstance.getContainer();
    setCanvasDimensions((prev) =>
      prev.width === container.clientWidth && prev.height === container.clientHeight
        ? prev
        : { width: container.clientWidth, height: container.clientHeight },
    );

    const bounds = mapInstance.getBounds();
    const nextBounds: MapViewportBounds = {
      minLng: Number(bounds.getWest().toFixed(5)),
      minLat: Number(bounds.getSouth().toFixed(5)),
      maxLng: Number(bounds.getEast().toFixed(5)),
      maxLat: Number(bounds.getNorth().toFixed(5)),
    };
    setViewportBounds(nextBounds);
    if (!isTransitioningLockRef.current) {
      onViewportChange?.(nextBounds);
    }
  }, [onViewportChange]);

  useEffect(() => {
    syncViewportMetricsRef.current = syncViewportMetrics;
  }, [syncViewportMetrics]);

  function handleMoveEnd(event: ViewStateChangeEvent): void {
    setZoom(event.viewState.zoom);
    syncViewportMetrics();
  }

  async function handleMapClick(event: MapLayerMouseEvent): Promise<void> {
    const clusterFeature = event.features?.find(
      (feature) => feature.layer.id === CLUSTER_CIRCLE_LAYER_ID,
    );

    if (clusterFeature && clusterFeature.properties && mapRef.current) {
      const clusterId = Number(clusterFeature.properties.cluster_id);
      const source = mapRef.current.getMap().getSource(CLUSTER_SOURCE_ID) as
        | GeoJSONSource
        | undefined;
      if (source && Number.isFinite(clusterId)) {
        const nextZoom = await source.getClusterExpansionZoom(clusterId);
        if (clusterFeature.geometry.type === "Point") {
          const [lng, lat] = clusterFeature.geometry.coordinates;
          mapRef.current.flyTo({
            center: [lng, lat],
            zoom: Math.min(MAP_ZOOM_LIMITS.max, nextZoom + 0.5),
            duration: 450,
          });
        }
      }
      return;
    }

    onSelectMarker(null);
  }

  const showClusterOnly = zoom < 10.5 && markers.length > 30 && !activeRoute;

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

  const selectedPopupAnchor = activeSelectedMarker
    ? resolveSidePopupAnchor(
        activeSelectedMarker.coordinates,
        viewportBounds,
        canvasDimensions,
      )
    : "left";

  return (
    <Map
      ref={mapRef}
      initialViewState={{
        longitude: userCoords?.lng ?? DEFAULT_MAP_CENTER.lng,
        latitude: userCoords?.lat ?? DEFAULT_MAP_CENTER.lat,
        zoom: userCoords ? DEVICE_FOCUS_ZOOM : DEFAULT_MAP_CENTER.zoom,
      }}
      minZoom={appliedMinZoom}
      maxZoom={MAP_ZOOM_LIMITS.max}
      renderWorldCopies={false}
      dragRotate={false}
      pitchWithRotate={false}
      touchPitch={false}
      fadeDuration={0}
      maxTileCacheSize={64}
      mapStyle={MAP_STYLE}
      interactiveLayerIds={showClusterOnly ? [CLUSTER_CIRCLE_LAYER_ID] : []}
      onClick={handleMapClick}
      onMoveEnd={handleMoveEnd}
      onResize={syncViewportMetrics}
      onLoad={() => {
        setIsMapLoaded(true);
        syncViewportMetrics();
      }}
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
              "circle-stroke-width": 2,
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
  );
}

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
  MAP_CLUSTER_CONFIG,
  MAP_ZOOM_LIMITS,
  OPENFREEMAP_POSITRON_STYLE,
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
const ROUTE_SOURCE_ID = "sintas-pickup-route-source";
const ROUTE_CASING_LAYER_ID = "sintas-pickup-route-casing";
const ROUTE_LINE_LAYER_ID = "sintas-pickup-route-line";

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
  const lastHandledRegionNonceRef = useRef<number>(0);
  const lastFittedRouteIdRef = useRef<string | null>(null);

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

  useEffect(() => {
    if (!regionFocusRequest || !mapRef.current) {
      return;
    }
    if (lastHandledRegionNonceRef.current === regionFocusRequest.nonce) {
      return;
    }
    lastHandledRegionNonceRef.current = regionFocusRequest.nonce;
    mapRef.current.flyTo({
      center: [regionFocusRequest.center.lng, regionFocusRequest.center.lat],
      zoom: regionFocusRequest.zoom,
      duration: 600,
    });
  }, [regionFocusRequest]);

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
    onViewportChange?.(nextBounds);
  }, [onViewportChange]);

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
        zoom: DEFAULT_MAP_CENTER.zoom,
      }}
      minZoom={MAP_ZOOM_LIMITS.min}
      maxZoom={MAP_ZOOM_LIMITS.max}
      mapStyle={OPENFREEMAP_POSITRON_STYLE}
      interactiveLayerIds={showClusterOnly ? [CLUSTER_CIRCLE_LAYER_ID] : []}
      onClick={handleMapClick}
      onMoveEnd={handleMoveEnd}
      onResize={syncViewportMetrics}
      onLoad={syncViewportMetrics}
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
              "text-font": ["Open Sans Bold", "Arial Unicode MS Bold"],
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

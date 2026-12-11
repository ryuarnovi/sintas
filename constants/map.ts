/**
 * @file Map & Geospatial Constants - Default Semarang viewport, OpenFreeMap basemap style, clustering config, Indonesia bounds, and default map filters.
 */

import type { StyleSpecification } from "maplibre-gl";
import type { GeoCoordinates, LotMapFilter, MapViewportBounds } from "@/types/map";

// shortcut: raster tiles minimalis via Esri World Light Gray Canvas (tanpa API key, ~8 KB/tile, 6x lebih ringan dari OSM); upgrade ke PMTiles/provider berbayar jika trafik tinggi.
export const MAP_STYLE: StyleSpecification = {
  version: 8,
  glyphs: "https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf",
  sources: {
    "esri-light-gray-base": {
      type: "raster",
      tiles: [
        "https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}",
      ],
      tileSize: 256,
      maxzoom: 16,
      attribution: "Tiles &copy; Esri",
    },
    "esri-light-gray-labels": {
      type: "raster",
      tiles: [
        "https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Reference/MapServer/tile/{z}/{y}/{x}",
      ],
      tileSize: 256,
      maxzoom: 16,
    },
  },
  layers: [
    {
      id: "esri-light-gray-base-layer",
      type: "raster",
      source: "esri-light-gray-base",
      minzoom: 0,
      maxzoom: 18,
    },
    {
      id: "esri-light-gray-labels-layer",
      type: "raster",
      source: "esri-light-gray-labels",
      minzoom: 0,
      maxzoom: 18,
    },
  ],
};

export const DEFAULT_MAP_CENTER = {
  lng: 110.38,
  lat: -7.16,
  zoom: 11,
} as const satisfies GeoCoordinates & { readonly zoom: number };

export const MAP_ZOOM_LIMITS = {
  min: 7,
  max: 16,
} as const;

export const MAP_CLUSTER_CONFIG = {
  clusterMaxZoom: 13,
  clusterRadius: 48,
} as const;

export const MAP_VIEWPORT_DEBOUNCE_MS = 450 as const;

// Interval polling ulang titik penjual & lot petani (cadangan bila realtime terputus/terlewat).
export const MAP_REFRESH_INTERVAL_MS = 60_000 as const;

export const FRESH_LOT_HIGHLIGHT_HOURS = 6 as const;

export const INDONESIA_COORDINATE_BOUNDS = {
  minLng: 95,
  maxLng: 141,
  minLat: -11,
  maxLat: 6,
} as const satisfies MapViewportBounds;

// Batas koridor daratan Semarang Raya (berhenti tepat di garis pantai -6.95 agar tidak bisa masuk ke Laut Jawa kosong).
export const DEFAULT_SEMARANG_VIEWPORT_BOUNDS = {
  minLng: 110.05,
  minLat: -7.48,
  maxLng: 110.68,
  maxLat: -6.95,
} as const satisfies MapViewportBounds;

export const MAP_RADIUS_KM_OPTIONS = [5, 10, 25, 50, 100] as const;

// Setengah lebar kotak kunci peta di sekitar lokasi perangkat (~0.9° ≈ 100 km, sama dengan radius filter terbesar).
export const DEVICE_LOCK_HALF_SPAN_DEG = 0.9 as const;

// Kotak kunci saat filter radius aktif = radius x margin ini (menampung rasio layar s.d. ~1.6).
export const RADIUS_LOCK_MARGIN = 1.6 as const;

// Zoom saat terpusat ke lokasi perangkat: jalan, bangunan, dan nama desa mulai tampil di ~13.
export const DEVICE_FOCUS_ZOOM = 13 as const;

export interface RegencyViewportPreset {
  readonly label: string;
  readonly center: GeoCoordinates;
  readonly zoom: number;
  readonly bounds: MapViewportBounds;
}

export const MAP_REGENCY_OPTIONS: readonly RegencyViewportPreset[] = [
  {
    label: "Kota Semarang",
    center: { lng: 110.4, lat: -7.02 },
    zoom: 12,
    bounds: {
      minLng: 110.24,
      minLat: -7.14,
      maxLng: 110.54,
      maxLat: -6.955,
    },
  },
  {
    label: "Kab. Semarang",
    center: { lng: 110.42, lat: -7.24 },
    zoom: 11.5,
    bounds: {
      minLng: 110.24,
      minLat: -7.48,
      maxLng: 110.64,
      maxLat: -7.08,
    },
  },
  {
    label: "Kab. Kendal",
    center: { lng: 110.22, lat: -7.05 },
    zoom: 11.8,
    bounds: {
      minLng: 110.05,
      minLat: -7.22,
      maxLng: 110.36,
      maxLat: -6.955,
    },
  },
  {
    label: "Kab. Demak",
    center: { lng: 110.53, lat: -7.0 },
    zoom: 12,
    bounds: {
      minLng: 110.44,
      minLat: -7.1,
      maxLng: 110.68,
      maxLat: -6.945,
    },
  },
  {
    label: "Kota Salatiga",
    center: { lng: 110.5, lat: -7.33 },
    zoom: 12.5,
    bounds: {
      minLng: 110.42,
      minLat: -7.4,
      maxLng: 110.58,
      maxLat: -7.26,
    },
  },
] as const;

export const DEFAULT_MAP_FILTER = {
  commodities: [],
  grades: [],
  segment: null,
  radiusKm: null,
  minPrice: null,
  maxPrice: null,
  view: "map",
} as const satisfies LotMapFilter;

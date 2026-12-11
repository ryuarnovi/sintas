/**
 * @file Map & Geospatial Constants - Default Semarang viewport, OpenFreeMap basemap style, clustering config, Indonesia bounds, and default map filters.
 */

import type { StyleSpecification } from "maplibre-gl";
import type { GeoCoordinates, LotMapFilter, MapViewportBounds } from "@/types/map";

// shortcut: raster tiles via public CartoDB CDN (ringan tanpa decode vector PBF/shader berat); upgrade ke PMTiles/provider berbayar jika trafik tinggi.
export const MAP_STYLE: StyleSpecification = {
  version: 8,
  glyphs: "https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf",
  sources: {
    "carto-voyager": {
      type: "raster",
      tiles: [
        "https://a.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}.png",
        "https://b.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}.png",
        "https://c.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}.png",
        "https://d.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}.png",
      ],
      tileSize: 256,
      maxzoom: 19,
      attribution: "&copy; OpenStreetMap &copy; CARTO",
    },
  },
  layers: [
    {
      id: "carto-voyager-layer",
      type: "raster",
      source: "carto-voyager",
      minzoom: 0,
      maxzoom: 20,
    },
  ],
};

export const DEFAULT_MAP_CENTER = {
  lng: 110.4203,
  lat: -7.0051,
  zoom: 11,
} as const satisfies GeoCoordinates & { readonly zoom: number };

export const MAP_ZOOM_LIMITS = {
  min: 7,
  max: 18,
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

export const DEFAULT_SEMARANG_VIEWPORT_BOUNDS = {
  minLng: 109.85,
  minLat: -7.52,
  maxLng: 110.88,
  maxLat: -6.68,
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
    center: { lng: 110.4203, lat: -6.9932 },
    zoom: 12,
    bounds: {
      minLng: 110.22,
      minLat: -7.15,
      maxLng: 110.55,
      maxLat: -6.9,
    },
  },
  {
    label: "Kab. Semarang",
    center: { lng: 110.3917, lat: -7.2072 },
    zoom: 11.4,
    bounds: {
      minLng: 110.18,
      minLat: -7.52,
      maxLng: 110.68,
      maxLat: -7.05,
    },
  },
  {
    label: "Kab. Kendal",
    center: { lng: 110.2038, lat: -6.9765 },
    zoom: 11.5,
    bounds: {
      minLng: 109.85,
      minLat: -7.26,
      maxLng: 110.36,
      maxLat: -6.83,
    },
  },
  {
    label: "Kab. Demak",
    center: { lng: 110.6382, lat: -6.8946 },
    zoom: 11.5,
    bounds: {
      minLng: 110.42,
      minLat: -7.16,
      maxLng: 110.88,
      maxLat: -6.68,
    },
  },
  {
    label: "Kota Salatiga",
    center: { lng: 110.4998, lat: -7.3305 },
    zoom: 12.5,
    bounds: {
      minLng: 110.38,
      minLat: -7.43,
      maxLng: 110.62,
      maxLat: -7.23,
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

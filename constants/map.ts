/**
 * @file Map & Geospatial Constants - Default Semarang viewport, OpenFreeMap basemap style, clustering config, Indonesia bounds, and default map filters.
 */

import type { StyleSpecification } from "maplibre-gl";
import type { GeoCoordinates, LotMapFilter, MapViewportBounds } from "@/types/map";

// shortcut: minimal 10-layer inline vector style via OpenFreeMap (tanpa API key, tajam di layar Retina, tanpa gedung/POI berat); upgrade ke PMTiles self-hosted jika butuh SLA mandiri.
export const MAP_STYLE: StyleSpecification = {
  version: 8,
  glyphs: "https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf",
  sources: {
    openmaptiles: {
      type: "vector",
      url: "https://tiles.openfreemap.org/planet",
    },
  },
  layers: [
    {
      id: "background",
      type: "background",
      paint: {
        "background-color": "#F3F5F3",
      },
    },
    {
      id: "water",
      type: "fill",
      source: "openmaptiles",
      "source-layer": "water",
      paint: {
        "fill-color": "#CFE2EE",
      },
    },
    {
      id: "waterway",
      type: "line",
      source: "openmaptiles",
      "source-layer": "waterway",
      minzoom: 11,
      paint: {
        "line-color": "#C5DCEB",
        "line-width": ["interpolate", ["linear"], ["zoom"], 11, 0.7, 15, 2],
      },
    },
    {
      id: "road-minor",
      type: "line",
      source: "openmaptiles",
      "source-layer": "transportation",
      minzoom: 12,
      filter: ["in", ["get", "class"], ["literal", ["minor", "service", "track"]]],
      layout: {
        "line-cap": "round",
        "line-join": "round",
      },
      paint: {
        "line-color": "#FFFFFF",
        "line-width": ["interpolate", ["linear"], ["zoom"], 12, 0.6, 14, 1.8, 16, 4.2],
      },
    },
    {
      id: "road-secondary-casing",
      type: "line",
      source: "openmaptiles",
      "source-layer": "transportation",
      minzoom: 10,
      filter: ["in", ["get", "class"], ["literal", ["secondary", "tertiary"]]],
      layout: {
        "line-cap": "round",
        "line-join": "round",
      },
      paint: {
        "line-color": "#D7E1DA",
        "line-width": ["interpolate", ["linear"], ["zoom"], 10, 1.4, 13, 3.6, 16, 7.5],
      },
    },
    {
      id: "road-secondary",
      type: "line",
      source: "openmaptiles",
      "source-layer": "transportation",
      minzoom: 10,
      filter: ["in", ["get", "class"], ["literal", ["secondary", "tertiary"]]],
      layout: {
        "line-cap": "round",
        "line-join": "round",
      },
      paint: {
        "line-color": "#FFFFFF",
        "line-width": ["interpolate", ["linear"], ["zoom"], 10, 0.7, 13, 2.2, 16, 5.5],
      },
    },
    {
      id: "road-primary-casing",
      type: "line",
      source: "openmaptiles",
      "source-layer": "transportation",
      filter: ["in", ["get", "class"], ["literal", ["motorway", "trunk", "primary"]]],
      layout: {
        "line-cap": "round",
        "line-join": "round",
      },
      paint: {
        "line-color": "#C2D3C7",
        "line-width": ["interpolate", ["linear"], ["zoom"], 9, 1.8, 12, 4.4, 16, 10],
      },
    },
    {
      id: "road-primary",
      type: "line",
      source: "openmaptiles",
      "source-layer": "transportation",
      filter: ["in", ["get", "class"], ["literal", ["motorway", "trunk", "primary"]]],
      layout: {
        "line-cap": "round",
        "line-join": "round",
      },
      paint: {
        "line-color": "#FFFFFF",
        "line-width": ["interpolate", ["linear"], ["zoom"], 9, 1, 12, 3, 16, 7.5],
      },
    },
    {
      id: "road-label",
      type: "symbol",
      source: "openmaptiles",
      "source-layer": "transportation_name",
      minzoom: 13,
      layout: {
        "symbol-placement": "line",
        "text-field": ["coalesce", ["get", "name"], ["get", "ref"]],
        "text-font": ["Noto Sans Regular"],
        "text-size": ["interpolate", ["linear"], ["zoom"], 13, 10, 16, 12],
        "text-max-angle": 30,
      },
      paint: {
        "text-color": "#4A6557",
        "text-halo-color": "#F3F5F3",
        "text-halo-width": 1.5,
      },
    },
    {
      id: "place-label",
      type: "symbol",
      source: "openmaptiles",
      "source-layer": "place",
      filter: [
        "in",
        ["get", "class"],
        ["literal", ["city", "town", "village", "suburb", "neighbourhood"]],
      ],
      layout: {
        "text-field": ["get", "name"],
        "text-font": [
          "match",
          ["get", "class"],
          ["city", "town"],
          ["literal", ["Noto Sans Bold"]],
          ["literal", ["Noto Sans Regular"]],
        ],
        "text-size": [
          "match",
          ["get", "class"],
          "city",
          14,
          "town",
          12.5,
          "suburb",
          11.5,
          10.5,
        ],
        "text-padding": 6,
      },
      paint: {
        "text-color": [
          "match",
          ["get", "class"],
          ["city", "town"],
          "#1B3B2B",
          "#4A6557",
        ],
        "text-halo-color": "#FEFEFE",
        "text-halo-width": 1.6,
      },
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

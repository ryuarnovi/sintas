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
      filter: [
        "all",
        ["match", ["geometry-type"], ["MultiPolygon", "Polygon"], true, false],
        ["!=", ["get", "brunnel"], "tunnel"],
      ],
      paint: {
        "fill-color": "#CFE2EE",
      },
    },
    {
      id: "boundary-province",
      type: "line",
      source: "openmaptiles",
      "source-layer": "boundary",
      filter: [
        "all",
        ["==", ["get", "admin_level"], 4],
        ["!=", ["get", "maritime"], 1],
        ["!=", ["get", "disputed"], 1],
      ],
      paint: {
        "line-color": "#B8CEBF",
        "line-width": ["interpolate", ["linear"], ["zoom"], 4, 0.7, 9, 1.3],
        "line-dasharray": [3, 2],
      },
    },
    {
      id: "boundary-country",
      type: "line",
      source: "openmaptiles",
      "source-layer": "boundary",
      filter: [
        "all",
        ["==", ["get", "admin_level"], 2],
        ["!=", ["get", "maritime"], 1],
        ["!=", ["get", "disputed"], 1],
      ],
      paint: {
        "line-color": "#8BA997",
        "line-width": ["interpolate", ["linear"], ["zoom"], 4, 1.1, 8, 1.8],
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
        ["literal", ["state", "province", "island", "city", "town", "village", "suburb", "neighbourhood"]],
      ],
      layout: {
        "text-field": ["get", "name"],
        "text-font": [
          "match",
          ["get", "class"],
          ["state", "province", "island", "city", "town"],
          ["literal", ["Noto Sans Bold"]],
          ["literal", ["Noto Sans Regular"]],
        ],
        "text-size": [
          "match",
          ["get", "class"],
          ["state", "province", "island"],
          13,
          "city",
          13.5,
          "town",
          12,
          "suburb",
          11,
          10.5,
        ],
        "text-padding": 6,
      },
      paint: {
        "text-color": [
          "match",
          ["get", "class"],
          ["state", "province", "island"],
          "#2C5640",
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

// Tampilan awal peta terpusat di Pulau Jawa (dari Banten/Jakarta hingga Surabaya/Banyuwangi).
export const DEFAULT_MAP_CENTER = {
  lng: 110.0,
  lat: -7.25,
  zoom: 6.6,
} as const satisfies GeoCoordinates & { readonly zoom: number };

// View awal peta interaktif: daratan tengah Jawa Tengah. Zoom dihitung dari tinggi kanvas agar
// rentang lintang yang terlihat tetap ~latSpan derajat, sehingga laut utara/selatan hampir tidak tampak.
export const CENTRAL_JAVA_VIEW = {
  center: { lng: 110.3, lat: -7.4 },
  latSpan: 0.9,
  minZoom: 8.2,
  maxZoom: 10,
} as const;

// Zoom minimum adaptif terhadap batas Indonesia (tanpa masuk peta dunia).
export const MAP_ZOOM_LIMITS = {
  min: 3.8,
  max: 17,
} as const;

export const MAP_CLUSTER_CONFIG = {
  clusterMaxZoom: 12,
  clusterRadius: 48,
} as const;

export const MAP_VIEWPORT_DEBOUNCE_MS = 350 as const;

// Interval polling ulang titik penjual & lot petani (cadangan bila realtime terputus/terlewat).
export const MAP_REFRESH_INTERVAL_MS = 60_000 as const;

export const FRESH_LOT_HIGHLIGHT_HOURS = 6 as const;

// Batas statis seluruh wilayah Indonesia (dengan margin tipis agar pulau terluar tidak terpotong).
export const INDONESIA_COORDINATE_BOUNDS = {
  minLng: 94.5,
  maxLng: 141.5,
  minLat: -11.5,
  maxLat: 6.5,
} as const satisfies MapViewportBounds;

// Batas kamera: rapat ke wilayah Indonesia agar zoom out / geser tidak sampai ke luar negeri.
export const INDONESIA_MAP_MAX_BOUNDS: readonly [
  readonly [number, number],
  readonly [number, number],
] = [
  [94.0, -11.6],
  [141.8, 6.6],
] as const;

// Viewport awal Pulau Jawa untuk SSR initial fetch di /peta & /sintas/peta.
export const DEFAULT_JAVA_VIEWPORT_BOUNDS = {
  minLng: 105.0,
  minLat: -8.9,
  maxLng: 114.8,
  maxLat: -5.7,
} as const satisfies MapViewportBounds;

export const MAP_RADIUS_KM_OPTIONS = [5, 10, 25, 50, 100] as const;

// Zoom saat pengguna memfokuskan kamera ke lokasi perangkat atau hasil pencarian tunggal.
export const DEVICE_FOCUS_ZOOM = 12.5 as const;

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

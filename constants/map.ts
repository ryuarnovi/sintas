/**
 * @file Map & Geospatial Constants - Default Semarang viewport, OpenFreeMap basemap style, clustering config, Indonesia bounds, and default map filters.
 */

import type { GeoCoordinates, LotMapFilter, MapViewportBounds } from "@/types/map";

export const OPENFREEMAP_POSITRON_STYLE =
  "https://tiles.openfreemap.org/styles/positron" as const;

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

export const MAP_VIEWPORT_DEBOUNCE_MS = 300 as const;

export const FRESH_LOT_HIGHLIGHT_HOURS = 6 as const;

export const INDONESIA_COORDINATE_BOUNDS = {
  minLng: 95,
  maxLng: 141,
  minLat: -11,
  maxLat: 6,
} as const satisfies MapViewportBounds;

export const DEFAULT_SEMARANG_VIEWPORT_BOUNDS = {
  minLng: 110.1,
  minLat: -7.35,
  maxLng: 110.75,
  maxLat: -6.75,
} as const satisfies MapViewportBounds;

export const MAP_RADIUS_KM_OPTIONS = [5, 10, 25, 50, 100] as const;

export interface RegencyViewportPreset {
  readonly label: string;
  readonly center: GeoCoordinates;
  readonly zoom: number;
}

export const MAP_REGENCY_OPTIONS: readonly RegencyViewportPreset[] = [
  {
    label: "Kota Semarang",
    center: { lng: 110.4203, lat: -6.9932 },
    zoom: 12,
  },
  {
    label: "Kab. Semarang",
    center: { lng: 110.3917, lat: -7.2072 },
    zoom: 11.4,
  },
  {
    label: "Kab. Kendal",
    center: { lng: 110.2038, lat: -6.9765 },
    zoom: 11.5,
  },
  {
    label: "Kab. Demak",
    center: { lng: 110.6382, lat: -6.8946 },
    zoom: 11.5,
  },
  {
    label: "Kota Salatiga",
    center: { lng: 110.4998, lat: -7.3305 },
    zoom: 12.5,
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

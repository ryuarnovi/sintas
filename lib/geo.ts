/**
 * @file Geospatial & Map Filter Utilities - Pure helpers for Indonesia coordinate validation, distance formatting, and URL map filter parsing.
 */

import { GRADE_ORDER } from "@/constants/ai";
import {
  DEFAULT_MAP_FILTER,
  INDONESIA_COORDINATE_BOUNDS,
} from "@/constants/map";
import type { BuyerSegmentId, Grade } from "@/types/domain";
import type {
  GeoCoordinates,
  LotMapFilter,
  MapViewMode,
  MapViewportBounds,
} from "@/types/map";

const VALID_BUYER_SEGMENTS: ReadonlySet<BuyerSegmentId> = new Set<BuyerSegmentId>([
  "dapur-mbg",
  "restoran",
  "katering",
  "ritel",
  "umkm",
  "perorangan",
  "pengolah",
  "pengepul",
  "peternak",
  "kompos",
]);

const VALID_GRADES: ReadonlySet<Grade> = new Set<Grade>(GRADE_ORDER);

function readSingleParam(value: string | readonly string[] | undefined): string | null {
  if (typeof value === "string") {
    const trimmed = value.trim();
    return trimmed.length > 0 ? trimmed : null;
  }
  if (Array.isArray(value) && typeof value[0] === "string") {
    const trimmed = value[0].trim();
    return trimmed.length > 0 ? trimmed : null;
  }
  return null;
}

function parsePositiveNumber(value: string | null): number | null {
  if (value === null) {
    return null;
  }
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

function isGrade(value: string): value is Grade {
  return VALID_GRADES.has(value as Grade);
}

function isBuyerSegmentId(value: string): value is BuyerSegmentId {
  return VALID_BUYER_SEGMENTS.has(value as BuyerSegmentId);
}

export function isValidIndonesiaCoordinates(coords: GeoCoordinates): boolean {
  return (
    Number.isFinite(coords.lng) &&
    Number.isFinite(coords.lat) &&
    coords.lng >= INDONESIA_COORDINATE_BOUNDS.minLng &&
    coords.lng <= INDONESIA_COORDINATE_BOUNDS.maxLng &&
    coords.lat >= INDONESIA_COORDINATE_BOUNDS.minLat &&
    coords.lat <= INDONESIA_COORDINATE_BOUNDS.maxLat
  );
}

export function isValidViewportBounds(bounds: MapViewportBounds): boolean {
  return (
    Number.isFinite(bounds.minLng) &&
    Number.isFinite(bounds.minLat) &&
    Number.isFinite(bounds.maxLng) &&
    Number.isFinite(bounds.maxLat) &&
    bounds.minLng < bounds.maxLng &&
    bounds.minLat < bounds.maxLat
  );
}

export function formatDistanceKm(distanceKm: number | null): string {
  if (distanceKm === null || !Number.isFinite(distanceKm) || distanceKm < 0) {
    return "Jarak tidak tersedia";
  }
  if (distanceKm < 1) {
    return `${Math.round(distanceKm * 1000)} m`;
  }
  return `${distanceKm.toFixed(1).replace(".", ",")} km`;
}

// Menormalkan parameter query URL (baik dari RSC searchParams maupun client) ke kontrak LotMapFilter yang aman.
export function parseMapSearchParams(
  raw: Readonly<Record<string, string | readonly string[] | undefined>>,
): LotMapFilter {
  const commodityRaw = readSingleParam(raw.commodity);
  const commodities = commodityRaw
    ? commodityRaw
        .split(",")
        .map((item) => item.trim().toLowerCase())
        .filter((item) => item.length > 0)
    : [];

  const gradeRaw = readSingleParam(raw.grade);
  const grades: Grade[] = gradeRaw
    ? gradeRaw
        .split(",")
        .map((item) => item.trim().toUpperCase())
        .filter(isGrade)
    : [];

  const segmentRaw = readSingleParam(raw.segment);
  const segment: BuyerSegmentId | null =
    segmentRaw !== null && isBuyerSegmentId(segmentRaw) ? segmentRaw : null;

  const radiusRaw = parsePositiveNumber(readSingleParam(raw.radiusKm));
  const radiusKm = radiusRaw !== null ? Math.min(100, Math.max(1, radiusRaw)) : null;

  const minPrice = parsePositiveNumber(readSingleParam(raw.minPrice));
  const maxPrice = parsePositiveNumber(readSingleParam(raw.maxPrice));

  const viewRaw = readSingleParam(raw.view);
  const view: MapViewMode = viewRaw === "list" ? "list" : DEFAULT_MAP_FILTER.view;

  return {
    commodities,
    grades,
    segment,
    radiusKm,
    minPrice,
    maxPrice,
    view,
  };
}

export function serializeMapFilterToSearchParams(filter: LotMapFilter): URLSearchParams {
  const params = new URLSearchParams();

  if (filter.commodities.length > 0) {
    params.set("commodity", filter.commodities.join(","));
  }
  if (filter.grades.length > 0) {
    params.set("grade", filter.grades.join(","));
  }
  if (filter.segment !== null) {
    params.set("segment", filter.segment);
  }
  if (filter.radiusKm !== null) {
    params.set("radiusKm", String(filter.radiusKm));
  }
  if (filter.minPrice !== null) {
    params.set("minPrice", String(filter.minPrice));
  }
  if (filter.maxPrice !== null) {
    params.set("maxPrice", String(filter.maxPrice));
  }
  if (filter.view !== "map") {
    params.set("view", filter.view);
  }

  return params;
}

// Mendekode nilai kolom PostGIS geography(Point, 4326) baik dari hex EWKB, WKT, maupun GeoJSON.
export function parsePostGisPoint(raw: unknown): GeoCoordinates | null {
  if (typeof raw === "object" && raw !== null && "coordinates" in raw) {
    const coords = (raw as { coordinates?: unknown }).coordinates;
    if (
      Array.isArray(coords) &&
      coords.length >= 2 &&
      typeof coords[0] === "number" &&
      typeof coords[1] === "number"
    ) {
      return { lng: coords[0], lat: coords[1] };
    }
  }

  if (typeof raw !== "string") {
    return null;
  }

  const wktMatch = /POINT\s*\(\s*(-?\d+(?:\.\d+)?)\s+(-?\d+(?:\.\d+)?)\s*\)/i.exec(raw);
  if (wktMatch) {
    const lng = Number(wktMatch[1]);
    const lat = Number(wktMatch[2]);
    return Number.isFinite(lng) && Number.isFinite(lat) ? { lng, lat } : null;
  }

  const trimmed = raw.trim();
  if (/^[0-9a-fA-F]{42,}$/.test(trimmed) && trimmed.length % 2 === 0) {
    const byteLength = trimmed.length / 2;
    const buffer = new ArrayBuffer(byteLength);
    const bytes = new Uint8Array(buffer);
    for (let i = 0; i < byteLength; i += 1) {
      bytes[i] = parseInt(trimmed.slice(i * 2, i * 2 + 2), 16);
    }
    const view = new DataView(buffer);
    const littleEndian = bytes[0] === 1;
    const typeFlag = view.getUint32(1, littleEndian);
    const hasSrid = (typeFlag & 0x20000000) !== 0;
    const offset = hasSrid ? 9 : 5;
    if (byteLength >= offset + 16) {
      const lng = view.getFloat64(offset, littleEndian);
      const lat = view.getFloat64(offset + 8, littleEndian);
      return Number.isFinite(lng) && Number.isFinite(lat) ? { lng, lat } : null;
    }
  }

  return null;
}

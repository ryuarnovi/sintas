/**
 * @file Isomorphic Map Marker RPC Query - Shared PostGIS get_map_seller_markers executor and row mapper usable by both SSR Server Components and Browser Supabase clients (DRY).
 */

import type { SupabaseClient } from "@supabase/supabase-js";
import { BUYER_SEGMENT_MAP } from "@/constants/segments";
import { isValidViewportBounds } from "@/lib/geo";
import type { Database } from "@/types/database";
import type { Grade } from "@/types/domain";
import type {
  GeoCoordinates,
  LotMapFilter,
  MapMarkerItem,
  MapViewportBounds,
  SellerLotSummary,
  SellerMarkerMeta,
} from "@/types/map";

export interface FetchMapMarkersParams {
  readonly bounds: MapViewportBounds;
  readonly filter: LotMapFilter;
  readonly userCoords?: GeoCoordinates | null;
  readonly regency?: string | null;
  readonly search?: string | null;
}

export interface FetchSellerLocationLotsParams {
  readonly locationId: string;
  readonly filter: LotMapFilter;
  readonly signal?: AbortSignal;
}

export interface MapCommodityOption {
  readonly slug: string;
  readonly name: string;
}

function buildPublicLotPhotoUrl(storagePath: string | null): string | null {
  if (!storagePath) {
    return null;
  }
  if (
    storagePath.startsWith("http://") ||
    storagePath.startsWith("https://") ||
    storagePath.startsWith("/")
  ) {
    return storagePath;
  }
  const baseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!baseUrl) {
    return null;
  }
  return `${baseUrl}/storage/v1/object/public/lot-photos/${storagePath}`;
}

function parseSellerLotsJson(raw: unknown): readonly SellerLotSummary[] {
  if (!Array.isArray(raw)) {
    return [];
  }

  const parsed: SellerLotSummary[] = [];
  for (const entry of raw) {
    if (typeof entry !== "object" || entry === null) {
      continue;
    }
    const item = entry as Readonly<Record<string, unknown>>;
    if (
      typeof item.id !== "string" ||
      typeof item.code !== "string" ||
      typeof item.commoditySlug !== "string" ||
      typeof item.commodityName !== "string" ||
      typeof item.grade !== "string"
    ) {
      continue;
    }

    parsed.push({
      id: item.id,
      code: item.code,
      commoditySlug: item.commoditySlug,
      commodityName: item.commodityName,
      grade: item.grade as Grade,
      availableWeightKg: Number(item.availableWeightKg ?? 0),
      finalPricePerKg: Number(item.finalPricePerKg ?? 0),
      remainingFreshHours:
        typeof item.remainingFreshHours === "number" ? item.remainingFreshHours : null,
      primaryPhotoUrl: buildPublicLotPhotoUrl(
        typeof item.primaryPhotoUrl === "string" ? item.primaryPhotoUrl : null,
      ),
      harvestedAt: typeof item.harvestedAt === "string" ? item.harvestedAt : "",
    });
  }

  return parsed;
}

// Menggabungkan filter grade eksplisit dengan preset segmen pembeli (bila grade eksplisit kosong).
export function resolveEffectiveGrades(filter: LotMapFilter): Grade[] | null {
  if (filter.grades.length > 0) {
    return [...filter.grades];
  }
  if (filter.segment !== null) {
    const segmentMeta = BUYER_SEGMENT_MAP[filter.segment];
    return [...segmentMeta.acceptedGrades];
  }
  return null;
}

export async function executeMapSellerMarkersRpc(
  supabase: SupabaseClient<Database>,
  {
    bounds,
    filter,
    userCoords = null,
    regency = null,
    search = null,
  }: FetchMapMarkersParams,
): Promise<readonly MapMarkerItem<SellerMarkerMeta>[]> {
  if (!isValidViewportBounds(bounds)) {
    return [];
  }

  const effectiveGrades = resolveEffectiveGrades(filter);
  const normalizedRegency = regency?.trim() ? regency.trim() : null;
  const normalizedSearch = search?.trim() ? search.trim() : null;

  const { data, error } = await supabase.rpc("get_map_seller_markers", {
    p_min_lng: bounds.minLng,
    p_min_lat: bounds.minLat,
    p_max_lng: bounds.maxLng,
    p_max_lat: bounds.maxLat,
    p_user_lng: userCoords?.lng ?? null,
    p_user_lat: userCoords?.lat ?? null,
    p_radius_km: userCoords ? filter.radiusKm : null,
    p_commodities: filter.commodities.length > 0 ? [...filter.commodities] : null,
    p_grades: effectiveGrades,
    p_min_price: filter.minPrice,
    p_max_price: filter.maxPrice,
    p_regency: normalizedRegency,
    p_search: normalizedSearch,
  });

  if (error) {
    throw new Error(error.message || "Gagal memuat titik penjual dari server.");
  }

  if (!data) {
    return [];
  }

  return data.map((row) => ({
    id: row.location_id,
    coordinates: {
      lng: row.lng,
      lat: row.lat,
    },
    meta: {
      sellerId: row.seller_id,
      sellerName: row.seller_name,
      farmerGroup: row.farmer_group,
      isVerified: row.is_verified,
      locationLabel: row.location_label,
      regency: row.regency,
      district: row.district,
      bestGrade: row.best_grade,
      activeLotCount: row.active_lot_count,
      minPricePerKg: row.min_price_per_kg,
      distanceKm: row.distance_km,
      hasFreshLot: row.has_fresh_lot,
      lots: parseSellerLotsJson(row.lots),
    },
  }));
}

interface EmbeddedCommodityRow {
  readonly slug: string;
  readonly name: string;
}

interface EmbeddedLotPhotoRow {
  readonly storage_path: string;
  readonly is_primary: boolean;
  readonly created_at: string;
}

function resolvePrimaryPhotoPath(
  photos: readonly EmbeddedLotPhotoRow[] | null,
): string | null {
  if (!photos || photos.length === 0) {
    return null;
  }
  const sorted = [...photos].sort((left, right) => {
    if (left.is_primary !== right.is_primary) {
      return left.is_primary ? -1 : 1;
    }
    return left.created_at.localeCompare(right.created_at);
  });
  return sorted[0]?.storage_path ?? null;
}

// Mengambil daftar lot tayang terbaru khusus untuk satu titik lokasi penjual via HTTP GET PostgREST
// saat marker diklik (pola Stale-While-Revalidate + pembatalan AbortSignal).
export async function fetchSellerLocationLots(
  supabase: SupabaseClient<Database>,
  { locationId, filter, signal }: FetchSellerLocationLotsParams,
): Promise<readonly SellerLotSummary[]> {
  const effectiveGrades = resolveEffectiveGrades(filter);

  let query = supabase
    .from("lots")
    .select(
      "id, code, current_grade, available_weight_kg, final_price_per_kg, remaining_fresh_hours, harvested_at, commodities!inner(slug, name), lot_photos(storage_path, is_primary, created_at)",
    )
    .eq("location_id", locationId)
    .eq("status", "published")
    .gt("available_weight_kg", 0)
    .not("current_grade", "is", null)
    .not("final_price_per_kg", "is", null);

  if (filter.commodities.length > 0) {
    query = query.in("commodities.slug", [...filter.commodities]);
  }
  if (effectiveGrades && effectiveGrades.length > 0) {
    query = query.in("current_grade", effectiveGrades);
  }
  if (filter.minPrice !== null) {
    query = query.gte("final_price_per_kg", filter.minPrice);
  }
  if (filter.maxPrice !== null) {
    query = query.lte("final_price_per_kg", filter.maxPrice);
  }

  query = query
    .order("current_grade", { ascending: true })
    .order("final_price_per_kg", { ascending: true });

  if (signal) {
    query = query.abortSignal(signal);
  }

  const { data, error } = await query;

  if (error) {
    throw new Error(error.message || "Gagal memuat daftar lot lokasi penjual.");
  }

  if (!data) {
    return [];
  }

  const summaries: SellerLotSummary[] = [];
  for (const row of data) {
    if (!row.current_grade || row.final_price_per_kg === null) {
      continue;
    }

    const commodityNode = Array.isArray(row.commodities)
      ? (row.commodities[0] as EmbeddedCommodityRow | undefined)
      : (row.commodities as EmbeddedCommodityRow | null);

    if (!commodityNode) {
      continue;
    }

    const photosNode = Array.isArray(row.lot_photos)
      ? (row.lot_photos as readonly EmbeddedLotPhotoRow[])
      : null;

    summaries.push({
      id: row.id,
      code: row.code,
      commoditySlug: commodityNode.slug,
      commodityName: commodityNode.name,
      grade: row.current_grade,
      availableWeightKg: Number(row.available_weight_kg),
      finalPricePerKg: row.final_price_per_kg,
      remainingFreshHours: row.remaining_fresh_hours,
      primaryPhotoUrl: buildPublicLotPhotoUrl(resolvePrimaryPhotoPath(photosNode)),
      harvestedAt: row.harvested_at,
    });
  }

  return summaries;
}

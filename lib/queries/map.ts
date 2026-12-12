/**
 * @file Server Map Spatial Queries - Server-only initial SSR data loader delegating PostGIS RPC execution to the shared mapMarkers module.
 */

import "server-only";

import { cacheLife, cacheTag } from "next/cache";
import { after } from "next/server";
import { MAP_REGENCY_OPTIONS } from "@/constants/map";
import {
  executeMapSellerMarkersRpc,
  type FetchMapMarkersParams,
  type MapCommodityOption,
} from "@/lib/queries/mapMarkers";
import { createPublicSupabaseClient } from "@/lib/supabase/public";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import type { MapMarkerItem, SellerMarkerMeta } from "@/types/map";

export type { FetchMapMarkersParams, MapCommodityOption };

const GRADE_DECAY_THROTTLE_MS = 60_000;
let lastGradeDecayAt = 0;

async function runGradeDecay(): Promise<void> {
  if (Date.now() - lastGradeDecayAt < GRADE_DECAY_THROTTLE_MS) {
    return;
  }
  lastGradeDecayAt = Date.now();
  await createPublicSupabaseClient().rpc("process_lot_grade_decay");
}

export async function fetchMapSellerMarkers(
  params: FetchMapMarkersParams,
): Promise<readonly MapMarkerItem<SellerMarkerMeta>[]> {
  const supabase = await createServerSupabaseClient();

  // Penurunan grade dikerjakan setelah respons terkirim (cadangan bila pg_cron tidak aktif),
  // sehingga render peta tidak menunggu transaksi tulis.
  after(runGradeDecay);

  return executeMapSellerMarkersRpc(supabase, params);
}

// Fungsi ber-cache melempar saat gagal agar hasil kosong tidak ikut tersimpan.
async function loadActiveCommodities(): Promise<readonly MapCommodityOption[]> {
  "use cache";
  cacheLife("hours");
  cacheTag("commodities");

  const { data, error } = await createPublicSupabaseClient()
    .from("commodities")
    .select("slug, name")
    .eq("is_active", true)
    .order("name", { ascending: true });

  if (error) {
    throw new Error(error.message);
  }

  return data.map((row) => ({ slug: row.slug, name: row.name }));
}

export async function fetchActiveCommodities(): Promise<readonly MapCommodityOption[]> {
  return loadActiveCommodities().catch(() => []);
}

// Semua komoditas (id → nama) yang terlihat publik, untuk memberi label lot di daftar.
async function loadCommodityNames(): Promise<readonly (readonly [string, string])[]> {
  "use cache";
  cacheLife("hours");
  cacheTag("commodities");

  const { data, error } = await createPublicSupabaseClient()
    .from("commodities")
    .select("id, name");

  if (error) {
    throw new Error(error.message);
  }

  return data.map((row) => [row.id, row.name] as const);
}

export async function fetchCommodityNameMap(): Promise<ReadonlyMap<string, string>> {
  return new Map(await loadCommodityNames().catch(() => []));
}

interface EmbeddedLocationRegency {
  readonly regency: string | null;
}

// Memuat daftar kota/kabupaten aktif dari penjual yang memiliki lot tayang di database,
// digabung dengan preset wilayah agar opsi dropdown selalu sinkron dengan sebaran stok Indonesia.
async function loadActiveRegencies(): Promise<readonly string[]> {
  "use cache";
  cacheLife("minutes");
  cacheTag("map-regencies");

  const { data, error } = await createPublicSupabaseClient()
    .from("lots")
    .select("locations!inner(regency)")
    .eq("status", "published")
    .gt("available_weight_kg", 0)
    .not("current_grade", "is", null)
    .not("final_price_per_kg", "is", null);

  if (error) {
    throw new Error(error.message);
  }

  const regencySet = new Set<string>(MAP_REGENCY_OPTIONS.map((item) => item.label));

  for (const row of data) {
    const locNode = Array.isArray(row.locations)
      ? (row.locations[0] as EmbeddedLocationRegency | undefined)
      : (row.locations as EmbeddedLocationRegency | null);
    const label = locNode?.regency?.trim();
    if (label) {
      regencySet.add(label);
    }
  }

  return Array.from(regencySet).sort((left, right) => left.localeCompare(right, "id"));
}

export async function fetchActiveRegencies(): Promise<readonly string[]> {
  return loadActiveRegencies().catch(() => MAP_REGENCY_OPTIONS.map((item) => item.label));
}

/**
 * @file Server Map Spatial Queries - Server-only initial SSR data loader delegating PostGIS RPC execution to the shared mapMarkers module.
 */

import "server-only";

import {
  executeMapSellerMarkersRpc,
  type FetchMapMarkersParams,
  type MapCommodityOption,
} from "@/lib/queries/mapMarkers";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import type { MapMarkerItem, SellerMarkerMeta } from "@/types/map";

export type { FetchMapMarkersParams, MapCommodityOption };

export async function fetchMapSellerMarkers(
  params: FetchMapMarkersParams,
): Promise<readonly MapMarkerItem<SellerMarkerMeta>[]> {
  const supabase = await createServerSupabaseClient();

  // Evaluasi penurunan grade yang jatuh tempo hanya pada pemuatan awal halaman di server (partial index O(1)),
  // sehingga interaksi geser/zoom peta di browser tetap 1-hop langsung ke Supabase.
  await supabase.rpc("process_lot_grade_decay");

  return executeMapSellerMarkersRpc(supabase, params);
}

export async function fetchActiveCommodities(): Promise<readonly MapCommodityOption[]> {
  const supabase = await createServerSupabaseClient();
  const { data } = await supabase
    .from("commodities")
    .select("slug, name")
    .eq("is_active", true)
    .order("name", { ascending: true });

  return (data ?? []).map((row) => ({
    slug: row.slug,
    name: row.name,
  }));
}

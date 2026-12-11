/**
 * @file Authenticated Map Workspace (/sintas/peta) - Full-bleed logged-in map workspace with buyer segment presets and direct lot ordering.
 */

import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { PlusCircle } from "lucide-react";
import { MapSkeleton } from "@/components/feedback/MapSkeleton";
import { SellerMapExplorer } from "@/components/map/SellerMapExplorer";
import { DEFAULT_SEMARANG_VIEWPORT_BOUNDS } from "@/constants/map";
import { APP_ROUTES, PUBLIC_ROUTES } from "@/constants/routes";
import { parseMapSearchParams, parsePostGisPoint } from "@/lib/geo";
import { fetchActiveCommodities, fetchMapSellerMarkers } from "@/lib/queries/map";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import type { BuyerSegmentId } from "@/types/domain";

export const metadata: Metadata = {
  title: "Peta Stok — SINTAS",
  description: "Jelajahi marker lokasi penjual sayur, saring berdasarkan grade A–D, dan pesan panen langsung.",
};

interface AppMapPageProps {
  readonly searchParams: Promise<Readonly<Record<string, string | string[] | undefined>>>;
}

async function AuthenticatedMapContent({ searchParams }: AppMapPageProps) {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect(PUBLIC_ROUTES.LOGIN);
  }

  const [rawParams, profileRes, primaryLocRes, commodities] = await Promise.all([
    searchParams,
    supabase
      .from("profiles")
      .select("role, buyer_segment")
      .eq("id", user.id)
      .maybeSingle(),
    supabase
      .from("locations")
      .select("point")
      .eq("owner_id", user.id)
      .order("is_primary", { ascending: false })
      .limit(1)
      .maybeSingle(),
    fetchActiveCommodities(),
  ]);

  const role = profileRes.data?.role ?? "buyer";
  const defaultSegment = (profileRes.data?.buyer_segment as BuyerSegmentId | null) ?? null;
  const userCoords = primaryLocRes.data ? parsePostGisPoint(primaryLocRes.data.point) : null;
  const filter = parseMapSearchParams(rawParams);

  const initialMarkers = await fetchMapSellerMarkers({
    bounds: DEFAULT_SEMARANG_VIEWPORT_BOUNDS,
    filter:
      filter.segment === null && filter.grades.length === 0 && defaultSegment !== null
        ? { ...filter, segment: defaultSegment }
        : filter,
    userCoords,
  });

  const farmerPostCta =
    role === "farmer" ? (
      <Link
        href={APP_ROUTES.LOT_NEW}
        className="hidden md:inline-flex items-center gap-1.5 rounded-lg bg-[#014F2F] px-3 py-1.5 text-xs font-semibold text-[#FEFEFE] hover:bg-[#072E1B] transition-colors whitespace-nowrap"
      >
        <PlusCircle size={14} aria-hidden="true" />
        <span>Posting Lot</span>
      </Link>
    ) : null;

  return (
    <SellerMapExplorer
      mode="authenticated"
      initialMarkers={initialMarkers}
      commodities={commodities}
      defaultSegment={defaultSegment}
      initialUserCoords={userCoords}
      headerAction={farmerPostCta}
      fullHeight
    />
  );
}

export default function AppMapPage({ searchParams }: AppMapPageProps) {
  return (
    <Suspense fallback={<MapSkeleton className="h-[calc(100svh-64px)] rounded-none border-0" />}>
      <AuthenticatedMapContent searchParams={searchParams} />
    </Suspense>
  );
}

/**
 * @file Public Seller Map Page (/peta) - Public map-first directory displaying active vegetable seller markers and Grade A-D harvest lots.
 */

import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ArrowRight } from "lucide-react";
import { MapSkeleton } from "@/components/feedback/MapSkeleton";
import { SellerMapExplorer } from "@/components/map/SellerMapExplorer";
import { DEFAULT_JAVA_VIEWPORT_BOUNDS } from "@/constants/map";
import { PUBLIC_ROUTES } from "@/constants/routes";
import { parseMapSearchParams } from "@/lib/geo";
import {
  fetchActiveCommodities,
  fetchActiveRegencies,
  fetchMapSellerMarkers,
} from "@/lib/queries/map";

export const metadata: Metadata = {
  title: "Peta Penjual Sayur — SINTAS",
  description:
    "Temukan titik lokasi penjual sayur dan stok panen Grade A–D secara langsung di peta interaktif SINTAS.",
};

interface PublicMapPageProps {
  readonly searchParams: Promise<Readonly<Record<string, string | string[] | undefined>>>;
}

async function PublicMapContent({ searchParams }: PublicMapPageProps) {
  const rawParams = await searchParams;
  const filter = parseMapSearchParams(rawParams);

  const [initialMarkers, commodities, regencies] = await Promise.all([
    fetchMapSellerMarkers({
      bounds: DEFAULT_JAVA_VIEWPORT_BOUNDS,
      filter,
    }),
    fetchActiveCommodities(),
    fetchActiveRegencies(),
  ]);

  return (
    <SellerMapExplorer
      mode="public"
      initialMarkers={initialMarkers}
      commodities={commodities}
      regencies={regencies}
    />
  );
}

export default function PublicMapPage({ searchParams }: PublicMapPageProps) {
  return (
    <main id="konten-utama" className="flex-1 bg-[#FEFEFE] pt-24 pb-12">
      <div className="w-full px-4 sm:px-6 lg:px-8 space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-4 pb-4 border-b border-[#C4DEC9]">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-2.5">
              <span aria-hidden="true" className="h-[2px] w-7 bg-[#65AF3E]" />
              <span className="font-mono text-[11px] font-bold uppercase tracking-[0.18em] text-[#014F2F]">
                Peta Stok Publik · Pulau Jawa & Indonesia
              </span>
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-[-0.025em] text-[#072E1B]">
              Titik Penjual Sayur Aktif
            </h1>
            <p className="text-sm text-[#355242] max-w-2xl">
              Klik marker penjual untuk memeriksa stok Grade A–D, harga per kg, dan sisa umur
              segar. Masuk ke akun SINTAS untuk memesan langsung.
            </p>
          </div>

          <div className="flex items-center gap-2.5">
            <Link
              href={PUBLIC_ROUTES.LOGIN}
              className="inline-flex items-center rounded-xl border border-[#C4DEC9] bg-[#FEFEFE] px-4 py-2.5 text-xs sm:text-sm font-semibold text-[#072E1B] hover:border-[#014F2F] hover:bg-[#EBF4EC]/50 transition-colors"
            >
              Masuk
            </Link>
            <Link
              href={PUBLIC_ROUTES.REGISTER}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#014F2F] px-4 py-2.5 text-xs sm:text-sm font-semibold text-[#FEFEFE] hover:bg-[#072E1B] transition-colors"
            >
              <span>Daftar & Pesan</span>
              <ArrowRight size={14} aria-hidden="true" />
            </Link>
          </div>
        </div>

        <Suspense fallback={<MapSkeleton />}>
          <PublicMapContent searchParams={searchParams} />
        </Suspense>
      </div>
    </main>
  );
}

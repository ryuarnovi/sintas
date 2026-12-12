/**
 * @file Farmer Lots & Incoming Orders Page (/sintas/lot-saya) - Full-width farmer operations dashboard for managing active lots and confirming buyer orders.
 */

import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { ArrowRight, Camera, Inbox, Package, PlusCircle } from "lucide-react";
import { FarmerLotRow, type FarmerLotRowItem } from "@/components/common/FarmerLotRow";
import { AppPageSkeleton } from "@/components/feedback/PageSkeletons";
import { APP_ROUTES, PUBLIC_ROUTES } from "@/constants/routes";
import { formatRupiah } from "@/lib/format";
import { parseGradePriceSchedule } from "@/lib/pricing";
import { PageNavigation } from "@/components/common/PageNavigation";
import { getAuthContext } from "@/lib/auth/session";
import { parsePageParam } from "@/lib/pagination";
import { fetchCommodityNameMap } from "@/lib/queries/map";

export const metadata: Metadata = {
  title: "Lot Saya — SINTAS",
  description: "Kelola lot panen sayur yang tayang di peta dan konfirmasi pesanan masuk dari pembeli.",
};

function buildPublicPhotoUrl(storagePath: string | null): string | null {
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
  return baseUrl ? `${baseUrl}/storage/v1/object/public/lot-photos/${storagePath}` : null;
}

const LOTS_PAGE_SIZE = 10;
const INCOMING_ORDERS_LIMIT = 20;

function lotsHref(page: number): string {
  return page > 1 ? `${APP_ROUTES.MY_LOTS}?page=${page}` : APP_ROUTES.MY_LOTS;
}

interface MyLotsPageProps {
  readonly searchParams: Promise<Readonly<Record<string, string | string[] | undefined>>>;
}

async function MyLotsContent({ searchParams }: MyLotsPageProps) {
  const page = parsePageParam((await searchParams).page);
  const from = (page - 1) * LOTS_PAGE_SIZE;
  const auth = await getAuthContext();

  if (!auth) {
    redirect(PUBLIC_ROUTES.LOGIN);
  }

  const { supabase, userId, profile } = auth;

  if (profile?.role !== "farmer") {
    redirect(APP_ROUTES.MAP);
  }

  const [lotsRes, publishedRes, incomingOrdersRes, commodityMap, locationsRes] =
    await Promise.all([
      supabase
        .from("lots")
        .select(
          "id, code, commodity_id, location_id, variety, current_grade, initial_weight_kg, available_weight_kg, final_price_per_kg, grade_price_schedule, status",
          { count: "exact" },
        )
        .eq("farmer_id", userId)
        .order("created_at", { ascending: false })
        .order("id", { ascending: false })
        .range(from, from + LOTS_PAGE_SIZE - 1),
      // Ringkasan header mencakup semua lot tayang, bukan hanya halaman ini.
      supabase
        .from("lots")
        .select("available_weight_kg")
        .eq("farmer_id", userId)
        .eq("status", "published"),
      supabase
        .from("orders")
        .select(
          "id, order_code, lot_id, buyer_id, quantity_kg, total_amount, buyer_note, created_at, lots(code, commodity_id)",
          { count: "exact" },
        )
        .eq("farmer_id", userId)
        .eq("status", "pending_farmer")
        .order("created_at", { ascending: false })
        .limit(INCOMING_ORDERS_LIMIT),
      fetchCommodityNameMap(),
      supabase.from("locations").select("id, label").eq("owner_id", userId),
    ]);

  // Nomor halaman di luar jangkauan (PostgREST 416).
  if (lotsRes.error?.code === "PGRST103") {
    redirect(APP_ROUTES.MY_LOTS);
  }
  if (lotsRes.error || publishedRes.error || incomingOrdersRes.error) {
    throw new Error("Daftar lot dan pesanan masuk belum bisa dimuat.");
  }

  const lotCount = lotsRes.count ?? 0;
  const totalPages = Math.max(1, Math.ceil(lotCount / LOTS_PAGE_SIZE));
  const locationMap = new Map<string, string>(
    (locationsRes.data ?? []).map((l) => [l.id, l.label]),
  );

  const buyerIds = Array.from(
    new Set((incomingOrdersRes.data ?? []).map((o) => o.buyer_id)),
  );
  const lotIds = (lotsRes.data ?? []).map((l) => l.id);

  const [buyersRes, photosRes] = await Promise.all([
    buyerIds.length > 0
      ? supabase.from("profiles").select("id, full_name").in("id", buyerIds)
      : Promise.resolve({ data: [] }),
    lotIds.length > 0
      ? supabase
          .from("lot_photos")
          .select("lot_id, storage_path, is_primary")
          .in("lot_id", lotIds)
          .order("is_primary", { ascending: false })
      : Promise.resolve({ data: [] }),
  ]);

  const buyerMap = new Map<string, string>(
    (buyersRes.data ?? []).map((b) => [b.id, b.full_name]),
  );
  const photoMap = new Map<string, string>();
  for (const photo of photosRes.data ?? []) {
    if (!photoMap.has(photo.lot_id)) {
      const resolvedUrl = buildPublicPhotoUrl(photo.storage_path);
      if (resolvedUrl) {
        photoMap.set(photo.lot_id, resolvedUrl);
      }
    }
  }

  const lots: readonly FarmerLotRowItem[] = (lotsRes.data ?? []).map((row) => ({
    id: row.id,
    code: row.code,
    commodityName: commodityMap.get(row.commodity_id) ?? "Sayur",
    variety: row.variety,
    locationLabel: locationMap.get(row.location_id) ?? "Lokasi Penjual",
    currentGrade: row.current_grade,
    initialWeightKg: row.initial_weight_kg,
    availableWeightKg: row.available_weight_kg,
    finalPricePerKg: row.final_price_per_kg,
    gradePriceSchedule:
      row.current_grade && row.final_price_per_kg
        ? parseGradePriceSchedule(
            row.grade_price_schedule,
            row.current_grade,
            row.final_price_per_kg,
          )
        : null,
    photoUrl: photoMap.get(row.id) ?? null,
    status: row.status,
  }));

  const incomingOrders = incomingOrdersRes.data ?? [];
  const incomingCount = incomingOrdersRes.count ?? incomingOrders.length;
  const lotCodeById = new Map<string, string>(
    incomingOrders.flatMap((order) =>
      order.lots
        ? [
            [
              order.lot_id,
              `${commodityMap.get(order.lots.commodity_id) ?? "Sayur"} (${order.lots.code})`,
            ] as const,
          ]
        : [],
    ),
  );

  const publishedCount = publishedRes.data.length;
  const totalActiveKg = publishedRes.data.reduce(
    (sum, row) => sum + Number(row.available_weight_kg),
    0,
  );

  return (
    <div className="space-y-6">
      {/* Deep-Forest Operational Telemetry Strip */}
      <header className="rounded-2xl bg-[#014F2F] text-[#FEFEFE] p-6 flex flex-wrap items-center justify-between gap-6">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-2.5">
            <span aria-hidden="true" className="h-[2px] w-6 bg-[#65AF3E]" />
            <span className="font-mono text-[11px] font-bold uppercase tracking-[0.18em] text-[#8FD16A]">
              Operasional Petani
            </span>
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-[-0.02em]">
            Lot Panen & Pesanan Masuk
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-4 sm:gap-6">
          <div className="flex items-center gap-5 border-r border-[#FEFEFE]/15 pr-5">
            <div>
              <p className="text-[11px] text-[#D6EBD9]/80">Lot Tayang</p>
              <p className="font-mono text-xl font-bold tabular-nums">{publishedCount}</p>
            </div>
            <div>
              <p className="text-[11px] text-[#D6EBD9]/80">Stok Aktif</p>
              <p className="font-mono text-xl font-bold tabular-nums">{totalActiveKg} kg</p>
            </div>
            <div>
              <p className="text-[11px] text-[#D6EBD9]/80">Pesanan Masuk</p>
              <p className="font-mono text-xl font-bold text-[#8FD16A] tabular-nums">
                {incomingCount}
              </p>
            </div>
          </div>

          <Link
            href={APP_ROUTES.LOT_NEW}
            className="inline-flex items-center gap-2 rounded-xl bg-[#65AF3E] px-4 py-2.5 text-sm font-semibold text-[#FEFEFE] hover:bg-[#8FD16A] hover:text-[#072E1B] transition-colors"
          >
            <PlusCircle size={17} aria-hidden="true" />
            <span>Posting Lot Baru</span>
          </Link>
        </div>
      </header>

      {/* Incoming Orders Awaiting Confirmation */}
      {incomingOrders.length > 0 ? (
        <section className="rounded-2xl border border-[#65AF3E]/50 bg-[#FEFEFE] overflow-hidden">
          <div className="px-5 py-3.5 bg-[#EBF4EC] border-b border-[#C4DEC9] flex items-center justify-between gap-2">
            <div className="inline-flex items-center gap-2">
              <Inbox size={16} className="text-[#014F2F]" aria-hidden="true" />
              <h2 className="font-mono text-xs font-bold uppercase tracking-[0.14em] text-[#014F2F]">
                Pesanan Menunggu Konfirmasi Anda ({incomingCount})
              </h2>
            </div>
          </div>

          <div className="divide-y divide-[#C4DEC9]/70">
            {incomingOrders.map((order) => (
              <div
                key={order.id}
                className="p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-mono font-bold text-[#014F2F]">{order.order_code}</span>
                    <span className="text-[#C4DEC9]" aria-hidden="true">
                      |
                    </span>
                    <span className="font-semibold text-[#072E1B]">
                      {buyerMap.get(order.buyer_id) ?? "Pembeli SINTAS"}
                    </span>
                  </div>
                  <p className="text-sm font-semibold text-[#072E1B]">
                    {lotCodeById.get(order.lot_id) ?? "Lot Panen"} ·{" "}
                    <span className="font-mono">{order.quantity_kg} kg</span> ·{" "}
                    <span className="font-mono text-[#014F2F]">
                      {formatRupiah(order.total_amount)}
                    </span>
                  </p>
                  {order.buyer_note ? (
                    <p className="text-xs text-[#567564]">Catatan: {order.buyer_note}</p>
                  ) : null}
                </div>

                <Link
                  href={APP_ROUTES.ORDER_DETAIL(order.id)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#014F2F] px-3.5 py-2 text-xs font-semibold text-[#FEFEFE] hover:bg-[#072E1B] transition-colors shrink-0"
                >
                  <Camera size={14} className="text-[#8FD16A]" aria-hidden="true" />
                  <span>Kirim Foto & Konfirmasi</span>
                  <ArrowRight size={13} aria-hidden="true" />
                </Link>
              </div>
            ))}
          </div>
        </section>
      ) : null}

      {/* Farmer Lots Directory */}
      <section className="rounded-2xl border border-[#C4DEC9] bg-[#FEFEFE] overflow-hidden">
        <div className="px-5 py-3.5 bg-[#EBF4EC]/50 border-b border-[#C4DEC9] flex items-center justify-between">
          <h2 className="font-mono text-xs font-bold uppercase tracking-[0.14em] text-[#072E1B]">
            Daftar Lot Panen ({lotCount})
          </h2>
        </div>

        {lots.length === 0 ? (
          <div className="p-10 text-center space-y-3">
            <span className="mx-auto size-11 rounded-xl bg-[#EBF4EC] text-[#014F2F] inline-flex items-center justify-center">
              <Package size={20} aria-hidden="true" />
            </span>
            <p className="font-display text-base font-bold text-[#072E1B]">
              Belum ada lot panen yang diposting
            </p>
            <p className="text-xs text-[#567564] max-w-sm mx-auto">
              Potret panen sayur pertama Anda agar dinilai AI dan langsung muncul sebagai
              marker penjual di peta.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-[#C4DEC9]/70">
            {lots.map((lot) => (
              <FarmerLotRow key={lot.id} lot={lot} />
            ))}
          </div>
        )}
      </section>

      <PageNavigation label="Halaman lot" page={page} totalPages={totalPages} hrefForPage={lotsHref} />
    </div>
  );
}

export default function MyLotsPage({ searchParams }: MyLotsPageProps) {
  return (
    <div className="w-full px-4 sm:px-6 lg:px-8 py-6">
      <Suspense fallback={<AppPageSkeleton />}>
        <MyLotsContent searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

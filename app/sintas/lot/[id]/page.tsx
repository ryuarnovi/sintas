/**
 * @file Lot Detail Page (/sintas/lot/[id]) - Full-width harvest lot detail with Gemini AI telemetry, storage condition & Grade Price Ladder schedule, seller mini-map, pricing ledger, and atomic order form.
 */

import type { Metadata } from "next";
import { DetailPageSkeleton } from "@/components/feedback/PageSkeletons";
import Image from "next/image";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  BadgeCheck,
  Check,
  Clock,
  Package,
  Snowflake,
  Sun,
  Timer,
  Warehouse,
} from "lucide-react";
import { FarmerLotEditModal } from "@/components/common/FarmerLotEditModal";
import { GradePriceLadderCard } from "@/components/common/GradePriceLadderCard";
import { PriceWaterfallCard } from "@/components/common/PriceWaterfallCard";
import { DisclaimerBanner } from "@/components/feedback/DisclaimerBanner";
import { OrderLotForm } from "@/components/forms/OrderLotForm";
import { SellerMiniMap } from "@/components/map/SellerMiniMap";
import { GradeBadge } from "@/components/ui/GradeBadge";
import { AI_CONFIDENCE_DOWNGRADE_NOTE_ID } from "@/constants/ai";
import { DEFAULT_MAP_CENTER } from "@/constants/map";
import { STORAGE_CONDITIONS } from "@/constants/pricing";
import { APP_ROUTES, PUBLIC_ROUTES } from "@/constants/routes";
import { formatHours, formatRupiah, formatWibDateTime } from "@/lib/format";
import { parsePostGisPoint } from "@/lib/geo";
import { parseGradePriceSchedule } from "@/lib/pricing";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import type { Json } from "@/types/database";
import type { BuyerSegmentId, PriceBreakdown, StorageCondition } from "@/types/domain";

export const metadata: Metadata = {
  title: "Detail Lot Panen · SINTAS",
  description:
    "Periksa hasil grading AI Gemini, jadwal tangga harga lintas grade, lokasi penjual di peta, dan pesan lot panen sayur.",
};

interface LotDetailPageProps {
  readonly params: Promise<{ readonly id: string }>;
}

function StorageConditionBadgeIcon({ condition }: { readonly condition: StorageCondition }) {
  if (condition === "cold_storage") {
    return <Snowflake size={14} aria-hidden="true" />;
  }
  if (condition === "open_heat") {
    return <Sun size={14} aria-hidden="true" />;
  }
  return <Warehouse size={14} aria-hidden="true" />;
}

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

function parseReasons(raw: Json | null): readonly string[] {
  if (!Array.isArray(raw)) {
    return [];
  }
  return raw.filter((item): item is string => typeof item === "string");
}

function parsePriceBreakdown(raw: Json | null): PriceBreakdown | null {
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) {
    return null;
  }
  const obj = raw as Readonly<Record<string, unknown>>;
  if (typeof obj.recommendedPricePerKg !== "number" || typeof obj.buyerPricePerKg !== "number") {
    return null;
  }
  return obj as unknown as PriceBreakdown;
}

async function LotDetailContent({ params }: LotDetailPageProps) {
  const { id } = await params;
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect(`${PUBLIC_ROUTES.LOGIN}?next=${encodeURIComponent(APP_ROUTES.LOT_DETAIL(id))}`);
  }

  const { data: lot, error: lotError } = await supabase
    .from("lots")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (lotError) {
    throw new Error("Detail lot panen belum bisa dimuat.");
  }

  if (!lot) {
    notFound();
  }

  const [
    commodityRes,
    locationRes,
    farmerRes,
    viewerProfileRes,
    viewerLocationsRes,
    photoRes,
    gradingRes,
  ] = await Promise.all([
    supabase.from("commodities").select("name, slug").eq("id", lot.commodity_id).single(),
    supabase
      .from("locations")
      .select("label, point, regency, district")
      .eq("id", lot.location_id)
      .single(),
    supabase
      .from("profiles")
      .select("full_name, farmer_group, verification_status")
      .eq("id", lot.farmer_id)
      .single(),
    supabase
      .from("profiles")
      .select("role, buyer_segment")
      .eq("id", user.id)
      .maybeSingle(),
    supabase
      .from("locations")
      .select("id, label, point, regency, district, address_note, is_primary")
      .eq("owner_id", user.id)
      .order("is_primary", { ascending: false })
      .limit(5),
    supabase
      .from("lot_photos")
      .select("storage_path, captured_at")
      .eq("lot_id", lot.id)
      .order("is_primary", { ascending: false })
      .limit(1)
      .maybeSingle(),
    supabase
      .from("gradings")
      .select(
        "effective_grade, confidence_pct, downgraded_by_safety_rule, reasons, model_name, rubric_version, admin_corrected_by, admin_correction_note",
      )
      .eq("lot_id", lot.id)
      .eq("is_valid_photo", true)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
  ]);

  const photoUrl = buildPublicPhotoUrl(photoRes.data?.storage_path ?? null);
  const coords = locationRes.data
    ? (parsePostGisPoint(locationRes.data.point) ?? {
        lng: DEFAULT_MAP_CENTER.lng,
        lat: DEFAULT_MAP_CENTER.lat,
      })
    : { lng: DEFAULT_MAP_CENTER.lng, lat: DEFAULT_MAP_CENTER.lat };

  const effectiveGrade = lot.current_grade ?? gradingRes.data?.effective_grade ?? "B";
  const currentPricePerKg = lot.final_price_per_kg ?? lot.recommended_price_per_kg ?? 1000;
  const storageCondition: StorageCondition = lot.storage_condition ?? "shaded_room";
  const storageMeta = STORAGE_CONDITIONS[storageCondition];
  const gradeSchedule = parseGradePriceSchedule(
    lot.grade_price_schedule,
    effectiveGrade,
    currentPricePerKg,
  );
  const reasons = parseReasons(gradingRes.data?.reasons ?? null);
  const priceBreakdown = parsePriceBreakdown(lot.price_breakdown);
  const canSeeFullPriceLadder =
    lot.farmer_id === user.id || viewerProfileRes.data?.role === "admin";
  const viewerBuyerSegment =
    (viewerProfileRes.data?.buyer_segment as BuyerSegmentId | null) ?? null;
  const viewerSavedLocations = (viewerLocationsRes.data ?? [])
    .map((loc) => {
      const parsedPoint = parsePostGisPoint(loc.point);
      if (!parsedPoint) return null;
      const addressParts = [loc.label, loc.address_note, loc.district, loc.regency]
        .filter((part): part is string => Boolean(part && part.trim().length > 0))
        .join(", ");
      return {
        id: loc.id,
        label: loc.label,
        fullAddress: addressParts,
        coordinates: parsedPoint,
      };
    })
    .filter((item): item is NonNullable<typeof item> => item !== null);

  const stockPct =
    lot.initial_weight_kg > 0
      ? Math.round((lot.available_weight_kg / lot.initial_weight_kg) * 100)
      : 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#C4DEC9]">
        <div className="space-y-1">
          <Link
            href={APP_ROUTES.MAP}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#355242] hover:text-[#014F2F]"
          >
            <ArrowLeft size={14} aria-hidden="true" />
            <span>Kembali ke Peta Penjual</span>
          </Link>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-[-0.025em] text-[#072E1B]">
              {commodityRes.data?.name ?? "Komoditas Sayur"}
              {lot.variety ? (
                <span className="text-[#567564] font-normal"> · {lot.variety}</span>
              ) : null}
            </h1>
            <GradeBadge grade={effectiveGrade} showLabel />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {lot.farmer_id === user.id &&
          (lot.status === "published" || lot.status === "ordered") ? (
            <FarmerLotEditModal
              lot={{
                id: lot.id,
                code: lot.code,
                commodityName: commodityRes.data?.name ?? "Komoditas Sayur",
                variety: lot.variety,
                currentGrade: effectiveGrade,
                initialWeightKg: lot.initial_weight_kg,
                availableWeightKg: lot.available_weight_kg,
                finalPricePerKg: currentPricePerKg,
                schedule: gradeSchedule,
              }}
            />
          ) : null}
          <span className="inline-flex items-center gap-1.5 rounded-lg border border-[#C4DEC9] bg-[#FEFEFE] px-3 py-1.5 text-xs font-semibold text-[#014F2F]">
            <StorageConditionBadgeIcon condition={storageCondition} />
            <span>{storageMeta.shortLabel}</span>
          </span>
          <span className="font-mono text-xs font-semibold text-[#355242] rounded-lg border border-[#C4DEC9] bg-[#EBF4EC]/50 px-3 py-1.5">
            {lot.code}
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Photo, Deep-Forest Gemini Analysis, Grade Price Ladder, Disclaimer, & Seller Map */}
        <div className="lg:col-span-7 space-y-5">
          <div className="relative aspect-[16/10] w-full overflow-hidden rounded-2xl border border-[#C4DEC9] bg-[#072E1B]">
            {photoUrl ? (
              <Image
                src={photoUrl}
                alt={`Foto panen ${commodityRes.data?.name ?? "sayur"}`}
                fill
                priority
                sizes="(max-width: 1024px) 100vw, 58vw"
                className="object-cover"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center text-[#D6EBD9]">
                <Package size={36} aria-hidden="true" />
              </div>
            )}
          </div>

          <section className="rounded-2xl bg-[#014F2F] text-[#FEFEFE] p-6 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <p className="font-mono text-[11px] font-bold uppercase tracking-[0.16em] text-[#8FD16A]">
                  Verifikasi Visual Gemini AI
                </p>
                <p className="font-display text-xl font-bold mt-1">
                  Grade {effectiveGrade}
                  {gradingRes.data ? (
                    <span className="font-mono text-base font-semibold text-[#D6EBD9] ml-2">
                      · Keyakinan {gradingRes.data.confidence_pct}%
                    </span>
                  ) : null}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {lot.remaining_fresh_hours !== null ? (
                  <span className="inline-flex items-center gap-1.5 rounded-lg bg-[#0B6B3A] px-3 py-1.5 font-mono text-xs font-semibold tabular-nums">
                    <Timer size={14} aria-hidden="true" />
                    Sisa segar ±{formatHours(lot.remaining_fresh_hours)}
                  </span>
                ) : null}
                {lot.next_grade_at && lot.status === "published" ? (
                  <span className="inline-flex items-center gap-1.5 rounded-lg border border-[#FEFEFE]/20 bg-[#072E1B]/55 px-3 py-1.5 font-mono text-xs text-[#D6EBD9] tabular-nums">
                    <Clock size={13} aria-hidden="true" />
                    Evaluasi {formatWibDateTime(lot.next_grade_at)}
                  </span>
                ) : null}
              </div>
            </div>

            {gradingRes.data?.downgraded_by_safety_rule ? (
              <div className="flex items-start gap-2 rounded-lg border border-[#D48C2A]/50 bg-[#D48C2A]/15 px-3.5 py-2.5 text-xs text-[#FDF8EE]">
                <AlertTriangle
                  size={15}
                  className="shrink-0 mt-0.5 text-[#EAB354]"
                  aria-hidden="true"
                />
                <p>{AI_CONFIDENCE_DOWNGRADE_NOTE_ID}</p>
              </div>
            ) : null}

            {gradingRes.data?.admin_correction_note ? (
              <div className="rounded-lg border border-[#FEFEFE]/20 bg-[#FEFEFE]/10 px-3.5 py-2.5 text-xs text-[#D6EBD9]">
                <strong>Koreksi Admin Nirsisa:</strong> {gradingRes.data.admin_correction_note}
              </div>
            ) : null}

            {reasons.length > 0 ? (
              <ul className="space-y-2 border-t border-[#FEFEFE]/15 pt-4">
                {reasons.map((reason, idx) => (
                  <li
                    key={idx}
                    className="flex items-start gap-2 text-xs sm:text-sm text-[#FEFEFE]/95"
                  >
                    <Check
                      size={15}
                      className="shrink-0 mt-0.5 text-[#8FD16A]"
                      aria-hidden="true"
                    />
                    <span>{reason}</span>
                  </li>
                ))}
              </ul>
            ) : null}
          </section>

          <GradePriceLadderCard
            currentGrade={effectiveGrade}
            currentPricePerKg={currentPricePerKg}
            schedule={gradeSchedule}
            storageCondition={storageCondition}
            remainingFreshHours={lot.remaining_fresh_hours}
            nextGradeAt={lot.next_grade_at}
            weightKg={lot.available_weight_kg}
            mode="published"
            audience={canSeeFullPriceLadder ? "seller" : "buyer"}
          />

          <DisclaimerBanner />

          <SellerMiniMap
            coordinates={coords}
            sellerName={farmerRes.data?.full_name ?? "Petani SINTAS"}
            locationLabel={locationRes.data?.label ?? "Lokasi Penjual"}
            regency={locationRes.data?.regency ?? "Semarang"}
            district={locationRes.data?.district ?? null}
            grade={effectiveGrade}
          />
        </div>

        {/* Right Column: Sticky Order Ledger & Pricing Breakdown */}
        <div className="lg:col-span-5 lg:sticky lg:top-20 space-y-5">
          <div className="rounded-2xl border border-[#C4DEC9] bg-[#FEFEFE] overflow-hidden shadow-soft">
            <div className="p-5 bg-[#EBF4EC]/50 border-b border-[#C4DEC9] space-y-3">
              <div className="flex items-baseline justify-between gap-2">
                <div>
                  <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-[#355242]">
                    Harga Aktif Grade {effectiveGrade}
                  </p>
                  <p className="font-mono text-3xl font-bold text-[#072E1B] tabular-nums mt-0.5">
                    {formatRupiah(currentPricePerKg)}
                    <span className="text-xs font-sans font-normal text-[#567564]"> / kg</span>
                  </p>
                </div>

                <div className="text-right">
                  <p className="text-[11px] text-[#567564]">Stok Tersedia</p>
                  <p className="font-mono text-sm font-bold text-[#014F2F] tabular-nums">
                    {lot.available_weight_kg} / {lot.initial_weight_kg} kg
                  </p>
                </div>
              </div>

              <div className="h-1.5 w-full rounded-full bg-[#DCECE0] overflow-hidden">
                <div
                  className="h-full bg-[#65AF3E]"
                  style={{ width: `${stockPct}%` }}
                />
              </div>

              <div className="flex items-center justify-between text-xs pt-1">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className="font-semibold text-[#072E1B] truncate">
                    {farmerRes.data?.full_name ?? "Petani SINTAS"}
                  </span>
                  {farmerRes.data?.verification_status === "verified" ? (
                    <BadgeCheck
                      size={15}
                      className="text-[#65AF3E] shrink-0"
                      aria-label="Penjual terverifikasi"
                    />
                  ) : null}
                </div>
                {farmerRes.data?.farmer_group ? (
                  <span className="text-[#355242] truncate max-w-[50%]">
                    {farmerRes.data.farmer_group}
                  </span>
                ) : null}
              </div>
            </div>

            <div className="p-5">
              <OrderLotForm
                lotId={lot.id}
                lotGrade={effectiveGrade}
                buyerSegment={viewerBuyerSegment}
                sellerCoords={coords}
                buyerSavedLocations={viewerSavedLocations}
                availableWeightKg={lot.available_weight_kg}
                unitPricePerKg={currentPricePerKg}
                isOwner={lot.farmer_id === user.id}
                isOrderable={lot.status === "published"}
              />
            </div>
          </div>

          {priceBreakdown ? <PriceWaterfallCard pricing={priceBreakdown} /> : null}
        </div>
      </div>
    </div>
  );
}

export default function LotDetailPage({ params }: LotDetailPageProps) {
  return (
    <div className="w-full px-4 sm:px-6 lg:px-8 py-6">
      <Suspense fallback={<DetailPageSkeleton />}>
        <LotDetailContent params={params} />
      </Suspense>
    </div>
  );
}

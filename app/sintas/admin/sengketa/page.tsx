/**
 * @file Admin Disputes & AI Grade Override Page (/sintas/admin/sengketa) - Compares initial farmer lot photos against private buyer rejection evidence and supports audited grade overrides.
 */

import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { ArrowUpRight, Camera, Package, Scale } from "lucide-react";
import { EmptyState } from "@/components/feedback/EmptyState";
import { AppPageSkeleton } from "@/components/feedback/PageSkeletons";
import { DisputeResolutionForm } from "@/components/forms/DisputeResolutionForm";
import { GradeOverrideForm } from "@/components/forms/GradeOverrideForm";
import { GradeBadge } from "@/components/ui/GradeBadge";
import { APP_ROUTES } from "@/constants/routes";
import { formatRupiah, formatWibDateTime } from "@/lib/format";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import {
  INSPECTION_REASON_LABELS,
  type InspectionReasonCode,
} from "@/lib/validators/inspection";
import type { Grade } from "@/types/domain";

export const metadata: Metadata = {
  title: "Sengketa & Koreksi Grade · Admin SINTAS",
  description:
    "Bandingkan foto posting awal petani vs foto bukti penolakan pembeli dan koreksi grade AI secara beraudit.",
};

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
  return baseUrl ? `${baseUrl}/storage/v1/object/public/lot-photos/${storagePath}` : null;
}

function resolveReasonLabel(code: string | null): string | null {
  if (!code) {
    return null;
  }
  if (code in INSPECTION_REASON_LABELS) {
    return INSPECTION_REASON_LABELS[code as InspectionReasonCode];
  }
  return code;
}

async function AdminDisputesContent() {
  const adminClient = createAdminSupabaseClient();

  const [disputedOrdersRes, recentGradingsRes, commoditiesRes] = await Promise.all([
    adminClient
      .from("orders")
      .select("id, order_code, lot_id, buyer_id, farmer_id, quantity_kg, total_amount, created_at")
      .eq("status", "rejected")
      .order("created_at", { ascending: false })
      .limit(30),
    adminClient
      .from("gradings")
      .select(
        "id, lot_id, effective_grade, confidence_pct, downgraded_by_safety_rule, admin_correction_note, created_at",
      )
      .eq("is_valid_photo", true)
      .not("effective_grade", "is", null)
      .order("created_at", { ascending: false })
      .limit(20),
    adminClient.from("commodities").select("id, name"),
  ]);

  if (disputedOrdersRes.error || recentGradingsRes.error) {
    throw new Error("Data sengketa dan penilaian grade AI belum bisa dimuat.");
  }

  const disputedOrders = disputedOrdersRes.data ?? [];
  const recentGradings = recentGradingsRes.data ?? [];
  const commodityNameById = new Map(
    (commoditiesRes.data ?? []).map((c) => [c.id, c.name]),
  );

  const allLotIds = Array.from(
    new Set([
      ...disputedOrders.map((o) => o.lot_id),
      ...recentGradings.map((g) => g.lot_id),
    ]),
  );
  const disputedOrderIds = disputedOrders.map((o) => o.id);
  const partyIds = Array.from(
    new Set(disputedOrders.flatMap((o) => [o.buyer_id, o.farmer_id])),
  );

  const [lotsRes, lotPhotosRes, inspectionsRes, profilesRes] = await Promise.all([
    allLotIds.length > 0
      ? adminClient
          .from("lots")
          .select("id, code, commodity_id, current_grade, status, available_weight_kg")
          .in("id", allLotIds)
      : Promise.resolve({ data: [] }),
    allLotIds.length > 0
      ? adminClient
          .from("lot_photos")
          .select("lot_id, storage_path, is_primary")
          .in("lot_id", allLotIds)
          .order("is_primary", { ascending: false })
      : Promise.resolve({ data: [] }),
    disputedOrderIds.length > 0
      ? adminClient
          .from("inspections")
          .select("order_id, reason_code, notes, photo_paths, created_at")
          .in("order_id", disputedOrderIds)
      : Promise.resolve({ data: [] }),
    partyIds.length > 0
      ? adminClient.from("profiles").select("id, full_name").in("id", partyIds)
      : Promise.resolve({ data: [] }),
  ]);

  const lotById = new Map((lotsRes.data ?? []).map((l) => [l.id, l]));
  const profileNameById = new Map(
    (profilesRes.data ?? []).map((p) => [p.id, p.full_name]),
  );

  const primaryLotPhotoByLotId = new Map<string, string>();
  for (const photo of lotPhotosRes.data ?? []) {
    if (!primaryLotPhotoByLotId.has(photo.lot_id)) {
      const url = buildPublicLotPhotoUrl(photo.storage_path);
      if (url) {
        primaryLotPhotoByLotId.set(photo.lot_id, url);
      }
    }
  }

  const inspections = inspectionsRes.data ?? [];
  const inspectionByOrderId = new Map(inspections.map((i) => [i.order_id, i]));

  const allPrivatePaths = Array.from(
    new Set(inspections.flatMap((i) => i.photo_paths ?? [])),
  );
  const signedUrlByPath = new Map<string, string>();

  if (allPrivatePaths.length > 0) {
    const { data: signedEntries } = await adminClient.storage
      .from("inspection-photos")
      .createSignedUrls(allPrivatePaths, 3600);

    for (const entry of signedEntries ?? []) {
      if (entry.path && entry.signedUrl) {
        signedUrlByPath.set(entry.path, entry.signedUrl);
      }
    }
  }

  const gradingByLotId = new Map<string, (typeof recentGradings)[number]>();
  for (const g of recentGradings) {
    if (!gradingByLotId.has(g.lot_id)) {
      gradingByLotId.set(g.lot_id, g);
    }
  }

  return (
    <div className="space-y-8">
      <header className="rounded-2xl border border-[#C4DEC9] bg-[#FEFEFE] p-5 sm:p-6 space-y-1">
        <p className="font-mono text-[11px] font-bold uppercase tracking-[0.16em] text-[#014F2F]">
          Audit Mutu & Resolusi
        </p>
        <h1 className="font-display text-2xl font-bold text-[#072E1B]">
          Sengketa Pesanan & Koreksi Grade AI
        </h1>
        <p className="text-xs sm:text-sm text-[#355242]">
          Bandingkan foto awal petani dengan foto bukti penolakan pembeli, lalu putuskan resolusi
          atau koreksi grade AI dengan catatan audit wajib.
        </p>
      </header>

      {/* Disputed Orders Section */}
      <section className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-mono text-xs font-bold uppercase tracking-[0.14em] text-[#014F2F]">
            Pesanan Ditolak Pembeli ({disputedOrders.length})
          </h2>
        </div>

        {disputedOrders.length === 0 ? (
          <div className="rounded-2xl border border-[#C4DEC9] bg-[#FEFEFE]">
            <EmptyState
              icon={Scale}
              size="sm"
              title="Tidak ada sengketa pesanan terbuka"
              description="Semua pesanan yang ditolak saat inspeksi telah ditangani, atau belum ada penolakan barang."
            />
          </div>
        ) : (
          <div className="space-y-5">
            {disputedOrders.map((order) => {
              const lot = lotById.get(order.lot_id);
              const commodityName = lot
                ? (commodityNameById.get(lot.commodity_id) ?? "Sayur")
                : "Sayur";
              const farmerPhotoUrl = primaryLotPhotoByLotId.get(order.lot_id) ?? null;
              const inspection = inspectionByOrderId.get(order.id);
              const buyerSignedPhotos = (inspection?.photo_paths ?? [])
                .map((p) => signedUrlByPath.get(p))
                .filter((u): u is string => typeof u === "string");
              const latestGrading = gradingByLotId.get(order.lot_id);

              return (
                <article
                  key={order.id}
                  className="rounded-2xl border border-[#C4DEC9] bg-[#FEFEFE] overflow-hidden shadow-soft"
                >
                  <div className="px-5 py-3.5 bg-[#FDF8EE] border-b border-[#D48C2A]/35 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span className="font-mono text-xs font-bold text-[#8C5A10]">
                        {order.order_code}
                      </span>
                      {lot?.current_grade ? (
                        <GradeBadge grade={lot.current_grade} size="sm" />
                      ) : null}
                      <span className="text-xs font-semibold text-[#072E1B]">
                        {commodityName} ({order.quantity_kg} kg ·{" "}
                        {formatRupiah(order.total_amount)})
                      </span>
                    </div>

                    <Link
                      href={APP_ROUTES.LOT_DETAIL(order.lot_id)}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#014F2F] hover:underline"
                    >
                      <span>Lihat Lot {lot?.code}</span>
                      <ArrowUpRight size={13} aria-hidden="true" />
                    </Link>
                  </div>

                  <div className="p-5 space-y-5">
                    <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-[#355242]">
                      <span>
                        Petani:{" "}
                        <strong className="text-[#072E1B]">
                          {profileNameById.get(order.farmer_id) ?? "Petani"}
                        </strong>
                      </span>
                      <span>
                        Pembeli:{" "}
                        <strong className="text-[#072E1B]">
                          {profileNameById.get(order.buyer_id) ?? "Pembeli"}
                        </strong>
                      </span>
                      {inspection?.created_at ? (
                        <span className="font-mono text-[11px] text-[#567564]">
                          Ditolak {formatWibDateTime(inspection.created_at)}
                        </span>
                      ) : null}
                    </div>

                    {/* Side-by-Side Photo Evidence Comparison */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="rounded-xl border border-[#C4DEC9] bg-[#EBF4EC]/35 p-3.5 space-y-2.5">
                        <p className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#014F2F] inline-flex items-center gap-1.5">
                          <Camera size={13} aria-hidden="true" />
                          <span>Foto Posting Awal Petani</span>
                        </p>
                        <div className="relative aspect-[16/10] w-full overflow-hidden rounded-lg border border-[#C4DEC9] bg-[#072E1B]">
                          {farmerPhotoUrl ? (
                            <Image
                              src={farmerPhotoUrl}
                              alt={`Foto awal petani ${lot?.code ?? order.order_code}`}
                              fill
                              sizes="(max-width: 768px) 100vw, 45vw"
                              className="object-cover"
                            />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center text-[#D6EBD9]">
                              <Package size={28} aria-hidden="true" />
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="rounded-xl border border-red-200 bg-red-50/45 p-3.5 space-y-2.5">
                        <p className="font-mono text-[11px] font-bold uppercase tracking-wider text-red-900 inline-flex items-center gap-1.5">
                          <Camera size={13} aria-hidden="true" />
                          <span>Foto Bukti Penolakan Pembeli</span>
                        </p>

                        {inspection?.reason_code ? (
                          <p className="text-xs font-semibold text-red-900">
                            Alasan: {resolveReasonLabel(inspection.reason_code)}
                          </p>
                        ) : null}
                        {inspection?.notes ? (
                          <p className="text-xs text-[#355242]">{inspection.notes}</p>
                        ) : null}

                        {buyerSignedPhotos.length > 0 ? (
                          <div className="grid grid-cols-2 gap-2">
                            {buyerSignedPhotos.map((signedUrl, idx) => (
                              <a
                                key={`${order.id}-proof-${idx}`}
                                href={signedUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="relative aspect-[4/3] rounded-lg border border-[#C4DEC9] bg-[#FEFEFE] overflow-hidden hover:ring-2 hover:ring-[#014F2F]"
                              >
                                <Image
                                  src={signedUrl}
                                  alt={`Foto bukti penolakan ${idx + 1} ${order.order_code}`}
                                  fill
                                  sizes="220px"
                                  className="object-cover"
                                />
                              </a>
                            ))}
                          </div>
                        ) : (
                          <p className="text-xs text-[#567564]">
                            Tidak ada foto bukti terlampir.
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                      <DisputeResolutionForm orderId={order.id} orderCode={order.order_code} />
                      {latestGrading && lot?.current_grade ? (
                        <GradeOverrideForm
                          lotId={order.lot_id}
                          gradingId={latestGrading.id}
                          currentGrade={lot.current_grade}
                          lotCode={lot.code}
                        />
                      ) : null}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Recent AI Gradings Audit & Manual Override Section */}
      <section className="rounded-2xl border border-[#C4DEC9] bg-[#FEFEFE] overflow-hidden">
        <div className="px-5 py-3.5 bg-[#EBF4EC]/55 border-b border-[#C4DEC9] flex items-center justify-between gap-2">
          <h2 className="font-mono text-xs font-bold uppercase tracking-[0.14em] text-[#014F2F]">
            Audit & Koreksi Grade AI Terbaru ({recentGradings.length})
          </h2>
        </div>

        {recentGradings.length === 0 ? (
          <EmptyState
            icon={Package}
            size="sm"
            title="Belum ada riwayat penilaian AI Gemini"
            description="Catatan penilaian AI dan kontrol koreksi grade akan muncul setelah petani memposting lot."
          />
        ) : (
          <div className="divide-y divide-[#C4DEC9]/75">
            {recentGradings.slice(0, 10).map((grading) => {
              const lot = lotById.get(grading.lot_id);
              const commodityName = lot
                ? (commodityNameById.get(lot.commodity_id) ?? "Sayur")
                : "Sayur";
              const effectiveGrade: Grade =
                lot?.current_grade ?? grading.effective_grade ?? "B";

              return (
                <div key={grading.id} className="p-4 sm:p-5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span className="font-mono text-xs font-bold text-[#014F2F]">
                        {lot?.code ?? grading.lot_id.slice(0, 8)}
                      </span>
                      <span className="font-semibold text-sm text-[#072E1B]">
                        {commodityName}
                      </span>
                      <GradeBadge grade={effectiveGrade} size="sm" />
                      <span className="font-mono text-xs text-[#567564] tabular-nums">
                        Keyakinan {grading.confidence_pct}%
                      </span>
                    </div>

                    <span className="font-mono text-[11px] text-[#567564] tabular-nums">
                      {formatWibDateTime(grading.created_at)}
                    </span>
                  </div>

                  {grading.admin_correction_note ? (
                    <p className="rounded-lg border border-[#C4DEC9] bg-[#EBF4EC]/50 px-3 py-2 text-xs text-[#014F2F]">
                      <strong>Catatan koreksi sebelumnya:</strong> {grading.admin_correction_note}
                    </p>
                  ) : null}

                  <GradeOverrideForm
                    lotId={grading.lot_id}
                    gradingId={grading.id}
                    currentGrade={effectiveGrade}
                    lotCode={lot?.code ?? "LOT"}
                  />
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}

export default function AdminDisputesPage() {
  return (
    <Suspense fallback={<AppPageSkeleton />}>
      <AdminDisputesContent />
    </Suspense>
  );
}

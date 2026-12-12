/**
 * @file Admin Overview Dashboard (/sintas/admin) - Operational command center displaying real MVP metrics, urgent queues, and immutable admin audit logs.
 */

import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import {
  ArrowRight,
  ClipboardCheck,
  History,
  Package,
  Scale,
  Sprout,
  Tag,
  UserCheck,
  Users,
} from "lucide-react";
import { AdminMetricCard } from "@/components/common/AdminMetricCard";
import { EmptyState } from "@/components/feedback/EmptyState";
import { AppPageSkeleton } from "@/components/feedback/PageSkeletons";
import { APP_ROUTES } from "@/constants/routes";
import { formatNumber, formatWibDateTime } from "@/lib/format";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";

export const metadata: Metadata = {
  title: "Panel Admin · SINTAS",
  description:
    "Pantau metrik operasional SINTAS, antrean verifikasi akun, pembaruan harga acuan, dan resolusi sengketa.",
};

const AUDIT_ACTION_LABELS: Readonly<Record<string, string>> = {
  verify_user: "Verifikasi Akun",
  correct_grade: "Koreksi Grade AI",
  update_reference_price: "Pembaruan Harga Acuan",
  resolve_dispute: "Resolusi Sengketa",
};

async function AdminDashboardContent() {
  const adminClient = createAdminSupabaseClient();

  const [
    farmersRes,
    buyersRes,
    pendingUsersRes,
    publishedLotsRes,
    inspectionsRes,
    acceptedInspectionsRes,
    acceptedOrdersRes,
    rejectedOrdersRes,
    auditLogsRes,
  ] = await Promise.all([
    adminClient
      .from("profiles")
      .select("id", { count: "exact", head: true })
      .eq("role", "farmer"),
    adminClient
      .from("profiles")
      .select("id", { count: "exact", head: true })
      .eq("role", "buyer"),
    adminClient
      .from("profiles")
      .select("id", { count: "exact", head: true })
      .eq("verification_status", "pending"),
    adminClient
      .from("lots")
      .select("id", { count: "exact", head: true })
      .eq("status", "published")
      .gt("available_weight_kg", 0),
    adminClient.from("inspections").select("id", { count: "exact", head: true }),
    adminClient
      .from("inspections")
      .select("id", { count: "exact", head: true })
      .eq("decision", "accepted"),
    adminClient
      .from("orders")
      .select("quantity_kg")
      .eq("status", "accepted"),
    adminClient
      .from("orders")
      .select("id", { count: "exact", head: true })
      .eq("status", "rejected"),
    adminClient
      .from("admin_audit_logs")
      .select("id, action, target_table, payload, created_at, admin_id")
      .order("created_at", { ascending: false })
      .limit(8),
  ]);

  if (
    farmersRes.error ||
    buyersRes.error ||
    pendingUsersRes.error ||
    publishedLotsRes.error ||
    inspectionsRes.error ||
    acceptedInspectionsRes.error ||
    acceptedOrdersRes.error ||
    rejectedOrdersRes.error
  ) {
    throw new Error("Ringkasan metrik operasional admin belum bisa dimuat.");
  }

  const farmerCount = farmersRes.count ?? 0;
  const buyerCount = buyersRes.count ?? 0;
  const pendingCount = pendingUsersRes.count ?? 0;
  const publishedLotsCount = publishedLotsRes.count ?? 0;
  const rejectedOrderCount = rejectedOrdersRes.count ?? 0;

  const inspectionCount = inspectionsRes.count ?? 0;
  const acceptedInspections = acceptedInspectionsRes.count ?? 0;
  const gradeMatchRate =
    inspectionCount > 0 ? Math.round((acceptedInspections / inspectionCount) * 100) : null;

  const rescuedKg = (acceptedOrdersRes.data ?? []).reduce(
    (sum, row) => sum + Number(row.quantity_kg ?? 0),
    0,
  );

  const auditLogs = auditLogsRes.data ?? [];

  return (
    <div className="space-y-6">
      {/* Deep-Forest Operational Strip */}
      <header className="rounded-2xl bg-[#014F2F] text-[#FEFEFE] p-6 flex flex-wrap items-center justify-between gap-6">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-2.5">
            <span aria-hidden="true" className="h-[2px] w-6 bg-[#65AF3E]" />
            <span className="font-mono text-[11px] font-bold uppercase tracking-[0.18em] text-[#8FD16A]">
              Kendali Operasional Nirsisa
            </span>
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-[-0.02em]">
            Ringkasan Panel Admin SINTAS
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            href={APP_ROUTES.ADMIN_VERIFICATION}
            className="inline-flex items-center gap-2 rounded-xl bg-[#65AF3E] px-4 py-2.5 text-xs sm:text-sm font-semibold text-[#FEFEFE] hover:bg-[#8FD16A] hover:text-[#072E1B] transition-colors"
          >
            <UserCheck size={16} aria-hidden="true" />
            <span>Antrean Verifikasi ({pendingCount})</span>
          </Link>
          <Link
            href={APP_ROUTES.ADMIN_DISPUTES}
            className="inline-flex items-center gap-2 rounded-xl border border-[#FEFEFE]/25 bg-[#0B6B3A] px-4 py-2.5 text-xs sm:text-sm font-semibold text-[#FEFEFE] hover:bg-[#072E1B] transition-colors"
          >
            <Scale size={16} aria-hidden="true" />
            <span>Sengketa ({rejectedOrderCount})</span>
          </Link>
        </div>
      </header>

      {/* Primary Operational Metrics Grid (100% Real Database Figures) */}
      <section aria-label="Metrik operasional MVP" className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <AdminMetricCard
          label="Petani & Pembeli Terdaftar"
          value={formatNumber(farmerCount + buyerCount)}
          hint={`${formatNumber(farmerCount)} petani · ${formatNumber(buyerCount)} pembeli`}
          icon={Users}
          href={APP_ROUTES.ADMIN_VERIFICATION}
          actionLabel="Kelola"
        />

        <AdminMetricCard
          label="Lot Tayang di Peta"
          value={formatNumber(publishedLotsCount)}
          hint="Lot berstatus published dengan stok > 0 kg"
          icon={Package}
          tone="accent"
          href={APP_ROUTES.MAP}
          actionLabel="Lihat Peta"
        />

        <AdminMetricCard
          label="Rasio Diterima Sesuai Grade"
          value={gradeMatchRate !== null ? `${gradeMatchRate}%` : "Belum ada"}
          hint={
            inspectionCount > 0
              ? `${acceptedInspections} diterima dari ${inspectionCount} inspeksi pembeli`
              : "Menunggu inspeksi serah terima pertama"
          }
          icon={ClipboardCheck}
          href={APP_ROUTES.ADMIN_DISPUTES}
          actionLabel="Evaluasi"
        />

        <AdminMetricCard
          label="Volume Terselamatkan"
          value={`${formatNumber(rescuedKg)} kg`}
          hint="Total panen diterima pembeli via SINTAS"
          icon={Sprout}
          tone={rejectedOrderCount > 0 ? "warning" : "default"}
          href={APP_ROUTES.ADMIN_REFERENCE_PRICES}
          actionLabel="Harga Acuan"
        />
      </section>

      {/* Operational Action Shortcuts & Audit Trail */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Immediate Operational Workspaces */}
        <section className="lg:col-span-5 rounded-2xl border border-[#C4DEC9] bg-[#FEFEFE] overflow-hidden">
          <div className="px-5 py-3.5 bg-[#EBF4EC]/55 border-b border-[#C4DEC9]">
            <h2 className="font-mono text-xs font-bold uppercase tracking-[0.14em] text-[#014F2F]">
              Tugas Prioritas Admin
            </h2>
          </div>

          <div className="divide-y divide-[#C4DEC9]/70">
            <Link
              href={APP_ROUTES.ADMIN_VERIFICATION}
              className="p-4 sm:p-5 flex items-center justify-between gap-3 hover:bg-[#EBF4EC]/30 transition-colors"
            >
              <div className="flex items-start gap-3 min-w-0">
                <span className="size-9 rounded-xl bg-[#EBF4EC] text-[#014F2F] inline-flex items-center justify-center shrink-0">
                  <UserCheck size={17} aria-hidden="true" />
                </span>
                <div className="space-y-0.5">
                  <p className="text-sm font-bold text-[#072E1B]">
                    Verifikasi Akun Baru ({pendingCount} menunggu)
                  </p>
                  <p className="text-xs text-[#567564]">
                    Periksa kelompok tani dan segmen pembeli sebelum aktif penuh.
                  </p>
                </div>
              </div>
              <ArrowRight size={16} className="text-[#014F2F] shrink-0" aria-hidden="true" />
            </Link>

            <Link
              href={APP_ROUTES.ADMIN_REFERENCE_PRICES}
              className="p-4 sm:p-5 flex items-center justify-between gap-3 hover:bg-[#EBF4EC]/30 transition-colors"
            >
              <div className="flex items-start gap-3 min-w-0">
                <span className="size-9 rounded-xl bg-[#EBF4EC] text-[#014F2F] inline-flex items-center justify-center shrink-0">
                  <Tag size={17} aria-hidden="true" />
                </span>
                <div className="space-y-0.5">
                  <p className="text-sm font-bold text-[#072E1B]">
                    Perbarui Harga Acuan Wilayah
                  </p>
                  <p className="text-xs text-[#567564]">
                    Kalibrasi harga pasar dan faktor pasokan untuk mesin rekomendasi harga.
                  </p>
                </div>
              </div>
              <ArrowRight size={16} className="text-[#014F2F] shrink-0" aria-hidden="true" />
            </Link>

            <Link
              href={APP_ROUTES.ADMIN_DISPUTES}
              className="p-4 sm:p-5 flex items-center justify-between gap-3 hover:bg-[#EBF4EC]/30 transition-colors"
            >
              <div className="flex items-start gap-3 min-w-0">
                <span className="size-9 rounded-xl bg-[#FDF8EE] text-[#8C5A10] border border-[#D48C2A]/40 inline-flex items-center justify-center shrink-0">
                  <Scale size={17} aria-hidden="true" />
                </span>
                <div className="space-y-0.5">
                  <p className="text-sm font-bold text-[#072E1B]">
                    Resolusi Sengketa & Koreksi Grade AI ({rejectedOrderCount})
                  </p>
                  <p className="text-xs text-[#567564]">
                    Bandingkan foto panen petani vs foto bukti penolakan pembeli.
                  </p>
                </div>
              </div>
              <ArrowRight size={16} className="text-[#014F2F] shrink-0" aria-hidden="true" />
            </Link>
          </div>
        </section>

        {/* Right: Recent Immutable Audit Log */}
        <section className="lg:col-span-7 rounded-2xl border border-[#C4DEC9] bg-[#FEFEFE] overflow-hidden">
          <div className="px-5 py-3.5 bg-[#EBF4EC]/55 border-b border-[#C4DEC9] flex items-center justify-between gap-2">
            <div className="inline-flex items-center gap-2">
              <History size={15} className="text-[#014F2F]" aria-hidden="true" />
              <h2 className="font-mono text-xs font-bold uppercase tracking-[0.14em] text-[#014F2F]">
                Log Audit Operasional Terbaru
              </h2>
            </div>
            <span className="font-mono text-[11px] text-[#567564] tabular-nums">
              {auditLogs.length} entri
            </span>
          </div>

          {auditLogs.length === 0 ? (
            <EmptyState
              icon={History}
              size="sm"
              title="Belum ada riwayat aksi admin"
              description="Setiap verifikasi akun, pembaruan harga acuan, koreksi grade AI, dan resolusi sengketa akan tercatat otomatis di sini."
            />
          ) : (
            <div className="divide-y divide-[#C4DEC9]/70">
              {auditLogs.map((log) => (
                <div
                  key={log.id}
                  className="px-5 py-3.5 flex flex-wrap items-center justify-between gap-2 text-xs"
                >
                  <div className="space-y-0.5 min-w-0">
                    <p className="font-semibold text-[#072E1B]">
                      {AUDIT_ACTION_LABELS[log.action] ?? log.action}
                    </p>
                    <p className="font-mono text-[11px] text-[#567564] truncate">
                      Tabel: {log.target_table}
                    </p>
                  </div>
                  <span className="font-mono text-[11px] text-[#567564] tabular-nums shrink-0">
                    {formatWibDateTime(log.created_at)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

export default function AdminDashboardPage() {
  return (
    <Suspense fallback={<AppPageSkeleton />}>
      <AdminDashboardContent />
    </Suspense>
  );
}

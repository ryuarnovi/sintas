/**
 * @file Admin Account Verification Page (/sintas/admin/verifikasi) - Queue of pending, verified, and rejected farmer/buyer accounts with audit-logged decisions.
 */

import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { BadgeCheck, Clock, ShieldX, UserCheck } from "lucide-react";
import { EmptyState } from "@/components/feedback/EmptyState";
import { AppPageSkeleton } from "@/components/feedback/PageSkeletons";
import { VerificationQueueActions } from "@/components/forms/VerificationQueueActions";
import { APP_ROUTES } from "@/constants/routes";
import { BUYER_SEGMENT_MAP } from "@/constants/segments";
import { formatWibDateTime } from "@/lib/format";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { cn } from "@/lib/utils";
import type { BuyerSegmentId, VerificationStatus } from "@/types/domain";

export const metadata: Metadata = {
  title: "Verifikasi Akun · Admin SINTAS",
  description: "Verifikasi atau tolak akun petani dan pembeli baru yang mendaftar ke platform SINTAS.",
};

type VerificationFilter = VerificationStatus | "all";

interface AdminVerificationPageProps {
  readonly searchParams: Promise<
    Readonly<Record<string, string | readonly string[] | undefined>>
  >;
}

const STATUS_BADGE: Readonly<
  Record<VerificationStatus, { readonly label: string; readonly className: string }>
> = {
  pending: {
    label: "Menunggu Verifikasi",
    className: "border-[#D48C2A]/45 bg-[#FDF8EE] text-[#7A4B10]",
  },
  verified: {
    label: "Terverifikasi",
    className: "border-[#65AF3E]/45 bg-[#EBF4EC] text-[#014F2F]",
  },
  rejected: {
    label: "Ditolak",
    className: "border-red-300 bg-red-50 text-red-900",
  },
};

const ROLE_LABEL: Readonly<Record<string, string>> = {
  farmer: "Petani",
  buyer: "Pembeli",
  admin: "Admin",
};

function resolveFilter(raw: string | readonly string[] | undefined): VerificationFilter {
  const val = Array.isArray(raw) ? raw[0] : raw;
  if (val === "verified" || val === "rejected" || val === "all") {
    return val;
  }
  return "pending";
}

function resolveSegmentLabel(raw: string | null): string | null {
  if (!raw || !(raw in BUYER_SEGMENT_MAP)) {
    return null;
  }
  return BUYER_SEGMENT_MAP[raw as BuyerSegmentId].label;
}

async function VerificationContent({ searchParams }: AdminVerificationPageProps) {
  const resolvedParams = await searchParams;
  const activeFilter = resolveFilter(resolvedParams.status);

  const adminClient = createAdminSupabaseClient();

  let query = adminClient
    .from("profiles")
    .select(
      "id, full_name, role, farmer_group, buyer_segment, verification_status, created_at",
    )
    .neq("role", "admin")
    .order("created_at", { ascending: false })
    .limit(100);

  if (activeFilter !== "all") {
    query = query.eq("verification_status", activeFilter);
  }

  const [profilesRes, pendingCountRes, verifiedCountRes, rejectedCountRes] =
    await Promise.all([
      query,
      adminClient
        .from("profiles")
        .select("id", { count: "exact", head: true })
        .neq("role", "admin")
        .eq("verification_status", "pending"),
      adminClient
        .from("profiles")
        .select("id", { count: "exact", head: true })
        .neq("role", "admin")
        .eq("verification_status", "verified"),
      adminClient
        .from("profiles")
        .select("id", { count: "exact", head: true })
        .neq("role", "admin")
        .eq("verification_status", "rejected"),
    ]);

  if (profilesRes.error) {
    throw new Error("Daftar akun verifikasi belum bisa dimuat.");
  }

  const profiles = profilesRes.data ?? [];
  const profileIds = profiles.map((p) => p.id);
  const contactsRes =
    profileIds.length > 0
      ? await adminClient
          .from("profile_contacts")
          .select("profile_id, phone, whatsapp_number")
          .in("profile_id", profileIds)
      : { data: [] };

  const contactById = new Map(
    (contactsRes.data ?? []).map((c) => [c.profile_id, c]),
  );

  const pendingCount = pendingCountRes.count ?? 0;
  const verifiedCount = verifiedCountRes.count ?? 0;
  const rejectedCount = rejectedCountRes.count ?? 0;

  return (
    <div className="space-y-6">
      <header className="rounded-2xl border border-[#C4DEC9] bg-[#FEFEFE] p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <p className="font-mono text-[11px] font-bold uppercase tracking-[0.16em] text-[#014F2F]">
            Kepercayaan & Identitas Pengguna
          </p>
          <h1 className="font-display text-2xl font-bold text-[#072E1B]">
            Verifikasi Akun Petani & Pembeli
          </h1>
          <p className="text-xs sm:text-sm text-[#355242]">
            Akun terverifikasi mendapat lencana kepercayaan pada marker peta dan halaman pesanan.
          </p>
        </div>

        <div className="inline-flex rounded-xl border border-[#C4DEC9] bg-[#EBF4EC]/55 p-1 gap-1">
          {(
            [
              { id: "pending", label: "Menunggu", count: pendingCount },
              { id: "verified", label: "Terverifikasi", count: verifiedCount },
              { id: "rejected", label: "Ditolak", count: rejectedCount },
              {
                id: "all",
                label: "Semua",
                count: pendingCount + verifiedCount + rejectedCount,
              },
            ] as const
          ).map((tab) => {
            const selected = activeFilter === tab.id;
            const href =
              tab.id === "pending"
                ? APP_ROUTES.ADMIN_VERIFICATION
                : `${APP_ROUTES.ADMIN_VERIFICATION}?status=${tab.id}`;

            return (
              <Link
                key={tab.id}
                href={href}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors",
                  selected
                    ? "bg-[#014F2F] text-[#FEFEFE]"
                    : "text-[#355242] hover:text-[#072E1B]",
                )}
              >
                <span>{tab.label}</span>
                <span
                  className={cn(
                    "rounded-md px-1.5 py-0.5 font-mono text-[10px] font-bold tabular-nums",
                    selected
                      ? "bg-[#0B6B3A] text-[#FEFEFE]"
                      : "bg-[#FEFEFE] text-[#355242]",
                  )}
                >
                  {tab.count}
                </span>
              </Link>
            );
          })}
        </div>
      </header>

      <section className="rounded-2xl border border-[#C4DEC9] bg-[#FEFEFE] overflow-hidden">
        {profiles.length === 0 ? (
          <EmptyState
            icon={UserCheck}
            title={
              activeFilter === "pending"
                ? "Tidak ada antrean akun menunggu verifikasi"
                : "Belum ada akun pada filter status ini"
            }
            description={
              activeFilter === "pending"
                ? "Semua akun pendaftar baru sudah diproses. Buka tab Terverifikasi atau Semua untuk meninjau ulang riwayat."
                : "Pilih tab status lain untuk melihat daftar akun terdaftar."
            }
          />
        ) : (
          <div className="divide-y divide-[#C4DEC9]/75">
            {profiles.map((item) => {
              const badge = STATUS_BADGE[item.verification_status];
              const contact = contactById.get(item.id);
              const segmentLabel = resolveSegmentLabel(item.buyer_segment);

              return (
                <article
                  key={item.id}
                  className="p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:bg-[#EBF4EC]/20 transition-colors"
                >
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-[11px] font-bold uppercase tracking-wider rounded-md bg-[#EBF4EC] text-[#014F2F] px-2 py-0.5">
                        {ROLE_LABEL[item.role] ?? item.role}
                      </span>
                      <span
                        className={cn(
                          "inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-semibold",
                          badge.className,
                        )}
                      >
                        {item.verification_status === "verified" ? (
                          <BadgeCheck size={12} aria-hidden="true" />
                        ) : item.verification_status === "rejected" ? (
                          <ShieldX size={12} aria-hidden="true" />
                        ) : (
                          <Clock size={12} aria-hidden="true" />
                        )}
                        <span>{badge.label}</span>
                      </span>
                      <span className="font-mono text-[11px] text-[#567564] tabular-nums">
                        Daftar {formatWibDateTime(item.created_at)}
                      </span>
                    </div>

                    <h2 className="font-display text-base font-bold text-[#072E1B]">
                      {item.full_name || "Pengguna SINTAS"}
                    </h2>

                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#355242]">
                      {item.farmer_group ? (
                        <span>Kelompok tani: {item.farmer_group}</span>
                      ) : null}
                      {segmentLabel ? <span>Segmen: {segmentLabel}</span> : null}
                      {contact?.phone || contact?.whatsapp_number ? (
                        <span className="font-mono">
                          Kontak: {contact.whatsapp_number ?? contact.phone}
                        </span>
                      ) : (
                        <span className="text-[#567564]">Kontak belum diisi</span>
                      )}
                    </div>
                  </div>

                  <VerificationQueueActions
                    profileId={item.id}
                    fullName={item.full_name || "Pengguna SINTAS"}
                    currentStatus={item.verification_status}
                  />
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}

export default function AdminVerificationPage({
  searchParams,
}: AdminVerificationPageProps) {
  return (
    <Suspense fallback={<AppPageSkeleton />}>
      <VerificationContent searchParams={searchParams} />
    </Suspense>
  );
}

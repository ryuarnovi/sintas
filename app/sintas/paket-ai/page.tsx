/**
 * @file AI Plans Page (/sintas/paket-ai) - Full-width farmer AI quota dashboard, 3-tier plan comparison, matrix, and transparent billing FAQ.
 */

import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import {
  ArrowLeft,
  CalendarClock,
  Check,
  CheckCircle2,
  ChevronDown,
  Clock,
  Layers,
  PlusCircle,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Zap,
} from "lucide-react";
import { AppPageSkeleton } from "@/components/feedback/PageSkeletons";
import { AiPlanCheckoutButton } from "@/components/forms/AiPlanCheckoutButton";
import {
  AI_PLAN_DURATION_DAYS,
  AI_PLAN_IDS,
  AI_PLANS,
  FREE_DAILY_AI_QUOTA,
} from "@/constants/aiPlans";
import { APP_ROUTES, PUBLIC_ROUTES } from "@/constants/routes";
import { getAiQuotaStatus } from "@/lib/ai/quota";
import { getAuthContext } from "@/lib/auth/session";
import { formatRupiah } from "@/lib/format";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Paket AI - SINTAS",
  description:
    "Tingkatkan kuota harian penilaian mutu AI untuk mempercepat grading dan penayangan lot panen petani SINTAS.",
};

interface AiPlansPageProps {
  readonly searchParams: Promise<Readonly<Record<string, string | string[] | undefined>>>;
}

interface PlanComparisonRow {
  readonly label: string;
  readonly free: string;
  readonly starter: string;
  readonly pro: string;
  readonly business: string;
}

const PLAN_COMPARISON_ROWS: readonly PlanComparisonRow[] = [
  {
    label: "Kuota penilaian AI per hari",
    free: `${FREE_DAILY_AI_QUOTA} penilaian`,
    starter: `${AI_PLANS.starter.dailyLimit} penilaian`,
    pro: `${AI_PLANS.pro.dailyLimit} penilaian`,
    business: `${AI_PLANS.business.dailyLimit} penilaian`,
  },
  {
    label: "Kapasitas maksimal 30 hari",
    free: `${FREE_DAILY_AI_QUOTA * AI_PLAN_DURATION_DAYS} penilaian`,
    starter: `${AI_PLANS.starter.dailyLimit * AI_PLAN_DURATION_DAYS} penilaian`,
    pro: `${(AI_PLANS.pro.dailyLimit * AI_PLAN_DURATION_DAYS).toLocaleString("id-ID")} penilaian`,
    business: `${(AI_PLANS.business.dailyLimit * AI_PLAN_DURATION_DAYS).toLocaleString("id-ID")} penilaian`,
  },
  {
    label: "Estimasi biaya per hari",
    free: "Gratis",
    starter: formatRupiah(Math.round(AI_PLANS.starter.priceIdr / AI_PLAN_DURATION_DAYS)),
    pro: formatRupiah(Math.round(AI_PLANS.pro.priceIdr / AI_PLAN_DURATION_DAYS)),
    business: formatRupiah(Math.round(AI_PLANS.business.priceIdr / AI_PLAN_DURATION_DAYS)),
  },
  {
    label: "Penilaian mutu AI Grade A sampai D",
    free: "Termasuk",
    starter: "Termasuk",
    pro: "Termasuk",
    business: "Termasuk",
  },
  {
    label: "Tangga harga otomatis lintas grade",
    free: "Termasuk",
    starter: "Termasuk",
    pro: "Termasuk",
    business: "Termasuk",
  },
  {
    label: "Reset kuota otomatis pukul 00.00 WIB",
    free: "Setiap hari",
    starter: "Setiap hari",
    pro: "Setiap hari",
    business: "Setiap hari",
  },
  {
    label: "Skala operasional ideal",
    free: "Coba fitur & panen ringan",
    starter: "Petani mandiri",
    pro: "Petani multi-komoditas",
    business: "Kelompok tani & poktan",
  },
] as const;

const BILLING_FAQ_ITEMS = [
  {
    question: "Apakah paket ini memperpanjang otomatis atau memotong saldo setiap bulan?",
    answer:
      "Tidak. Pembayaran dilakukan satu kali untuk masa aktif 30 hari tanpa auto-debit. Jika masa aktif selesai, akun Anda otomatis kembali ke kuota gratis 5 penilaian per hari tanpa menghapus lot panen yang sedang tayang.",
  },
  {
    question: "Kapan kuota harian bertambah setelah pembayaran selesai?",
    answer:
      "Begitu pembayaran terkonfirmasi oleh sistem pembayaran, batas kuota harian Anda langsung bertambah secara otomatis dan bisa segera dipakai untuk membuat posting lot baru.",
  },
  {
    question: "Apakah sisa kuota hari ini bisa diakumulasi ke hari berikutnya?",
    answer:
      "Kuota AI dihitung per hari kalender WIB dan di-reset penuh kembali setiap pukul 00.00 WIB sesuai batas paket yang sedang aktif.",
  },
] as const;

function formatJakartaDate(isoDate: string): string {
  return new Intl.DateTimeFormat("id-ID", {
    dateStyle: "long",
    timeZone: "Asia/Jakarta",
  }).format(new Date(isoDate));
}

async function AiPlansContent({ searchParams }: AiPlansPageProps) {
  const auth = await getAuthContext();
  if (!auth) {
    redirect(PUBLIC_ROUTES.LOGIN);
  }
  if (auth.profile?.role !== "farmer") {
    redirect(APP_ROUTES.MAP);
  }

  const [quota, params] = await Promise.all([getAiQuotaStatus(auth.supabase), searchParams]);
  const activePlan = quota.activePlan ? AI_PLANS[quota.activePlan] : null;
  const usageRatio =
    quota.dailyLimit > 0 ? Math.min(100, Math.round((quota.usedToday / quota.dailyLimit) * 100)) : 100;
  const isExhausted = quota.remaining === 0;
  const isLow = !isExhausted && quota.remaining <= Math.max(1, Math.ceil(quota.dailyLimit * 0.2));

  return (
    <div className="space-y-8">
      {/* Top Breadcrumb & Quick Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href={APP_ROUTES.MY_LOTS}
          className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-[#355242] hover:text-[#014F2F] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#014F2F] rounded-lg px-1 py-0.5"
        >
          <ArrowLeft size={15} aria-hidden="true" />
          <span>Kembali ke Lot Saya</span>
        </Link>

        <Link
          href={APP_ROUTES.LOT_NEW}
          className="inline-flex items-center gap-1.5 rounded-xl border border-[#C4DEC9] bg-[#FEFEFE] px-3.5 py-2 text-xs font-semibold text-[#014F2F] hover:border-[#014F2F] hover:bg-[#EBF4EC]/60 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#014F2F]"
        >
          <PlusCircle size={14} aria-hidden="true" />
          <span>Posting Lot Baru</span>
        </Link>
      </div>

      {/* Hero Banner with Live Quota Telemetry */}
      <header className="relative overflow-hidden rounded-3xl border border-[#014F2F] bg-[#072E1B] text-[#FEFEFE] p-6 sm:p-8 lg:p-10 shadow-[0_24px_60px_-24px_rgba(7,46,27,0.45)]">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-24 -top-24 size-72 rounded-full bg-[#65AF3E]/20 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -left-20 -bottom-24 size-64 rounded-full bg-[#0B6B3A]/45 blur-3xl"
        />

        <div className="relative grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-center">
          <div className="lg:col-span-7 space-y-4">
            <div className="inline-flex items-center gap-2.5">
              <span aria-hidden="true" className="h-[2px] w-7 bg-[#65AF3E]" />
              <span className="font-mono text-[11px] font-bold uppercase tracking-[0.18em] text-[#A8DF8E]">
                Manajemen Kuota AI · Khusus Petani
              </span>
            </div>

            <h1 className="font-display text-2xl sm:text-3xl lg:text-4xl font-bold tracking-[-0.025em] leading-[1.15] text-[#FEFEFE]">
              Tingkatkan Kapasitas Penilaian Mutu AI Sesuai Ritme Panen Anda
            </h1>

            <p className="text-sm sm:text-base leading-relaxed text-[#D6EBD9]/90 max-w-2xl">
              Setiap akun petani mendapat {FREE_DAILY_AI_QUOTA} penilaian AI gratis per hari untuk
              grading otomatis Grade A sampai D dan penyusunan tangga harga. Upgrade paket 30 hari
              agar posting panen harian berjalan tanpa jeda.
            </p>

            <div className="flex flex-wrap items-center gap-2.5 pt-1 text-xs text-[#D6EBD9]">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#FEFEFE]/15 bg-[#FEFEFE]/8 px-3 py-1.5">
                <CalendarClock size={13} className="text-[#65AF3E]" aria-hidden="true" />
                <span>Masa aktif {AI_PLAN_DURATION_DAYS} hari</span>
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#FEFEFE]/15 bg-[#FEFEFE]/8 px-3 py-1.5">
                <ShieldCheck size={13} className="text-[#65AF3E]" aria-hidden="true" />
                <span>Bayar sekali tanpa auto-debit</span>
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#FEFEFE]/15 bg-[#FEFEFE]/8 px-3 py-1.5">
                <Clock size={13} className="text-[#65AF3E]" aria-hidden="true" />
                <span>Reset otomatis 00.00 WIB</span>
              </span>
            </div>
          </div>

          {/* Live Daily Quota Telemetry Card */}
          <div className="lg:col-span-5">
            <div className="rounded-2xl border border-[#FEFEFE]/15 bg-[#014F2F]/75 backdrop-blur-md p-5 sm:p-6 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#D6EBD9]">
                  Status Kuota Hari Ini
                </span>
                <span
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider",
                    activePlan
                      ? "bg-[#65AF3E] text-[#072E1B]"
                      : "border border-[#FEFEFE]/20 bg-[#FEFEFE]/10 text-[#FEFEFE]",
                  )}
                >
                  <Sparkles size={11} aria-hidden="true" />
                  <span>{activePlan ? `Paket ${activePlan.label}` : "Paket Gratis"}</span>
                </span>
              </div>

              <div className="flex items-end justify-between gap-4">
                <div>
                  <p className="font-display text-3xl sm:text-4xl font-bold tracking-[-0.03em] text-[#FEFEFE] tabular-nums">
                    {quota.remaining}
                    <span className="ml-1.5 font-sans text-base font-medium text-[#D6EBD9]/80">
                      / {quota.dailyLimit} tersisa
                    </span>
                  </p>
                  <p className="mt-1 text-xs text-[#D6EBD9]/85 tabular-nums">
                    {quota.usedToday} dari {quota.dailyLimit} penilaian terpakai hari ini
                  </p>
                </div>

                <span
                  className={cn(
                    "shrink-0 rounded-lg px-2.5 py-1 font-mono text-[11px] font-bold",
                    isExhausted
                      ? "bg-[#DC2626]/25 text-[#FECACA] border border-[#F87171]/40"
                      : isLow
                        ? "bg-[#D97706]/25 text-[#FDE68A] border border-[#FBBF24]/40"
                        : "bg-[#65AF3E]/25 text-[#D6EBD9] border border-[#65AF3E]/45",
                  )}
                >
                  {isExhausted ? "Habis" : isLow ? "Menipis" : "Siap Pakai"}
                </span>
              </div>

              <div className="space-y-2">
                <div
                  role="progressbar"
                  aria-label="Persentase pemakaian kuota AI hari ini"
                  aria-valuenow={quota.usedToday}
                  aria-valuemin={0}
                  aria-valuemax={quota.dailyLimit}
                  className="h-2.5 w-full overflow-hidden rounded-full bg-[#072E1B]/75"
                >
                  <div
                    className={cn(
                      "h-full rounded-full transition-all duration-300",
                      isExhausted
                        ? "bg-[#EF4444]"
                        : isLow
                          ? "bg-[#F59E0B]"
                          : "bg-[#65AF3E]",
                    )}
                    style={{ width: `${usageRatio}%` }}
                  />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#D6EBD9]/85">
                  <span>Pemakaian {usageRatio}%</span>
                  <span>
                    {activePlan && quota.planEndsAt
                      ? `Aktif s.d. ${formatJakartaDate(quota.planEndsAt)}`
                      : "Reset harian 00.00 WIB"}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* Post-Checkout Confirmation Notice */}
      {params.status === "finish" ? (
        <div
          role="status"
          className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-2xl border border-[#65AF3E] bg-[#EBF4EC] px-5 py-4 text-[#072E1B]"
        >
          <div className="flex items-start gap-3">
            <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-xl bg-[#014F2F] text-[#FEFEFE] mt-0.5">
              <CheckCircle2 size={18} aria-hidden="true" />
            </span>
            <div className="space-y-0.5">
              <p className="text-sm font-bold text-[#072E1B]">
                Pembayaran sedang diverifikasi
              </p>
              <p className="text-xs sm:text-sm text-[#355242]">
                Kuota harian AI Anda akan langsung bertambah begitu konfirmasi diterima. Muat ulang
                halaman beberapa saat lagi untuk melihat status terbaru.
              </p>
            </div>
          </div>

          <Link
            href={APP_ROUTES.AI_PLANS}
            className="inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-xl border border-[#014F2F] bg-[#FEFEFE] px-4 text-xs font-semibold text-[#014F2F] hover:bg-[#DCECE0] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#014F2F]"
          >
            <RefreshCw size={14} aria-hidden="true" />
            <span>Muat Ulang Status</span>
          </Link>
        </div>
      ) : null}

      {/* 3-Tier Plan Showcase Cards */}
      <section aria-labelledby="pilihan-paket-heading" className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="space-y-1">
            <p className="font-mono text-[11px] font-bold uppercase tracking-[0.16em] text-[#014F2F]">
              Pilih Kapasitas Harian
            </p>
            <h2
              id="pilihan-paket-heading"
              className="font-display text-xl sm:text-2xl font-bold tracking-[-0.02em] text-[#072E1B]"
            >
              Paket Kuota AI 30 Hari
            </h2>
          </div>
          <p className="text-xs sm:text-sm text-[#355242]">
            Semua paket mencakup penilaian foto AI, estimasi umur segar, dan tangga harga Grade A
            sampai D.
          </p>
        </div>

        <ul className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-stretch">
          {AI_PLAN_IDS.map((id) => {
            const plan = AI_PLANS[id];
            const isCurrentPlan = quota.activePlan === plan.id;
            const monthlyCap = plan.dailyLimit * AI_PLAN_DURATION_DAYS;
            const dailyCost = Math.round(plan.priceIdr / AI_PLAN_DURATION_DAYS);
            const multiplier = Math.round(plan.dailyLimit / FREE_DAILY_AI_QUOTA);
            const isDarkFeatured = plan.highlighted;

            return (
              <li
                key={id}
                className={cn(
                  "relative flex flex-col justify-between rounded-3xl p-6 sm:p-7 transition-all duration-200",
                  isDarkFeatured
                    ? "border-2 border-[#65AF3E] bg-[#072E1B] text-[#FEFEFE] shadow-[0_24px_56px_-18px_rgba(7,46,27,0.42)] lg:-translate-y-1"
                    : "border border-[#C4DEC9] bg-[#FEFEFE] text-[#072E1B] hover:border-[#0B6B3A]/60 hover:shadow-[0_18px_40px_-20px_rgba(1,79,47,0.2)]",
                )}
              >
                <div className="space-y-5">
                  {/* Card Top Row: Plan Name + Badges */}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span
                        className={cn(
                          "inline-flex size-8 items-center justify-center rounded-xl",
                          isDarkFeatured
                            ? "bg-[#65AF3E]/20 text-[#A8DF8E]"
                            : "bg-[#EBF4EC] text-[#014F2F]",
                        )}
                      >
                        {isDarkFeatured ? (
                          <Zap size={16} aria-hidden="true" />
                        ) : (
                          <Layers size={16} aria-hidden="true" />
                        )}
                      </span>
                      <span className="font-display text-lg font-bold tracking-[-0.015em]">
                        Paket {plan.label}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      {isCurrentPlan ? (
                        <span
                          className={cn(
                            "rounded-full px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider",
                            isDarkFeatured
                              ? "bg-[#FEFEFE] text-[#072E1B]"
                              : "bg-[#014F2F] text-[#FEFEFE]",
                          )}
                        >
                          Aktif
                        </span>
                      ) : null}
                      {plan.badge ? (
                        <span
                          className={cn(
                            "rounded-full px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider",
                            isDarkFeatured
                              ? "bg-[#65AF3E] text-[#072E1B]"
                              : "border border-[#C4DEC9] bg-[#EBF4EC] text-[#014F2F]",
                          )}
                        >
                          {plan.badge}
                        </span>
                      ) : null}
                    </div>
                  </div>

                  {/* Tagline */}
                  <p
                    className={cn(
                      "text-xs sm:text-sm leading-relaxed",
                      isDarkFeatured ? "text-[#D6EBD9]/90" : "text-[#355242]",
                    )}
                  >
                    {plan.tagline}
                  </p>

                  {/* Price Block */}
                  <div
                    className={cn(
                      "rounded-2xl border p-4 space-y-2",
                      isDarkFeatured
                        ? "border-[#FEFEFE]/12 bg-[#014F2F]/60"
                        : "border-[#DCECE0] bg-[#EBF4EC]/45",
                    )}
                  >
                    <div className="flex items-baseline gap-1.5">
                      <span className="font-display text-3xl font-bold tracking-[-0.03em] tabular-nums">
                        {formatRupiah(plan.priceIdr)}
                      </span>
                      <span
                        className={cn(
                          "text-xs font-medium",
                          isDarkFeatured ? "text-[#D6EBD9]/80" : "text-[#4A6857]",
                        )}
                      >
                        / {AI_PLAN_DURATION_DAYS} hari
                      </span>
                    </div>

                    <div
                      className={cn(
                        "flex flex-wrap items-center justify-between gap-2 pt-2 border-t text-xs tabular-nums",
                        isDarkFeatured
                          ? "border-[#FEFEFE]/12 text-[#D6EBD9]"
                          : "border-[#C4DEC9]/80 text-[#355242]",
                      )}
                    >
                      <span>
                        <strong
                          className={cn(
                            "font-mono font-bold",
                            isDarkFeatured ? "text-[#A8DF8E]" : "text-[#014F2F]",
                          )}
                        >
                          {plan.dailyLimit}x / hari
                        </strong>{" "}
                        ({multiplier}x gratis)
                      </span>
                      <span className="font-mono text-[11px]">
                        ≈ {formatRupiah(dailyCost)}/hari
                      </span>
                    </div>
                  </div>

                  {/* Feature List */}
                  <div className="space-y-2.5">
                    <p
                      className={cn(
                        "font-mono text-[10px] font-bold uppercase tracking-[0.14em]",
                        isDarkFeatured ? "text-[#A8DF8E]" : "text-[#4A6857]",
                      )}
                    >
                      Termasuk dalam paket (maks. {monthlyCap.toLocaleString("id-ID")} / 30 hari)
                    </p>
                    <ul className="space-y-2.5 text-xs sm:text-sm">
                      {plan.features.map((feature) => (
                        <li key={feature} className="flex items-start gap-2.5">
                          <span
                            className={cn(
                              "mt-0.5 inline-flex size-4 shrink-0 items-center justify-center rounded-full",
                              isDarkFeatured
                                ? "bg-[#65AF3E]/25 text-[#A8DF8E]"
                                : "bg-[#EBF4EC] text-[#014F2F]",
                            )}
                          >
                            <Check size={11} strokeWidth={3} aria-hidden="true" />
                          </span>
                          <span
                            className={cn(
                              "leading-snug",
                              isDarkFeatured ? "text-[#EBF4EC]" : "text-[#355242]",
                            )}
                          >
                            {feature}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>

                {/* Card Footer CTA */}
                <div className="pt-6 mt-6 border-t border-current/10 space-y-2">
                  <AiPlanCheckoutButton
                    planId={plan.id}
                    label={plan.label}
                    highlighted={isDarkFeatured}
                    isCurrentPlan={isCurrentPlan}
                  />
                  <p
                    className={cn(
                      "text-center text-[11px]",
                      isDarkFeatured ? "text-[#D6EBD9]/75" : "text-[#4A6857]",
                    )}
                  >
                    Target pengguna: {plan.audience}
                  </p>
                </div>
              </li>
            );
          })}
        </ul>
      </section>

      {/* Feature Comparison Matrix */}
      <section aria-labelledby="perbandingan-paket-heading" className="space-y-4">
        <div className="space-y-1">
          <p className="font-mono text-[11px] font-bold uppercase tracking-[0.16em] text-[#014F2F]">
            Transparansi Kuota
          </p>
          <h2
            id="perbandingan-paket-heading"
            className="font-display text-xl font-bold tracking-[-0.02em] text-[#072E1B]"
          >
            Perbandingan Lengkap Kuota Gratis vs Berbayar
          </h2>
        </div>

        <div className="overflow-x-auto rounded-2xl border border-[#C4DEC9] bg-[#FEFEFE]">
          <table className="w-full min-w-[680px] border-collapse text-left text-xs sm:text-sm">
            <thead>
              <tr className="border-b border-[#C4DEC9] bg-[#EBF4EC]/60 text-[#072E1B]">
                <th scope="col" className="py-3.5 px-4 font-semibold">
                  Parameter
                </th>
                <th scope="col" className="py-3.5 px-4 font-semibold text-[#355242]">
                  Gratis
                </th>
                <th scope="col" className="py-3.5 px-4 font-semibold">
                  Starter
                </th>
                <th
                  scope="col"
                  className="py-3.5 px-4 font-bold text-[#014F2F] bg-[#DCECE0]/75"
                >
                  Pro · Rekomendasi
                </th>
                <th scope="col" className="py-3.5 px-4 font-semibold">
                  Business
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#DCECE0]">
              {PLAN_COMPARISON_ROWS.map((row) => (
                <tr key={row.label} className="hover:bg-[#EBF4EC]/25 transition-colors">
                  <th scope="row" className="py-3.5 px-4 font-medium text-[#072E1B]">
                    {row.label}
                  </th>
                  <td className="py-3.5 px-4 text-[#4A6857] tabular-nums">{row.free}</td>
                  <td className="py-3.5 px-4 text-[#355242] tabular-nums">{row.starter}</td>
                  <td className="py-3.5 px-4 font-semibold text-[#014F2F] bg-[#EBF4EC]/55 tabular-nums">
                    {row.pro}
                  </td>
                  <td className="py-3.5 px-4 text-[#355242] tabular-nums">{row.business}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Bottom Trust & Farmer Billing FAQ */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-5 rounded-2xl border border-[#C4DEC9] bg-[#EBF4EC]/50 p-6 space-y-4">
          <p className="font-mono text-[11px] font-bold uppercase tracking-[0.16em] text-[#014F2F]">
            Jaminan Transparansi
          </p>
          <h2 className="font-display text-lg font-bold text-[#072E1B]">
            Dirancang agar petani aman dan tidak terjebak biaya tersembunyi
          </h2>

          <ul className="space-y-3 text-xs sm:text-sm text-[#355242]">
            <li className="flex items-start gap-2.5">
              <CheckCircle2 size={16} className="mt-0.5 shrink-0 text-[#014F2F]" aria-hidden="true" />
              <span>
                <strong className="font-semibold text-[#072E1B]">Tanpa tagihan berulang:</strong>{" "}
                tidak ada kartu tersimpan atau pemotongan otomatis di bulan berikutnya.
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <CheckCircle2 size={16} className="mt-0.5 shrink-0 text-[#014F2F]" aria-hidden="true" />
              <span>
                <strong className="font-semibold text-[#072E1B]">Lot aktif tetap aman:</strong>{" "}
                berakhirnya masa paket tidak menyembunyikan lot sayur Anda di peta.
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <CheckCircle2 size={16} className="mt-0.5 shrink-0 text-[#014F2F]" aria-hidden="true" />
              <span>
                <strong className="font-semibold text-[#072E1B]">Kuota gratis selalu ada:</strong>{" "}
                {FREE_DAILY_AI_QUOTA} penilaian AI harian tetap tersedia setiap hari tanpa biaya.
              </span>
            </li>
          </ul>
        </div>

        <div className="lg:col-span-7 rounded-2xl border border-[#C4DEC9] bg-[#FEFEFE] p-6 space-y-3">
          <p className="font-mono text-[11px] font-bold uppercase tracking-[0.16em] text-[#014F2F]">
            Pertanyaan Umum
          </p>
          <div className="divide-y divide-[#DCECE0]">
            {BILLING_FAQ_ITEMS.map((item) => (
              <details key={item.question} className="group py-3 first:pt-1 last:pb-0">
                <summary className="flex items-center justify-between gap-3 text-xs sm:text-sm font-semibold text-[#072E1B] cursor-pointer list-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#014F2F] rounded-lg py-1">
                  <span>{item.question}</span>
                  <ChevronDown
                    size={16}
                    aria-hidden="true"
                    className="shrink-0 text-[#4A6857] transition-transform duration-200 group-open:rotate-180 group-open:text-[#014F2F]"
                  />
                </summary>
                <p className="pt-2 pr-6 text-xs sm:text-sm leading-relaxed text-[#355242]">
                  {item.answer}
                </p>
              </details>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}

export default function AiPlansPage({ searchParams }: AiPlansPageProps) {
  return (
    <div className="w-full px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
      <Suspense fallback={<AppPageSkeleton />}>
        <AiPlansContent searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

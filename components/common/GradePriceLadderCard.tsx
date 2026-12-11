/**
 * @file GradePriceLadderCard Component - Displays full Grade A-D price ladder for sellers/admins and active-grade-only pricing for buyers so buyers cannot wait for scheduled price drops.
 */

import {
  ArrowUpRight,
  Clock,
  Recycle,
  ShieldCheck,
  Snowflake,
  Sun,
  TrendingDown,
  Warehouse,
} from "lucide-react";
import { GRADES } from "@/constants/grades";
import { STORAGE_CONDITIONS } from "@/constants/pricing";
import { formatHours, formatRupiah, formatWibDateTime } from "@/lib/format";
import { buildGradePriceLadderSteps } from "@/lib/pricing";
import { cn } from "@/lib/utils";
import type { WithClassName } from "@/types/common";
import type { Grade, GradePriceSchedule, StorageCondition } from "@/types/domain";

export interface GradePriceLadderCardProps extends WithClassName {
  readonly currentGrade: Grade;
  readonly currentPricePerKg: number;
  readonly schedule?: GradePriceSchedule | null;
  readonly storageCondition?: StorageCondition;
  readonly remainingFreshHours?: number | null;
  readonly nextGradeAt?: string | null;
  readonly weightKg?: number | null;
  readonly mode?: "preview" | "published";
  readonly audience?: "seller" | "buyer";
}

const NEXT_GRADE_LABEL: Readonly<Record<Grade, Grade | null>> = {
  A: "B",
  B: "C",
  C: "D",
  D: null,
};

function StorageIcon({ condition }: { readonly condition: StorageCondition }) {
  if (condition === "cold_storage") {
    return <Snowflake size={13} aria-hidden="true" />;
  }
  if (condition === "open_heat") {
    return <Sun size={13} aria-hidden="true" />;
  }
  return <Warehouse size={13} aria-hidden="true" />;
}

export function GradePriceLadderCard({
  currentGrade,
  currentPricePerKg,
  schedule = null,
  storageCondition = "shaded_room",
  remainingFreshHours = null,
  nextGradeAt = null,
  weightKg = null,
  mode = "preview",
  audience = "seller",
  className,
}: GradePriceLadderCardProps) {
  const allSteps = buildGradePriceLadderSteps(currentGrade, currentPricePerKg, schedule);
  const currentStep =
    allSteps.find((item) => item.relation === "current") ??
    ({
      grade: currentGrade,
      pricePerKg: currentPricePerKg,
      multiplier: GRADES[currentGrade].priceMultiplier,
      relation: "current",
    } as const);

  const visibleSteps = audience === "buyer" ? [currentStep] : allSteps;
  const nextGrade = NEXT_GRADE_LABEL[currentGrade];
  const storageMeta = STORAGE_CONDITIONS[storageCondition];
  const validWeight =
    typeof weightKg === "number" && Number.isFinite(weightKg) && weightKg > 0
      ? weightKg
      : null;
  const activeStepIndex = visibleSteps.findIndex((item) => item.relation === "current");

  return (
    <section
      aria-label={
        audience === "buyer"
          ? `Harga aktif Grade ${currentGrade}`
          : "Jadwal tangga harga lintas Grade A sampai D"
      }
      className={cn(
        "rounded-2xl border border-[#C4DEC9] bg-[#FEFEFE] overflow-hidden",
        className,
      )}
    >
      {/* Top Telemetry Header */}
      <div className="p-5 bg-[#014F2F] text-[#FEFEFE] space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <p className="font-mono text-[11px] font-bold uppercase tracking-[0.14em] text-[#8FD16A]">
              {audience === "buyer"
                ? `Harga Aktif Mutu Grade ${currentGrade}`
                : mode === "preview"
                  ? "Simulasi Tangga Harga Otomatis (A -> D)"
                  : "Jadwal Tangga Harga Lintas Grade"}
            </p>
            <h3 className="font-display text-base sm:text-lg font-bold text-[#FEFEFE]">
              {audience === "buyer"
                ? "Harga Berlaku & Jendela Kesegaran"
                : "Transparansi Harga Saat Grade Berubah"}
            </h3>
          </div>

          <span className="inline-flex items-center gap-1.5 rounded-lg border border-[#FEFEFE]/20 bg-[#0B6B3A] px-2.5 py-1 font-mono text-[11px] font-semibold text-[#D6EBD9] tabular-nums">
            <StorageIcon condition={storageCondition} />
            <span>
              {storageMeta.shortLabel}
              {audience === "seller"
                ? ` · ${storageMeta.multiplier.toFixed(2).replace(".", ",")}x`
                : ""}
            </span>
          </span>
        </div>

        {/* Transition / Freshness Strip */}
        <div className="rounded-xl border border-[#FEFEFE]/15 bg-[#072E1B]/65 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
          {audience === "buyer" ? (
            <div className="flex items-center gap-2 text-[#D6EBD9]">
              <Clock size={14} className="text-[#8FD16A] shrink-0" aria-hidden="true" />
              <span>
                Jendela kesegaran <strong className="text-[#FEFEFE]">Grade {currentGrade}</strong>
                {remainingFreshHours !== null && remainingFreshHours > 0
                  ? ` tersisa sekitar ${formatHours(remainingFreshHours)}`
                  : " siap dipesan sekarang"}
                .
              </span>
            </div>
          ) : (
            <>
              <div className="flex items-center gap-2 text-[#D6EBD9]">
                {nextGrade ? (
                  <TrendingDown size={14} className="text-rose-300 shrink-0" aria-hidden="true" />
                ) : (
                  <Clock size={14} className="text-amber-300 shrink-0" aria-hidden="true" />
                )}
                {nextGrade ? (
                  <span>
                    Bertahan di <strong className="text-[#FEFEFE]">Grade {currentGrade}</strong>
                    {remainingFreshHours !== null && remainingFreshHours > 0
                      ? ` sekitar ${formatHours(remainingFreshHours)}`
                      : ""}
                    , lalu{" "}
                    <span className="font-semibold text-rose-300">
                      turun otomatis ke Grade {nextGrade}
                    </span>
                  </span>
                ) : (
                  <span>
                    Berada di <strong className="text-[#FEFEFE]">Grade D (tahap akhir kompos)</strong>{" "}
                    sebelum lot diarsipkan otomatis
                  </span>
                )}
              </div>

              {nextGradeAt ? (
                <span className="font-mono text-[11px] font-semibold text-rose-100 tabular-nums bg-rose-500/20 border border-rose-400/30 rounded-md px-2 py-0.5">
                  {formatWibDateTime(nextGradeAt)}
                </span>
              ) : null}
            </>
          )}
        </div>
      </div>

      {/* Price Ledger Rows */}
      <div className="divide-y divide-[#C4DEC9]/70">
        {visibleSteps.map((step, index) => {
          const gradeMeta = GRADES[step.grade];
          const isCurrent = step.relation === "current";
          const isHigher = step.relation === "higher";
          const isDowncase = step.relation === "downcase";
          const currentDowncaseOrder = Math.max(1, index - activeStepIndex);
          const isLast = index === visibleSteps.length - 1;
          const primaryDestinations = gradeMeta.destinations.slice(0, 2).join(" · ");
          const priceDropPct =
            currentPricePerKg > 0 && step.pricePerKg < currentPricePerKg
              ? Math.round(((currentPricePerKg - step.pricePerKg) / currentPricePerKg) * 100)
              : null;

          return (
            <div
              key={step.grade}
              className={cn(
                "relative px-4 sm:px-5 py-3.5 transition-colors",
                isCurrent
                  ? "bg-[#EBF4EC]/80"
                  : isHigher
                    ? "bg-[#F7FAF7] opacity-75"
                    : "bg-[#FEFEFE]",
              )}
            >
              {/* Active Tier Indicator Bar */}
              {isCurrent ? (
                <span
                  className="absolute inset-y-0 left-0 w-1 bg-[#014F2F]"
                  aria-hidden="true"
                />
              ) : null}

              <div className="flex items-start justify-between gap-3">
                {/* Left: Connected Grade Rail + Buyer Routing */}
                <div className="flex items-start gap-3 min-w-0">
                  <div className="relative flex flex-col items-center pt-0.5">
                    <span
                      className={cn(
                        "size-7 rounded-lg font-mono text-xs font-bold inline-flex items-center justify-center shrink-0",
                        gradeMeta.badgeClass,
                        isCurrent ? "ring-2 ring-[#014F2F] ring-offset-2 ring-offset-[#EBF4EC]" : "",
                      )}
                      aria-hidden="true"
                    >
                      {step.grade}
                    </span>
                    {!isLast ? (
                      <span
                        className={cn(
                          "mt-1.5 h-5 w-0.5 rounded-full",
                          isCurrent || isDowncase ? "bg-red-200" : "bg-[#C4DEC9]",
                        )}
                        aria-hidden="true"
                      />
                    ) : null}
                  </div>

                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-sm text-[#072E1B]">
                        Grade {step.grade} · {gradeMeta.label}
                      </span>

                      {isCurrent ? (
                        <span className="inline-flex items-center rounded-md bg-[#014F2F] px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-[#FEFEFE]">
                          Aktif Sekarang
                        </span>
                      ) : isHigher ? (
                        <span className="inline-flex items-center gap-1 rounded-md border border-[#C4DEC9] bg-[#FEFEFE] px-2 py-0.5 font-mono text-[10px] font-semibold text-[#355242]">
                          <ArrowUpRight size={11} className="text-[#65AF3E]" aria-hidden="true" />
                          <span>Acuan Grade Atas</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-md border border-red-200 bg-red-50 px-2 py-0.5 font-mono text-[10px] font-semibold text-red-700">
                          <TrendingDown size={11} className="text-red-600" aria-hidden="true" />
                          <span>
                            Turun #{currentDowncaseOrder}
                            {priceDropPct !== null && priceDropPct > 0 ? ` (-${priceDropPct}%)` : ""}
                          </span>
                        </span>
                      )}
                    </div>

                    <p
                      className="text-xs text-[#355242] truncate"
                      title={gradeMeta.destinations.join(", ")}
                    >
                      Penyaluran: <span className="font-medium">{primaryDestinations}</span>
                    </p>
                  </div>
                </div>

                {/* Right: Deterministic Rupiah Price + Multiplier/Total */}
                <div className="text-right shrink-0 space-y-0.5">
                  <div className="flex items-baseline justify-end gap-1">
                    <span
                      className={cn(
                        "font-mono font-bold tabular-nums",
                        isCurrent
                          ? "text-base sm:text-lg text-[#014F2F]"
                          : isDowncase
                            ? "text-sm sm:text-base text-red-700"
                            : "text-sm sm:text-base text-[#072E1B]",
                      )}
                    >
                      {formatRupiah(step.pricePerKg)}
                    </span>
                    <span className="text-[11px] text-[#567564]">/kg</span>
                  </div>

                  <p className="font-mono text-[11px] text-[#567564] tabular-nums">
                    {audience === "buyer" ? (
                      validWeight !== null
                        ? `Est. ${formatRupiah(step.pricePerKg * validWeight)}`
                        : `Mutu ${gradeMeta.label}`
                    ) : (
                      <>
                        Rasio {Math.round(step.multiplier * 100)}%
                        {validWeight !== null
                          ? ` · Est. ${formatRupiah(step.pricePerKg * validWeight)}`
                          : ""}
                      </>
                    )}
                  </p>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Footer Explanation */}
      <div className="px-5 py-3.5 border-t border-[#C4DEC9] bg-[#EBF4EC]/40 flex items-start gap-2.5 text-[11px] text-[#355242]">
        {audience === "buyer" ? (
          <>
            <ShieldCheck size={15} className="text-[#014F2F] shrink-0 mt-0.5" aria-hidden="true" />
            <p>
              <strong>Harga sesuai mutu saat ini:</strong> harga yang tampil adalah harga resmi
              untuk <strong>Grade {currentGrade}</strong> berdasarkan hasil inspeksi foto AI dan
              kondisi penyimpanan terkini.
            </p>
          </>
        ) : (
          <>
            <Recycle size={15} className="text-[#014F2F] shrink-0 mt-0.5" aria-hidden="true" />
            <p>
              {mode === "preview" ? (
                <>
                  <strong>Tanpa jalan buntu:</strong> saat Anda mengubah harga jual akhir, seluruh
                  harga grade turunan ikut dihitung proporsional. Begitu masa segar suatu grade
                  habis, sistem otomatis mengalihkan lot ke grade dan pembeli tingkat berikutnya.
                </>
              ) : (
                <>
                  <strong>Penyesuaian real-time:</strong> grade dan harga lot ini mengikuti jadwal
                  di atas agar sayur tetap terserap berjenjang dari konsumsi segar hingga pakan dan
                  kompos.
                </>
              )}
            </p>
          </>
        )}
      </div>
    </section>
  );
}

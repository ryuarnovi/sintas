/**
 * @file AiQuotaExceededDialog Component - High-craft upgrade modal shown when a farmer's daily AI grading quota is exhausted.
 */

"use client";

import { ArrowRight, CheckCircle2, Clock, ShieldCheck, Sparkles, X, Zap } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import Link from "next/link";
import { useEffect } from "react";
import { AI_PLAN_DURATION_DAYS, AI_PLAN_IDS, AI_PLANS, FREE_DAILY_AI_QUOTA } from "@/constants/aiPlans";
import { APP_ROUTES } from "@/constants/routes";
import { formatRupiah } from "@/lib/format";
import { spring } from "@/lib/motion";
import { cn } from "@/lib/utils";

export interface AiQuotaExceededDialogProps {
  readonly open: boolean;
  readonly dailyLimit: number;
  readonly onClose: () => void;
}

export function AiQuotaExceededDialog({
  open,
  dailyLimit,
  onClose,
}: AiQuotaExceededDialogProps) {
  const prefersReducedMotion = useReducedMotion();

  useEffect(() => {
    if (!open) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open ? (
        <motion.div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#072E1B]/60 backdrop-blur-[3px] p-0 sm:p-4"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: prefersReducedMotion ? 0.1 : 0.18 }}
          onClick={onClose}
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby="ai-quota-dialog-title"
            aria-describedby="ai-quota-dialog-description"
            className="w-full sm:max-w-[520px] max-h-[92dvh] overflow-y-auto rounded-t-3xl sm:rounded-3xl border border-[#C4DEC9] bg-[#FEFEFE] shadow-[0_28px_72px_-16px_rgba(7,46,27,0.45)]"
            initial={
              prefersReducedMotion
                ? { opacity: 0 }
                : { opacity: 0, y: 20, scale: 0.98 }
            }
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={
              prefersReducedMotion
                ? { opacity: 0 }
                : { opacity: 0, y: 12, scale: 0.98 }
            }
            transition={prefersReducedMotion ? { duration: 0.1 } : spring.snappy}
            onClick={(event) => event.stopPropagation()}
          >
            {/* Dark Forest Header with Live Depletion Telemetry */}
            <div className="relative overflow-hidden bg-[#072E1B] px-5 pt-5 pb-5 sm:px-6 sm:pt-6 text-[#FEFEFE]">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -right-12 -top-12 size-44 rounded-full bg-[#65AF3E]/20 blur-3xl"
              />

              <div className="relative flex items-start justify-between gap-3">
                <div className="inline-flex items-center gap-1.5 rounded-full border border-[#65AF3E]/40 bg-[#014F2F]/90 px-2.5 py-1 font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#D6EBD9]">
                  <Sparkles size={12} className="text-[#65AF3E]" aria-hidden="true" />
                  <span>Kuota Penilaian AI</span>
                </div>

                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Tutup dialog upgrade paket AI"
                  className="inline-flex size-8 items-center justify-center rounded-xl border border-[#FEFEFE]/15 bg-[#FEFEFE]/10 text-[#D6EBD9] hover:bg-[#FEFEFE]/20 hover:text-[#FEFEFE] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#65AF3E]"
                >
                  <X size={16} aria-hidden="true" />
                </button>
              </div>

              <div className="relative mt-3.5 space-y-1.5">
                <h2
                  id="ai-quota-dialog-title"
                  className="font-display text-xl sm:text-2xl font-bold tracking-[-0.02em] text-[#FEFEFE]"
                >
                  Kuota AI hari ini sudah terpakai penuh
                </h2>
                <p
                  id="ai-quota-dialog-description"
                  className="text-xs sm:text-sm leading-relaxed text-[#D6EBD9]/90"
                >
                  Seluruh{" "}
                  <strong className="font-semibold text-[#FEFEFE] tabular-nums">
                    {dailyLimit} penilaian AI
                  </strong>{" "}
                  hari ini sudah digunakan. Upgrade paket untuk langsung lanjut grading dan
                  tayangkan panen tanpa menunggu besok.
                </p>
              </div>

              {/* Compact Usage Bar + Reset Schedule */}
              <div className="relative mt-4 rounded-2xl border border-[#FEFEFE]/12 bg-[#014F2F]/65 p-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-mono font-semibold text-[#FEFEFE] tabular-nums">
                    Terpakai {dailyLimit}/{dailyLimit} penilaian
                  </span>
                  <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#D6EBD9]">
                    <Clock size={12} className="text-[#65AF3E]" aria-hidden="true" />
                    <span>Reset otomatis 00.00 WIB</span>
                  </span>
                </div>
                <div
                  role="progressbar"
                  aria-label="Pemakaian kuota AI hari ini"
                  aria-valuenow={dailyLimit}
                  aria-valuemin={0}
                  aria-valuemax={dailyLimit}
                  className="mt-2 h-2 w-full overflow-hidden rounded-full bg-[#072E1B]/70"
                >
                  <div className="h-full w-full rounded-full bg-[#D97706]" />
                </div>
              </div>
            </div>

            {/* Body: Tier Comparison Cards with Pro Spotlight */}
            <div className="p-5 sm:p-6 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#4A6857]">
                  Pilihan Paket 30 Hari
                </span>
                <span className="text-[11px] font-medium text-[#355242]">
                  Gratis: {FREE_DAILY_AI_QUOTA}/hari
                </span>
              </div>

              <ul className="space-y-2.5">
                {AI_PLAN_IDS.map((id) => {
                  const plan = AI_PLANS[id];
                  const multiplier = Math.round(plan.dailyLimit / FREE_DAILY_AI_QUOTA);

                  return (
                    <li
                      key={id}
                      className={cn(
                        "rounded-2xl border p-3.5 transition-colors",
                        plan.highlighted
                          ? "border-[#014F2F] bg-[#EBF4EC]/75 shadow-[0_8px_24px_-12px_rgba(1,79,47,0.28)]"
                          : "border-[#C4DEC9] bg-[#FEFEFE]",
                      )}
                    >
                      <div className="flex items-center justify-between gap-3">
                        <div className="min-w-0 space-y-0.5">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-display text-sm font-bold text-[#072E1B]">
                              Paket {plan.label}
                            </span>
                            {plan.highlighted ? (
                              <span className="inline-flex items-center gap-1 rounded-full bg-[#014F2F] px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-[#FEFEFE]">
                                <Zap size={10} className="text-[#65AF3E]" aria-hidden="true" />
                                <span>Rekomendasi</span>
                              </span>
                            ) : null}
                          </div>
                          <p className="text-xs text-[#355242]">
                            <strong className="font-semibold text-[#014F2F] tabular-nums">
                              {plan.dailyLimit} penilaian/hari
                            </strong>{" "}
                            ({multiplier}x gratis) · {plan.audience}
                          </p>
                        </div>

                        <div className="shrink-0 text-right">
                          <p className="font-mono text-sm font-bold text-[#072E1B] tabular-nums">
                            {formatRupiah(plan.priceIdr)}
                          </p>
                          <p className="text-[10px] font-medium text-[#4A6857]">
                            /{AI_PLAN_DURATION_DAYS} hari
                          </p>
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>

              <div className="flex items-center gap-2 rounded-xl border border-[#DCECE0] bg-[#EBF4EC]/40 px-3 py-2 text-[11px] text-[#355242]">
                <ShieldCheck size={14} className="shrink-0 text-[#014F2F]" aria-hidden="true" />
                <span>
                  Bayar sekali untuk {AI_PLAN_DURATION_DAYS} hari, tanpa auto-debit. Kuota aktif
                  otomatis setelah pembayaran terverifikasi.
                </span>
              </div>
            </div>

            {/* Footer CTA Bar */}
            <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-2.5 border-t border-[#C4DEC9] bg-[#EBF4EC]/45 px-5 py-4 sm:px-6">
              <button
                type="button"
                onClick={onClose}
                className="inline-flex h-11 items-center justify-center rounded-xl border border-[#C4DEC9] bg-[#FEFEFE] px-4 text-xs sm:text-sm font-semibold text-[#355242] hover:border-[#014F2F]/40 hover:bg-[#EBF4EC]/60 hover:text-[#072E1B] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#014F2F] focus-visible:ring-offset-2"
              >
                Tunggu Reset 00.00 WIB
              </button>

              <Link
                href={APP_ROUTES.AI_PLANS}
                autoFocus
                className="group inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-[#014F2F] px-5 text-xs sm:text-sm font-semibold text-[#FEFEFE] shadow-[0_10px_24px_-8px_rgba(1,79,47,0.45)] hover:bg-[#072E1B] transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#65AF3E] focus-visible:ring-offset-2"
              >
                <CheckCircle2 size={15} className="text-[#65AF3E]" aria-hidden="true" />
                <span>Upgrade Paket AI</span>
                <ArrowRight
                  size={15}
                  aria-hidden="true"
                  className="transition-transform duration-200 group-hover:translate-x-0.5"
                />
              </Link>
            </div>
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}

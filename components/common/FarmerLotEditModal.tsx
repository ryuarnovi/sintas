/**
 * @file FarmerLotEditModal Component - Interactive modal form allowing farmers to edit available stock quantity and per-grade (A-D) prices on published lots.
 */

"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition, type FormEvent } from "react";
import { Loader2, Minus, Pencil, Plus, Save, Sparkles, X } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { toast } from "sonner";
import { updatePublishedLot } from "@/actions/lots";
import { Button } from "@/components/ui/Button";
import { GRADE_ORDER, GRADES } from "@/constants/grades";
import { formatRupiah } from "@/lib/format";
import { spring } from "@/lib/motion";
import { buildGradePriceLadder } from "@/lib/pricing";
import { cn } from "@/lib/utils";
import type { Grade, GradePriceSchedule } from "@/types/domain";

export interface FarmerLotEditTarget {
  readonly id: string;
  readonly code: string;
  readonly commodityName: string;
  readonly variety: string | null;
  readonly currentGrade: Grade;
  readonly initialWeightKg: number;
  readonly availableWeightKg: number;
  readonly finalPricePerKg: number;
  readonly schedule: GradePriceSchedule;
}

export interface FarmerLotEditModalProps {
  readonly lot: FarmerLotEditTarget;
  readonly triggerLabel?: string;
  readonly triggerVariant?: "primary" | "secondary" | "outline";
}

export function FarmerLotEditModal({
  lot,
  triggerLabel = "Edit Harga & Stok",
  triggerVariant = "secondary",
}: FarmerLotEditModalProps) {
  const router = useRouter();
  const prefersReducedMotion = useReducedMotion();
  const [open, setOpen] = useState(false);
  const [isPending, startTransition] = useTransition();
  const [availableWeight, setAvailableWeight] = useState<string>(String(lot.availableWeightKg));
  const [prices, setPrices] = useState<Record<Grade, string>>({
    A: String(lot.schedule.A),
    B: String(lot.schedule.B),
    C: String(lot.schedule.C),
    D: String(lot.schedule.D),
  });
  const [formError, setFormError] = useState<string | null>(null);

  function resetToLotValues(): void {
    setAvailableWeight(String(lot.availableWeightKg));
    setPrices({
      A: String(lot.schedule.A),
      B: String(lot.schedule.B),
      C: String(lot.schedule.C),
      D: String(lot.schedule.D),
    });
    setFormError(null);
  }

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !isPending) {
        setOpen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isPending, open]);

  const numericWeight = Number(availableWeight) || 0;
  const activeGradePrice = Number(prices[lot.currentGrade]) || 0;
  const estimatedRevenue = Math.max(0, Math.round(numericWeight * activeGradePrice));

  function handleStepWeight(delta: number): void {
    const next = Math.max(0.5, Math.round((numericWeight + delta) * 2) / 2);
    setAvailableWeight(String(next));
  }

  function handleAutoFillProportional(): void {
    const basePrice = Math.max(100, Math.round(Number(prices[lot.currentGrade]) || lot.finalPricePerKg));
    const ladder = buildGradePriceLadder(lot.currentGrade, basePrice);
    setPrices({
      A: String(ladder.A),
      B: String(ladder.B),
      C: String(ladder.C),
      D: String(ladder.D),
    });
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    setFormError(null);

    if (!Number.isFinite(numericWeight) || numericWeight < 0.5) {
      setFormError("Stok tersedia minimal 0,5 kg.");
      return;
    }

    const parsedSchedule: GradePriceSchedule = {
      A: Math.round(Number(prices.A) || 0),
      B: Math.round(Number(prices.B) || 0),
      C: Math.round(Number(prices.C) || 0),
      D: Math.round(Number(prices.D) || 0),
    };

    for (const grade of GRADE_ORDER) {
      if (parsedSchedule[grade] < 100) {
        setFormError(`Harga Grade ${grade} minimal Rp100/kg.`);
        return;
      }
    }

    startTransition(async () => {
      const result = await updatePublishedLot({
        lotId: lot.id,
        availableWeightKg: numericWeight,
        gradePriceSchedule: parsedSchedule,
      });

      if (!result.ok) {
        setFormError(result.error.message);
        toast.error(result.error.message);
        return;
      }

      setOpen(false);
      toast.success(`Harga & stok ${lot.code} berhasil diperbarui.`);
      router.refresh();
    });
  }

  return (
    <>
      <button
        type="button"
        onClick={() => {
          resetToLotValues();
          setOpen(true);
        }}
        className={cn(
          "inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#014F2F]",
          triggerVariant === "primary"
            ? "bg-[#014F2F] text-[#FEFEFE] shadow-[0_4px_12px_-3px_rgba(1,79,47,0.35)] hover:bg-[#072E1B]"
            : triggerVariant === "secondary"
              ? "border border-[#014F2F]/25 bg-[#EBF4EC] text-[#014F2F] hover:border-[#014F2F] hover:bg-[#DCECE0]"
              : "border border-[#C4DEC9] bg-[#FEFEFE] text-[#014F2F] hover:border-[#014F2F] hover:bg-[#EBF4EC]",
        )}
      >
        <Pencil
          size={13}
          className={triggerVariant === "primary" ? "text-[#8FD16A]" : undefined}
          aria-hidden="true"
        />
        <span>{triggerLabel}</span>
      </button>

      <AnimatePresence>
        {open ? (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-[#072E1B]/55 backdrop-blur-xs p-4"
            onClick={() => {
              if (!isPending) setOpen(false);
            }}
          >
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-labelledby={`edit-lot-title-${lot.id}`}
              initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 6 }}
              transition={prefersReducedMotion ? { duration: 0.1 } : spring.snappy}
              onClick={(event) => event.stopPropagation()}
              className="w-full max-w-xl rounded-2xl border border-[#C4DEC9] bg-[#FEFEFE] shadow-[0_24px_64px_-16px_rgba(7,46,27,0.38)] overflow-hidden"
            >
              {/* Header */}
              <div className="bg-[#014F2F] px-5 py-4 text-[#FEFEFE] flex items-start justify-between gap-3">
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#8FD16A]">
                      {lot.code}
                    </span>
                    <span className="rounded bg-[#0B6B3A] px-2 py-0.5 font-mono text-[10px] font-bold text-[#FEFEFE]">
                      Grade Aktif: {lot.currentGrade}
                    </span>
                  </div>
                  <h2
                    id={`edit-lot-title-${lot.id}`}
                    className="font-display text-lg font-bold tracking-tight truncate"
                  >
                    Edit Harga & Stok · {lot.commodityName}
                    {lot.variety ? ` (${lot.variety})` : ""}
                  </h2>
                </div>

                <button
                  type="button"
                  disabled={isPending}
                  onClick={() => setOpen(false)}
                  aria-label="Tutup form edit lot"
                  className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg text-[#D6EBD9] hover:bg-[#FEFEFE]/10 hover:text-[#FEFEFE] transition-colors cursor-pointer"
                >
                  <X size={16} aria-hidden="true" />
                </button>
              </div>

              <form onSubmit={handleSubmit} className="p-5 space-y-5 max-h-[80vh] overflow-y-auto">
                {formError ? (
                  <div
                    role="alert"
                    className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-800"
                  >
                    {formError}
                  </div>
                ) : null}

                {/* 1. Stok Tersedia */}
                <div className="rounded-xl border border-[#C4DEC9] bg-[#EBF4EC]/45 p-4 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <label
                      htmlFor={`edit-weight-${lot.id}`}
                      className="text-xs font-bold text-[#072E1B]"
                    >
                      Stok Tersedia Sekarang (kg)
                    </label>
                    <span className="font-mono text-[11px] text-[#4A6857]">
                      Stok awal: {lot.initialWeightKg} kg
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={isPending || numericWeight <= 1}
                      onClick={() => handleStepWeight(-5)}
                      aria-label="Kurangi 5 kg"
                      className="inline-flex h-10 px-2.5 items-center gap-1 rounded-xl border border-[#C4DEC9] bg-[#FEFEFE] font-mono text-xs font-semibold text-[#072E1B] hover:bg-[#EBF4EC] disabled:opacity-50 cursor-pointer"
                    >
                      <Minus size={13} aria-hidden="true" />
                      <span>5</span>
                    </button>

                    <div className="relative flex-1">
                      <input
                        id={`edit-weight-${lot.id}`}
                        type="number"
                        min="0.5"
                        max="100000"
                        step="0.5"
                        required
                        disabled={isPending}
                        value={availableWeight}
                        onChange={(event) => setAvailableWeight(event.target.value)}
                        className="h-10 w-full rounded-xl border border-[#C4DEC9] bg-[#FEFEFE] px-3 pr-10 font-mono text-sm font-bold text-[#072E1B] focus:border-[#014F2F] focus:outline-none"
                      />
                      <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs font-medium text-[#567564]">
                        kg
                      </span>
                    </div>

                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() => handleStepWeight(5)}
                      aria-label="Tambah 5 kg"
                      className="inline-flex h-10 px-2.5 items-center gap-1 rounded-xl border border-[#C4DEC9] bg-[#FEFEFE] font-mono text-xs font-semibold text-[#072E1B] hover:bg-[#EBF4EC] cursor-pointer"
                    >
                      <Plus size={13} aria-hidden="true" />
                      <span>5</span>
                    </button>

                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() => handleStepWeight(10)}
                      aria-label="Tambah 10 kg"
                      className="inline-flex h-10 px-2.5 items-center gap-1 rounded-xl border border-[#C4DEC9] bg-[#FEFEFE] font-mono text-xs font-semibold text-[#072E1B] hover:bg-[#EBF4EC] cursor-pointer"
                    >
                      <Plus size={13} aria-hidden="true" />
                      <span>10</span>
                    </button>
                  </div>
                </div>

                {/* 2. Harga Per Grade (A - D) */}
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-xs font-bold text-[#072E1B]">
                        Harga Jual per Grade (Rp / kg)
                      </h3>
                      <p className="text-[11px] text-[#567564]">
                        Atur harga untuk setiap tingkatan mutu. Harga aktif mengikuti Grade{" "}
                        <strong>{lot.currentGrade}</strong>.
                      </p>
                    </div>

                    <button
                      type="button"
                      disabled={isPending}
                      onClick={handleAutoFillProportional}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#C4DEC9] bg-[#EBF4EC]/75 px-2.5 py-1.5 text-[11px] font-semibold text-[#014F2F] hover:bg-[#DCECE0] transition-colors cursor-pointer"
                    >
                      <Sparkles size={12} className="text-[#65AF3E]" aria-hidden="true" />
                      <span>Hitung Proporsional</span>
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {GRADE_ORDER.map((grade) => {
                      const meta = GRADES[grade];
                      const isActiveGrade = grade === lot.currentGrade;
                      return (
                        <div
                          key={grade}
                          className={cn(
                            "rounded-xl border p-3 space-y-2 transition-colors",
                            isActiveGrade
                              ? "border-[#014F2F] bg-[#EBF4EC]/70"
                              : "border-[#C4DEC9] bg-[#FEFEFE]",
                          )}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2 min-w-0">
                              <span
                                className={cn(
                                  "inline-flex size-6 shrink-0 items-center justify-center rounded-md font-mono text-xs font-bold",
                                  meta.badgeClass,
                                )}
                              >
                                {grade}
                              </span>
                              <span className="text-xs font-bold text-[#072E1B] truncate">
                                {meta.label}
                              </span>
                            </div>

                            {isActiveGrade ? (
                              <span className="rounded bg-[#014F2F] px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase tracking-wider text-[#FEFEFE] shrink-0">
                                Aktif
                              </span>
                            ) : null}
                          </div>

                          <div className="relative">
                            <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 font-mono text-xs font-semibold text-[#567564]">
                              Rp
                            </span>
                            <input
                              type="number"
                              min="100"
                              max="10000000"
                              step="50"
                              required
                              disabled={isPending}
                              aria-label={`Harga Grade ${grade} (${meta.label}) per kg`}
                              value={prices[grade]}
                              onChange={(event) =>
                                setPrices((prev) => ({
                                  ...prev,
                                  [grade]: event.target.value,
                                }))
                              }
                              className="h-9.5 w-full rounded-lg border border-[#C4DEC9] bg-[#FEFEFE] pl-8 pr-9 font-mono text-xs font-bold text-[#072E1B] focus:border-[#014F2F] focus:outline-none"
                            />
                            <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[11px] text-[#567564]">
                              /kg
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Live Summary Bar */}
                <div className="rounded-xl border border-[#DCECE0] bg-[#EBF4EC]/50 px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="text-[#355242]">
                    Nilai stok aktif (Grade {lot.currentGrade})
                  </span>
                  <span className="font-mono text-sm font-bold text-[#014F2F] tabular-nums">
                    {formatRupiah(activeGradePrice)}/kg × {numericWeight} kg ={" "}
                    {formatRupiah(estimatedRevenue)}
                  </span>
                </div>

                <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-1 border-t border-[#DCECE0]">
                  <Button
                    type="button"
                    variant="ghost"
                    size="md"
                    disabled={isPending}
                    onClick={() => setOpen(false)}
                  >
                    Batal
                  </Button>
                  <Button
                    type="submit"
                    variant="primary"
                    size="md"
                    disabled={isPending}
                    leadingIcon={
                      isPending ? (
                        <Loader2 size={15} className="animate-spin" aria-hidden="true" />
                      ) : (
                        <Save size={15} aria-hidden="true" />
                      )
                    }
                  >
                    {isPending ? "Menyimpan..." : "Simpan Perubahan"}
                  </Button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </>
  );
}

/**
 * @file Deterministic Pricing Engine - Pure calculation of buyer price, net farmer price, floor cost, harvest signal, and cross-grade price ladder (A-D).
 */

import { GRADE_ORDER, GRADES } from "@/constants/grades";
import {
  DEFAULT_PLATFORM_FEE_RATE,
  DEFAULT_RISK_RESERVE_RATE,
  DEFAULT_SUPPLY_FACTOR,
  FRESHNESS_DISCOUNT_BOUNDS,
  MIN_LOT_PRICE_IDR,
  PRICE_ROUNDING_STEP_IDR,
} from "@/constants/pricing";
import { clamp } from "@/lib/utils";
import type {
  Grade,
  GradePriceLadderStep,
  GradePriceSchedule,
  PriceBreakdown,
} from "@/types/domain";

export interface PricingInput {
  readonly referencePricePerKg: number;
  readonly grade: Grade;
  readonly remainingFreshHours: number;
  readonly maxShelfLifeHours: number;
  readonly deliveryEstimatePerKg: number;
  readonly floorPricePerKg: number;
  readonly supplyFactor?: number;
  readonly platformFeeRate?: number;
  readonly riskReserveRate?: number;
}

export function roundPriceToStep(
  value: number,
  step: number = PRICE_ROUNDING_STEP_IDR,
): number {
  if (!Number.isFinite(value) || value <= MIN_LOT_PRICE_IDR) {
    return MIN_LOT_PRICE_IDR;
  }
  return Math.max(MIN_LOT_PRICE_IDR, Math.round(value / step) * step);
}

// Menghitung harga rekomendasi petani secara deterministik:
// Harga pembeli = acuan × pengali grade × diskon kesegaran × faktor pasokan
// Harga petani  = harga pembeli − antar − platform − cadangan risiko
// Harga saran   = max(batas bawah, harga petani)
export function calculateLotPricing(input: PricingInput): PriceBreakdown {
  const gradeMultiplier = GRADES[input.grade].priceMultiplier;
  const supplyFactor = input.supplyFactor ?? DEFAULT_SUPPLY_FACTOR;
  const platformFeeRate = input.platformFeeRate ?? DEFAULT_PLATFORM_FEE_RATE;
  const riskReserveRate = input.riskReserveRate ?? DEFAULT_RISK_RESERVE_RATE;

  const freshnessRatio =
    input.maxShelfLifeHours > 0
      ? clamp(input.remainingFreshHours / input.maxShelfLifeHours, 0, 1)
      : 1;
  const freshnessDiscount = Number(
    (
      FRESHNESS_DISCOUNT_BOUNDS.min +
      freshnessRatio * (FRESHNESS_DISCOUNT_BOUNDS.max - FRESHNESS_DISCOUNT_BOUNDS.min)
    ).toFixed(3),
  );

  const buyerPricePerKg = Math.round(
    input.referencePricePerKg * gradeMultiplier * freshnessDiscount * supplyFactor,
  );
  const platformFeePerKg = Math.round(buyerPricePerKg * platformFeeRate);
  const riskReservePerKg = Math.round(buyerPricePerKg * riskReserveRate);
  const netFarmerPricePerKg = Math.max(
    0,
    buyerPricePerKg - input.deliveryEstimatePerKg - platformFeePerKg - riskReservePerKg,
  );
  const recommendedPricePerKg = Math.max(input.floorPricePerKg, netFarmerPricePerKg);
  const marginAboveFloorPerKg = netFarmerPricePerKg - input.floorPricePerKg;

  return {
    referencePricePerKg: input.referencePricePerKg,
    gradeMultiplier,
    freshnessDiscount,
    supplyFactor,
    buyerPricePerKg,
    deliveryEstimatePerKg: input.deliveryEstimatePerKg,
    platformFeePerKg: platformFeePerKg,
    riskReservePerKg,
    netFarmerPricePerKg,
    floorPricePerKg: input.floorPricePerKg,
    recommendedPricePerKg,
    recommendation:
      netFarmerPricePerKg >= input.floorPricePerKg ? "PANEN_SEKARANG" : "TUNDA_PANEN",
    marginAboveFloorPerKg,
  };
}

// Membentuk jadwal harga lintas Grade A-D secara proporsional terhadap harga jual petani pada grade aktif,
// sehingga petani dan pembeli mengetahui harga turunan otomatis sejak awal sebelum lot tayang.
export function buildGradePriceLadder(
  currentGrade: Grade,
  farmerPricePerKg: number,
): GradePriceSchedule {
  const safeCurrentPrice = Math.max(MIN_LOT_PRICE_IDR, Math.round(farmerPricePerKg || 0));
  const currentMultiplier = GRADES[currentGrade].priceMultiplier;
  const impliedGradeAPrice = safeCurrentPrice / currentMultiplier;

  return {
    A:
      currentGrade === "A"
        ? safeCurrentPrice
        : roundPriceToStep(impliedGradeAPrice * GRADES.A.priceMultiplier),
    B:
      currentGrade === "B"
        ? safeCurrentPrice
        : roundPriceToStep(impliedGradeAPrice * GRADES.B.priceMultiplier),
    C:
      currentGrade === "C"
        ? safeCurrentPrice
        : roundPriceToStep(impliedGradeAPrice * GRADES.C.priceMultiplier),
    D:
      currentGrade === "D"
        ? safeCurrentPrice
        : roundPriceToStep(impliedGradeAPrice * GRADES.D.priceMultiplier),
  };
}

export function buildGradePriceLadderSteps(
  currentGrade: Grade,
  farmerPricePerKg: number,
  existingSchedule?: GradePriceSchedule | null,
): readonly GradePriceLadderStep[] {
  const schedule = existingSchedule ?? buildGradePriceLadder(currentGrade, farmerPricePerKg);
  const currentIndex = GRADE_ORDER.indexOf(currentGrade);

  return GRADE_ORDER.map((grade, index) => ({
    grade,
    pricePerKg: schedule[grade],
    multiplier: GRADES[grade].priceMultiplier,
    relation:
      index < currentIndex ? "higher" : index === currentIndex ? "current" : "downcase",
  }));
}

export function parseGradePriceSchedule(
  raw: unknown,
  fallbackGrade: Grade,
  fallbackPricePerKg: number,
): GradePriceSchedule {
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) {
    return buildGradePriceLadder(fallbackGrade, fallbackPricePerKg);
  }

  const record = raw as Readonly<Record<string, unknown>>;
  const a = Number(record.A);
  const b = Number(record.B);
  const c = Number(record.C);
  const d = Number(record.D);

  if (
    Number.isFinite(a) &&
    a >= MIN_LOT_PRICE_IDR &&
    Number.isFinite(b) &&
    b >= MIN_LOT_PRICE_IDR &&
    Number.isFinite(c) &&
    c >= MIN_LOT_PRICE_IDR &&
    Number.isFinite(d) &&
    d >= MIN_LOT_PRICE_IDR
  ) {
    return {
      A: Math.round(a),
      B: Math.round(b),
      C: Math.round(c),
      D: Math.round(d),
    };
  }

  return buildGradePriceLadder(fallbackGrade, fallbackPricePerKg);
}

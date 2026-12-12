/**
 * @file AI Plan Constants - Free daily grading quota and paid 30-day plans (prices from SINTAS-MVP.md §16).
 * Batas gratis (5) juga tertulis di RPC pada migration 202612130002; ubah keduanya bersamaan.
 */

export const FREE_DAILY_AI_QUOTA = 5 as const;

export const AI_PLAN_DURATION_DAYS = 30 as const;

export const AI_PLAN_REFERENCE_PREFIX = "AIPLAN-" as const;

export const AI_PLAN_IDS = ["starter", "pro", "business"] as const;

export type AiPlanId = (typeof AI_PLAN_IDS)[number];

export interface AiPlan {
  readonly id: AiPlanId;
  readonly label: string;
  readonly badge: string | null;
  readonly tagline: string;
  readonly audience: string;
  readonly priceIdr: number;
  readonly dailyLimit: number;
  readonly highlighted: boolean;
  readonly features: readonly string[];
}

export const AI_PLANS: Readonly<Record<AiPlanId, AiPlan>> = {
  starter: {
    id: "starter",
    label: "Starter",
    badge: null,
    tagline: "Langkah awal petani dengan panen harian rutin.",
    audience: "Petani mandiri",
    priceIdr: 69_000,
    dailyLimit: 15,
    highlighted: false,
    features: [
      "15 penilaian mutu AI per hari",
      "Hingga 450 penilaian dalam 30 hari",
      "Rekomendasi grade A sampai D & tangga harga otomatis",
      "Reset kuota harian otomatis pukul 00.00 WIB",
    ],
  },
  pro: {
    id: "pro",
    label: "Pro",
    badge: "Paling Diminati",
    tagline: "Kapasitas ideal untuk petani aktif dengan berbagai komoditas.",
    audience: "Petani multi-komoditas",
    priceIdr: 169_000,
    dailyLimit: 40,
    highlighted: true,
    features: [
      "40 penilaian mutu AI per hari (8x kuota gratis)",
      "Hingga 1.200 penilaian dalam 30 hari",
      "Rekomendasi grade A sampai D & tangga harga otomatis",
      "Cocok untuk panen serentak beberapa lahan sekaligus",
    ],
  },
  business: {
    id: "business",
    label: "Business",
    badge: "Skala Poktan",
    tagline: "Kapasitas tinggi untuk kelompok tani, pengepul, dan koperasi.",
    audience: "Kelompok tani & poktan",
    priceIdr: 299_000,
    dailyLimit: 100,
    highlighted: false,
    features: [
      "100 penilaian mutu AI per hari (20x kuota gratis)",
      "Hingga 3.000 penilaian dalam 30 hari",
      "Rekomendasi grade A sampai D & tangga harga otomatis",
      "Siap menampung puluhan lot panen harian anggota poktan",
    ],
  },
} as const;

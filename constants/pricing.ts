/**
 * @file Pricing Engine & Storage Condition Constants - Default fee rates, shelf-life multipliers per post-harvest storage condition, and order/inspection time limits.
 */

import type { StorageCondition } from "@/types/domain";

export const DEFAULT_PLATFORM_FEE_RATE = 0.05 as const;

export const DEFAULT_RISK_RESERVE_RATE = 0.04 as const;

export const DEFAULT_SUPPLY_FACTOR = 1.0 as const;

export const FRESHNESS_DISCOUNT_BOUNDS = {
  min: 0.85,
  max: 1.0,
} as const;

export const PRICE_ROUNDING_STEP_IDR = 50 as const;

export const MIN_LOT_PRICE_IDR = 100 as const;

export const PAYMENT_DUE_HOURS = 2 as const;

export const INSPECTION_DEADLINE_HOURS = 24 as const;

export const REALTIME_LOTS_DEBOUNCE_MS = 500 as const;

export const STORAGE_CONDITION_ORDER: readonly StorageCondition[] = [
  "cold_storage",
  "shaded_room",
  "open_heat",
] as const;

export const STORAGE_SHELF_LIFE_MULTIPLIER: Readonly<Record<StorageCondition, number>> = {
  cold_storage: 1.4,
  shaded_room: 1.0,
  open_heat: 0.65,
} as const;

export interface StorageConditionMeta {
  readonly id: StorageCondition;
  readonly label: string;
  readonly shortLabel: string;
  readonly temperatureHint: string;
  readonly shelfLifeEffect: string;
  readonly multiplier: number;
  readonly promptDescription: string;
}

export const STORAGE_CONDITIONS: Readonly<Record<StorageCondition, StorageConditionMeta>> = {
  cold_storage: {
    id: "cold_storage",
    label: "Ruang Dingin / Cooler",
    shortLabel: "Ruang Dingin",
    temperatureHint: "2-10°C · Kelembapan terjaga",
    shelfLifeEffect: "Umur segar +40% (1,4x)",
    multiplier: STORAGE_SHELF_LIFE_MULTIPLIER.cold_storage,
    promptDescription:
      "Disimpan di ruang pendingin/cooler (suhu 2-10°C), laju respirasi dan kelayuan melambat (faktor umur simpan 1,4x).",
  },
  shaded_room: {
    id: "shaded_room",
    label: "Ruang Teduh Berventilasi",
    shortLabel: "Ruang Teduh",
    temperatureHint: "20-27°C · Tidak kena matahari",
    shelfLifeEffect: "Standar acuan (1,0x)",
    multiplier: STORAGE_SHELF_LIFE_MULTIPLIER.shaded_room,
    promptDescription:
      "Disimpan di gudang atau teras teduh berventilasi (suhu ruang 20-27°C, tidak terpapar matahari langsung, faktor umur simpan 1,0x).",
  },
  open_heat: {
    id: "open_heat",
    label: "Terbuka / Terpapar Panas",
    shortLabel: "Terpapar Panas",
    temperatureHint: ">30°C · Lahan / bak terbuka",
    shelfLifeEffect: "Susut lebih cepat (0,65x)",
    multiplier: STORAGE_SHELF_LIFE_MULTIPLIER.open_heat,
    promptDescription:
      "Berada di area terbuka atau terpapar suhu panas (>30°C), penguapan air dan penurunan turgor berlangsung lebih cepat (faktor umur simpan 0,65x).",
  },
} as const;

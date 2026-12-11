/**
 * @file Gemini AI Grading Constants - Model defaults, timeout/retry limits, safety thresholds, image upload constraints, and mandatory disclaimers.
 */

import type { Grade } from "@/types/domain";

export const DEFAULT_GEMINI_MODEL = "gemini-2.5-flash" as const;

export const GEMINI_TIMEOUT_MS = 10_000 as const;

export const GEMINI_MAX_RETRIES = 1 as const;

export const MIN_CONFIDENCE_THRESHOLD = 70 as const;

export const DEFAULT_MONTHLY_AI_QUOTA = 30 as const;

export const DUPLICATE_PHOTO_WINDOW_DAYS = 14 as const;

export const MAX_LOT_PHOTO_WIDTH_PX = 1280 as const;

export const MAX_LOT_PHOTO_BYTES = 500 * 1024;

export const GRADE_ORDER = ["A", "B", "C", "D"] as const satisfies readonly Grade[];

export const FOOD_SAFETY_DISCLAIMER_ID =
  "Grade AI adalah indikasi mutu, bukan jaminan keamanan pangan. Foto tidak dapat mendeteksi kuman, residu pestisida, atau racun. Pembeli tetap memeriksa barang saat serah terima." as const;

export const AI_CONFIDENCE_DOWNGRADE_NOTE_ID =
  "AI ragu (keyakinan di bawah 70%) sehingga grade diturunkan 1 tingkat untuk menjaga kepercayaan pembeli." as const;

/**
 * @file Gemini AI Grading Types - Structured JSON output contracts from Google Gemini and server-evaluated safety results.
 */

import type { Grade } from "./domain";

export type GeminiRejectionReason =
  | "blurry"
  | "too_dark"
  | "wrong_commodity"
  | "suspected_screen_photo"
  | "other";

export type GeminiVisualAspect =
  | "color"
  | "freshness"
  | "surface_defect"
  | "moisture_or_rot";

export type GeminiVisualStatus = "optimal" | "warning" | "degraded";

export interface GeminiVisualIndicator {
  readonly aspect: GeminiVisualAspect;
  readonly status: GeminiVisualStatus;
  readonly summaryId: string;
}

export interface GeminiGradingPayload {
  readonly isValidPhoto: boolean;
  readonly isFreshVegetable: boolean;
  readonly matchesSelectedCommodity: boolean;
  readonly rejectionReason: GeminiRejectionReason | null;
  readonly rejectionMessageId: string | null;
  readonly detectedCommodity: string;
  readonly rawGrade: Grade | null;
  readonly confidencePct: number;
  readonly estimatedRemainingHours: number;
  readonly visualIndicators: readonly GeminiVisualIndicator[];
  readonly reasonsId: readonly string[];
}

export type EvaluatedGradingResult =
  | {
      readonly status: "rejected_photo";
      readonly rejectionReason: GeminiRejectionReason;
      readonly rejectionMessageId: string;
      readonly detectedCommodity: string;
      readonly modelName: string;
      readonly rubricVersion: string;
    }
  | {
      readonly status: "graded";
      readonly rawGrade: Grade;
      readonly effectiveGrade: Grade;
      readonly downgradedBySafetyRule: boolean;
      readonly confidencePct: number;
      readonly remainingFreshHours: number;
      readonly visualIndicators: readonly GeminiVisualIndicator[];
      readonly reasonsId: readonly string[];
      readonly modelName: string;
      readonly rubricVersion: string;
    };

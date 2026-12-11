/**
 * @file Gemini Harvest Grading Service - Executes multimodal Gemini grading with storage-adjusted shelf-life caps, Zod validation, and server-enforced safety rules.
 */

import "server-only";

import {
  GEMINI_MAX_RETRIES,
  GEMINI_TIMEOUT_MS,
  MIN_CONFIDENCE_THRESHOLD,
} from "@/constants/ai";
import { STORAGE_SHELF_LIFE_MULTIPLIER } from "@/constants/pricing";
import { getGeminiClient, getGeminiModelName } from "@/lib/gemini/client";
import { buildGradingPrompt } from "@/lib/gemini/prompts";
import {
  GEMINI_GRADING_RESPONSE_SCHEMA,
  geminiGradingPayloadSchema,
} from "@/lib/gemini/schemas";
import type { CommodityRubric, Grade, StorageCondition } from "@/types/domain";
import type { EvaluatedGradingResult, GeminiGradingPayload } from "@/types/gemini";

const NEXT_LOWER_GRADE: Readonly<Record<Grade, Grade>> = {
  A: "B",
  B: "C",
  C: "D",
  D: "D",
};

export interface EvaluateHarvestPhotoInput {
  readonly imageBase64: string;
  readonly mimeType: "image/webp" | "image/jpeg";
  readonly commodityName: string;
  readonly rubric: CommodityRubric;
  readonly shelfLifeHoursByGrade: Readonly<Record<Grade, number>>;
  readonly hoursSinceHarvest: number;
  readonly storageCondition: StorageCondition;
  readonly variety?: string | null;
  readonly farmerNotes?: string | null;
}

// Menurunkan grade satu tingkat bila keyakinan model di bawah ambang 70% untuk mencegah klaim mutu berlebih.
export function resolveEffectiveGrade(
  rawGrade: Grade,
  confidencePct: number,
): { readonly effectiveGrade: Grade; readonly downgradedBySafetyRule: boolean } {
  if (confidencePct < MIN_CONFIDENCE_THRESHOLD && rawGrade !== "D") {
    return {
      effectiveGrade: NEXT_LOWER_GRADE[rawGrade],
      downgradedBySafetyRule: true,
    };
  }
  return {
    effectiveGrade: rawGrade,
    downgradedBySafetyRule: false,
  };
}

function withTimeout<TValue>(promise: Promise<TValue>, timeoutMs: number): Promise<TValue> {
  return new Promise<TValue>((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error("Waktu penilaian AI habis (timeout)."));
    }, timeoutMs);

    promise
      .then((value) => {
        clearTimeout(timer);
        resolve(value);
      })
      .catch((error: unknown) => {
        clearTimeout(timer);
        reject(error);
      });
  });
}

async function requestGeminiGradingPayload(
  input: EvaluateHarvestPhotoInput,
  modelName: string,
): Promise<GeminiGradingPayload> {
  const client = getGeminiClient();
  const { systemInstruction, userPrompt } = buildGradingPrompt({
    commodityName: input.commodityName,
    rubric: input.rubric,
    hoursSinceHarvest: input.hoursSinceHarvest,
    storageCondition: input.storageCondition,
    variety: input.variety,
    farmerNotes: input.farmerNotes,
  });

  const response = await withTimeout(
    client.models.generateContent({
      model: modelName,
      contents: [
        {
          role: "user",
          parts: [
            { text: userPrompt },
            {
              inlineData: {
                mimeType: input.mimeType,
                data: input.imageBase64,
              },
            },
          ],
        },
      ],
      config: {
        systemInstruction,
        responseMimeType: "application/json",
        responseSchema: GEMINI_GRADING_RESPONSE_SCHEMA,
        temperature: 0.2,
      },
    }),
    GEMINI_TIMEOUT_MS,
  );

  const rawText = response.text;
  if (!rawText) {
    throw new Error("Model AI tidak mengembalikan teks penilaian.");
  }

  const parsedJson: unknown = JSON.parse(rawText);
  return geminiGradingPayloadSchema.parse(parsedJson);
}

class GeminiServiceError extends Error {
  readonly retryable: boolean;

  constructor(message: string, retryable: boolean) {
    super(message);
    this.name = "GeminiServiceError";
    this.retryable = retryable;
  }
}

function classifyGeminiError(error: unknown): GeminiServiceError {
  if (error instanceof GeminiServiceError) {
    return error;
  }

  const rawMessage = error instanceof Error ? error.message : String(error ?? "");
  const normalized = rawMessage.toLowerCase();

  if (
    normalized.includes("429") ||
    normalized.includes("resource_exhausted") ||
    normalized.includes("quota") ||
    normalized.includes("rate limit") ||
    normalized.includes("too many requests")
  ) {
    return new GeminiServiceError(
      "Layanan AI Gemini sedang mencapai batas permintaan (limit). Tunggu sekitar 1 menit lalu klik Nilai Ulang.",
      false,
    );
  }

  if (
    normalized.includes("api key") ||
    normalized.includes("api_key") ||
    normalized.includes("401") ||
    normalized.includes("403") ||
    normalized.includes("permission_denied") ||
    normalized.includes("unauthenticated")
  ) {
    return new GeminiServiceError(
      "Konfigurasi layanan AI sedang dalam pemeliharaan. Hubungi admin SINTAS.",
      false,
    );
  }

  if (
    normalized.includes("503") ||
    normalized.includes("unavailable") ||
    normalized.includes("overloaded")
  ) {
    return new GeminiServiceError(
      "Server AI Gemini sedang sibuk. Silakan tunggu sebentar lalu klik Nilai Ulang.",
      true,
    );
  }

  if (normalized.includes("timeout") || normalized.includes("waktu penilaian ai habis")) {
    return new GeminiServiceError(
      "Waktu penilaian AI habis. Pastikan koneksi stabil lalu klik Nilai Ulang.",
      true,
    );
  }

  return new GeminiServiceError(
    "Layanan penilaian AI sedang terkendala. Silakan klik Nilai Ulang beberapa saat lagi.",
    true,
  );
}

export async function evaluateHarvestPhotoWithGemini(
  input: EvaluateHarvestPhotoInput,
): Promise<{
  readonly result: EvaluatedGradingResult;
  readonly rawPayload: GeminiGradingPayload;
}> {
  const modelName = getGeminiModelName();
  let lastError: GeminiServiceError | null = null;

  for (let attempt = 0; attempt <= GEMINI_MAX_RETRIES; attempt += 1) {
    try {
      const payload = await requestGeminiGradingPayload(input, modelName);

      // Server tidak mempercayai isValidPhoto saja: bukan sayur / beda komoditas selalu ditolak.
      const notVegetable = !payload.isFreshVegetable;
      const wrongCommodity = notVegetable || !payload.matchesSelectedCommodity;

      if (wrongCommodity || !payload.isValidPhoto || payload.rawGrade === null) {
        return {
          rawPayload: payload,
          result: {
            status: "rejected_photo",
            rejectionReason: wrongCommodity
              ? "wrong_commodity"
              : (payload.rejectionReason ?? "other"),
            rejectionMessageId: notVegetable
              ? `Foto ditolak: yang terdeteksi "${payload.detectedCommodity}", bukan sayuran. Unggah foto ${input.commodityName} asli.`
              : wrongCommodity
                ? `Foto ditolak: yang terdeteksi "${payload.detectedCommodity}", bukan ${input.commodityName}. Unggah foto komoditas yang sesuai.`
                : (payload.rejectionMessageId ??
                  "Foto kurang jelas atau tidak sesuai komoditas. Silakan potret ulang di tempat yang terang."),
            detectedCommodity: payload.detectedCommodity,
            modelName,
            rubricVersion: input.rubric.version,
          },
        };
      }

      const { effectiveGrade, downgradedBySafetyRule } = resolveEffectiveGrade(
        payload.rawGrade,
        payload.confidencePct,
      );

      // Sesuaikan batas atas umur simpan deterministik dengan faktor suhu penyimpanan (1.4x / 1.0x / 0.65x).
      const storageMultiplier = STORAGE_SHELF_LIFE_MULTIPLIER[input.storageCondition];
      const adjustedMaxShelfLife = Math.max(
        1,
        Math.round(input.shelfLifeHoursByGrade[effectiveGrade] * storageMultiplier),
      );
      const deterministicCap = Math.max(
        1,
        Math.round(adjustedMaxShelfLife - Math.max(0, input.hoursSinceHarvest)),
      );
      const remainingFreshHours = Math.max(
        1,
        Math.min(Math.max(1, payload.estimatedRemainingHours), deterministicCap),
      );

      return {
        rawPayload: payload,
        result: {
          status: "graded",
          rawGrade: payload.rawGrade,
          effectiveGrade,
          downgradedBySafetyRule,
          confidencePct: payload.confidencePct,
          remainingFreshHours,
          visualIndicators: payload.visualIndicators,
          reasonsId:
            payload.reasonsId.length > 0
              ? payload.reasonsId
              : ["Penilaian visual selesai berdasarkan rubrik komoditas dan kondisi simpan."],
          modelName,
          rubricVersion: input.rubric.version,
        },
      };
    } catch (error: unknown) {
      const classified = classifyGeminiError(error);
      lastError = classified;
      if (!classified.retryable) {
        break;
      }
    }
  }

  throw (
    lastError ??
    new GeminiServiceError(
      "Layanan penilaian AI sedang tidak tersedia. Silakan coba lagi nanti.",
      false,
    )
  );
}

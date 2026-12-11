/**
 * @file Gemini Grading Schemas - Dual JSON Schema (for Gemini Structured Output) and Zod schema (for zero-trust server validation).
 */

import "server-only";

import { Type, type Schema } from "@google/genai";
import { z } from "zod";
import { GRADE_ORDER } from "@/constants/ai";
import type { GeminiGradingPayload } from "@/types/gemini";

export const GEMINI_GRADING_RESPONSE_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    isValidPhoto: {
      type: Type.BOOLEAN,
      description: "true jika foto jelas, pencahayaan cukup, dan menampilkan komoditas yang dipilih secara langsung.",
    },
    isFreshVegetable: {
      type: Type.BOOLEAN,
      description: "true HANYA jika objek utama foto adalah sayuran mentah asli. false untuk buah, manusia, hewan, benda, makanan olahan, ilustrasi, atau foto layar.",
    },
    matchesSelectedCommodity: {
      type: Type.BOOLEAN,
      description: "true HANYA jika sayuran pada foto adalah komoditas yang dipilih petani.",
    },
    rejectionReason: {
      type: Type.STRING,
      nullable: true,
      enum: ["blurry", "too_dark", "wrong_commodity", "suspected_screen_photo", "other"],
    },
    rejectionMessageId: {
      type: Type.STRING,
      nullable: true,
      description: "Pesan singkat Bahasa Indonesia mengapa foto ditolak dan saran foto ulang.",
    },
    detectedCommodity: {
      type: Type.STRING,
      description: "Nama komoditas yang terlihat pada foto dalam Bahasa Indonesia.",
    },
    rawGrade: {
      type: Type.STRING,
      nullable: true,
      enum: ["A", "B", "C", "D"],
    },
    confidencePct: {
      type: Type.INTEGER,
      description: "Tingkat keyakinan penilaian mutu dalam persen (0 sampai 100).",
    },
    estimatedRemainingHours: {
      type: Type.INTEGER,
      description: "Perkiraan sisa jam kesegaran pada grade tersebut (>= 0).",
    },
    visualIndicators: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          aspect: {
            type: Type.STRING,
            enum: ["color", "freshness", "surface_defect", "moisture_or_rot"],
          },
          status: {
            type: Type.STRING,
            enum: ["optimal", "warning", "degraded"],
          },
          summaryId: {
            type: Type.STRING,
          },
        },
        required: ["aspect", "status", "summaryId"],
      },
    },
    reasonsId: {
      type: Type.ARRAY,
      items: {
        type: Type.STRING,
      },
      description: "2 sampai 4 alasan visual singkat dalam Bahasa Indonesia sederhana.",
    },
  },
  required: [
    "isValidPhoto",
    "isFreshVegetable",
    "matchesSelectedCommodity",
    "rejectionReason",
    "rejectionMessageId",
    "detectedCommodity",
    "rawGrade",
    "confidencePct",
    "estimatedRemainingHours",
    "visualIndicators",
    "reasonsId",
  ],
};

export const geminiGradingPayloadSchema: z.ZodType<GeminiGradingPayload> = z.object({
  isValidPhoto: z.boolean(),
  isFreshVegetable: z.boolean(),
  matchesSelectedCommodity: z.boolean(),
  rejectionReason: z
    .enum(["blurry", "too_dark", "wrong_commodity", "suspected_screen_photo", "other"])
    .nullable(),
  rejectionMessageId: z.string().nullable(),
  detectedCommodity: z.string().min(1),
  rawGrade: z.enum(GRADE_ORDER).nullable(),
  confidencePct: z.number().int().min(0).max(100),
  estimatedRemainingHours: z.number().int().min(0).max(720),
  visualIndicators: z.array(
    z.object({
      aspect: z.enum(["color", "freshness", "surface_defect", "moisture_or_rot"]),
      status: z.enum(["optimal", "warning", "degraded"]),
      summaryId: z.string().min(1),
    }),
  ),
  reasonsId: z.array(z.string().min(1)).max(6),
});

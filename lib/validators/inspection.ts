/**
 * @file Order Inspection Validators - Shared Zod schema enforcing mandatory photo proof and reason when rejecting delivered produce.
 */

import { z } from "zod";

export const INSPECTION_REASON_CODES = [
  "grade_mismatch",
  "wilted_or_rotten",
  "weight_shortage",
  "wrong_commodity",
  "damaged_packaging",
  "other",
] as const;

export const inspectionSchema = z
  .object({
    orderId: z.string().uuid("ID pesanan tidak valid."),
    decision: z.enum(["accepted", "rejected"], {
      error: "Pilih keputusan terima atau tolak barang.",
    }),
    reasonCode: z.enum(INSPECTION_REASON_CODES).nullable().optional(),
    notes: z
      .string()
      .trim()
      .max(500, "Catatan inspeksi maksimal 500 karakter.")
      .nullable()
      .optional(),
    photoPaths: z.array(z.string().trim().min(1)).max(5, "Maksimal 5 foto bukti.").default([]),
  })
  // Penolakan wajib disertai minimal 1 foto bukti dan alasan agar sengketa adil serta melatih evaluasi akurasi AI.
  .superRefine((data, ctx) => {
    if (data.decision !== "rejected") {
      return;
    }

    if (!data.reasonCode) {
      ctx.addIssue({
        code: "custom",
        path: ["reasonCode"],
        message: "Alasan penolakan wajib dipilih saat menolak barang.",
      });
    }

    if (data.photoPaths.length === 0) {
      ctx.addIssue({
        code: "custom",
        path: ["photoPaths"],
        message: "Minimal 1 foto bukti kondisi barang wajib diunggah saat menolak.",
      });
    }
  });

export type InspectionReasonCode = (typeof INSPECTION_REASON_CODES)[number];
export type InspectionInput = z.infer<typeof inspectionSchema>;

export const INSPECTION_REASON_LABELS: Readonly<Record<InspectionReasonCode, string>> = {
  grade_mismatch: "Mutu fisik tidak sesuai Grade AI",
  wilted_or_rotten: "Sayur layu berat, busuk, atau berjamur",
  weight_shortage: "Berat timbangan aktual kurang dari pesanan",
  wrong_commodity: "Jenis atau varietas sayur tidak sesuai",
  damaged_packaging: "Kemasan rusak parah saat serah terima",
  other: "Kendala kondisi fisik lainnya",
} as const;

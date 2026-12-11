/**
 * @file Admin Action Validators - Shared Zod schemas for account verification, AI grade overrides, reference prices, and dispute resolution.
 */

import { z } from "zod";
import { GRADE_ORDER } from "@/constants/ai";

export const verifyUserSchema = z.object({
  profileId: z.string().uuid("ID akun tidak valid."),
  status: z.enum(["verified", "rejected"], {
    error: "Status verifikasi tidak valid.",
  }),
  note: z.string().trim().max(300, "Catatan maksimal 300 karakter.").nullable().optional(),
});

export const adminOverrideGradeSchema = z.object({
  lotId: z.string().uuid("ID lot tidak valid."),
  gradingId: z.string().uuid("ID penilaian tidak valid."),
  newGrade: z.enum(GRADE_ORDER, {
    error: "Grade baru harus salah satu dari A, B, C, atau D.",
  }),
  note: z
    .string()
    .trim()
    .min(5, "Alasan koreksi grade minimal 5 karakter.")
    .max(400, "Alasan koreksi maksimal 400 karakter."),
});

export const referencePriceSchema = z.object({
  commodityId: z.string().uuid("Komoditas wajib dipilih."),
  regency: z
    .string()
    .trim()
    .min(2, "Nama wilayah/kabupaten wajib diisi.")
    .max(100, "Nama wilayah maksimal 100 karakter."),
  pricePerKg: z.coerce
    .number()
    .int("Harga acuan harus bilangan bulat.")
    .min(100, "Harga acuan minimal Rp100.")
    .max(10_000_000, "Harga acuan terlalu tinggi."),
  supplyFactor: z.coerce
    .number()
    .min(0.5, "Faktor pasokan minimal 0,50.")
    .max(1.5, "Faktor pasokan maksimal 1,50.")
    .default(1.0),
  effectiveDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Format tanggal efektif harus YYYY-MM-DD."),
});

export const resolveDisputeSchema = z.object({
  orderId: z.string().uuid("ID pesanan tidak valid."),
  resolutionNote: z
    .string()
    .trim()
    .min(5, "Catatan resolusi sengketa minimal 5 karakter.")
    .max(500, "Catatan resolusi maksimal 500 karakter."),
  downgradeLot: z.boolean().default(false),
});

export type VerifyUserInput = z.infer<typeof verifyUserSchema>;
export type AdminOverrideGradeInput = z.infer<typeof adminOverrideGradeSchema>;
export type ReferencePriceInput = z.infer<typeof referencePriceSchema>;
export type ResolveDisputeInput = z.infer<typeof resolveDisputeSchema>;

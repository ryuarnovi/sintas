/**
 * @file Auth & Profile Validators - Shared Zod schemas for authentication, role onboarding, and profile contact updates.
 */

import { z } from "zod";

const BUYER_SEGMENT_VALUES = [
  "dapur-mbg",
  "restoran",
  "katering",
  "ritel",
  "umkm",
  "perorangan",
  "pengolah",
  "pengepul",
  "peternak",
  "kompos",
] as const;

const PHONE_REGEX = /^(\+62|62|0)8[1-9][0-9]{7,11}$/;

export const signInSchema = z.object({
  email: z.string().trim().email("Format email tidak valid."),
  password: z.string().min(8, "Kata sandi minimal 8 karakter."),
  next: z.string().optional(),
});

export const signUpSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(2, "Nama lengkap minimal 2 karakter.")
    .max(100, "Nama lengkap maksimal 100 karakter."),
  email: z.string().trim().email("Format email tidak valid."),
  password: z
    .string()
    .min(8, "Kata sandi minimal 8 karakter.")
    .max(72, "Kata sandi maksimal 72 karakter."),
  role: z.enum(["farmer", "buyer"], {
    error: "Pilih peran sebagai petani atau pembeli.",
  }),
  farmerGroup: z.string().trim().max(120, "Nama kelompok tani maksimal 120 karakter.").optional(),
  buyerSegment: z.enum(BUYER_SEGMENT_VALUES).optional(),
  phone: z
    .string()
    .trim()
    .regex(PHONE_REGEX, "Nomor HP Indonesia tidak valid, contoh: 081234567890.")
    .optional()
    .or(z.literal("")),
});

export const onboardingSchema = z.object({
  role: z.enum(["farmer", "buyer"], {
    error: "Pilih peran sebagai petani atau pembeli.",
  }),
  fullName: z.string().trim().min(2, "Nama lengkap minimal 2 karakter.").max(100),
  farmerGroup: z.string().trim().max(120).optional(),
  buyerSegment: z.enum(BUYER_SEGMENT_VALUES).optional(),
});

export const profileUpdateSchema = z.object({
  fullName: z.string().trim().min(2, "Nama lengkap minimal 2 karakter.").max(100),
  farmerGroup: z.string().trim().max(120).nullable().optional(),
  buyerSegment: z.enum(BUYER_SEGMENT_VALUES).nullable().optional(),
});

export const profileContactSchema = z.object({
  phone: z
    .string()
    .trim()
    .regex(PHONE_REGEX, "Nomor HP Indonesia tidak valid.")
    .nullable()
    .or(z.literal("")),
  whatsappNumber: z
    .string()
    .trim()
    .regex(PHONE_REGEX, "Nomor WhatsApp Indonesia tidak valid.")
    .nullable()
    .or(z.literal("")),
  notes: z.string().trim().max(300, "Catatan kontak maksimal 300 karakter.").nullable().optional(),
});

export type SignInInput = z.infer<typeof signInSchema>;
export type SignUpInput = z.infer<typeof signUpSchema>;
export type OnboardingInput = z.infer<typeof onboardingSchema>;
export type ProfileUpdateInput = z.infer<typeof profileUpdateSchema>;
export type ProfileContactInput = z.infer<typeof profileContactSchema>;

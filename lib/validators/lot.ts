/**
 * @file Harvest Lot Validators - Shared Zod schemas for creating draft lots (including storage condition), publishing with automatic price ladder confirmation, and downgrading lots.
 */

import { z } from "zod";

export const storageConditionSchema = z.enum(
  ["cold_storage", "shaded_room", "open_heat"],
  { message: "Kondisi penyimpanan pascapanen wajib dipilih." },
);

export const draftLotSchema = z.object({
  commodityId: z.string().uuid("Komoditas wajib dipilih."),
  locationId: z.string().uuid("Titik lokasi penjual wajib dipilih."),
  variety: z.string().trim().max(80, "Nama varietas maksimal 80 karakter.").nullable().optional(),
  initialWeightKg: z.coerce
    .number()
    .positive("Berat panen harus lebih dari 0 kg.")
    .max(100_000, "Berat panen terlalu besar."),
  harvestedAt: z.string().datetime({ message: "Format waktu panen tidak valid." }),
  storageCondition: storageConditionSchema.default("shaded_room"),
  perceptualHash: z.string().trim().min(8, "Sidik foto tidak valid.").max(128),
  captureLng: z.coerce.number().min(-180).max(180).nullable().optional(),
  captureLat: z.coerce.number().min(-90).max(90).nullable().optional(),
});

export const publishLotSchema = z.object({
  lotId: z.string().uuid("ID lot tidak valid."),
  finalPricePerKg: z.coerce
    .number()
    .int("Harga per kg harus bilangan bulat.")
    .min(100, "Harga per kg minimal Rp100.")
    .max(10_000_000, "Harga per kg terlalu tinggi."),
  confirmBelowFloor: z.boolean().default(false),
  agreeAutoPriceDecay: z
    .boolean()
    .default(true)
    .refine((val) => val === true, {
      message: "Setujui jadwal penyesuaian harga otomatis lintas grade sebelum menayangkan.",
    }),
});

export const downgradeLotSchema = z.object({
  lotId: z.string().uuid("ID lot tidak valid."),
  newPricePerKg: z.coerce
    .number()
    .int("Harga per kg harus bilangan bulat.")
    .min(100, "Harga per kg minimal Rp100.")
    .max(10_000_000, "Harga per kg terlalu tinggi."),
});

export const gradePriceScheduleSchema = z.object({
  A: z.coerce
    .number()
    .int("Harga Grade A harus bilangan bulat.")
    .min(100, "Harga Grade A minimal Rp100.")
    .max(10_000_000, "Harga Grade A terlalu tinggi."),
  B: z.coerce
    .number()
    .int("Harga Grade B harus bilangan bulat.")
    .min(100, "Harga Grade B minimal Rp100.")
    .max(10_000_000, "Harga Grade B terlalu tinggi."),
  C: z.coerce
    .number()
    .int("Harga Grade C harus bilangan bulat.")
    .min(100, "Harga Grade C minimal Rp100.")
    .max(10_000_000, "Harga Grade C terlalu tinggi."),
  D: z.coerce
    .number()
    .int("Harga Grade D harus bilangan bulat.")
    .min(100, "Harga Grade D minimal Rp100.")
    .max(10_000_000, "Harga Grade D terlalu tinggi."),
});

export const updatePublishedLotSchema = z.object({
  lotId: z.string().uuid("ID lot tidak valid."),
  availableWeightKg: z.coerce
    .number()
    .min(0.5, "Stok tersedia minimal 0,5 kg.")
    .max(100_000, "Stok tersedia terlalu besar."),
  gradePriceSchedule: gradePriceScheduleSchema,
});

export type DraftLotInput = z.infer<typeof draftLotSchema>;
export type PublishLotInput = z.infer<typeof publishLotSchema>;
export type DowngradeLotInput = z.infer<typeof downgradeLotSchema>;
export type UpdatePublishedLotInput = z.infer<typeof updatePublishedLotSchema>;

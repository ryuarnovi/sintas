/**
 * @file Seller Location Validators - Shared Zod schemas for public map marker coordinates and location metadata.
 */

import { z } from "zod";
import { INDONESIA_COORDINATE_BOUNDS } from "@/constants/map";

export const locationSchema = z.object({
  id: z.string().uuid("ID lokasi tidak valid.").optional(),
  label: z
    .string()
    .trim()
    .min(2, "Nama lokasi minimal 2 karakter.")
    .max(120, "Nama lokasi maksimal 120 karakter."),
  lng: z.coerce
    .number()
    .min(
      INDONESIA_COORDINATE_BOUNDS.minLng,
      "Koordinat bujur berada di luar wilayah Indonesia.",
    )
    .max(
      INDONESIA_COORDINATE_BOUNDS.maxLng,
      "Koordinat bujur berada di luar wilayah Indonesia.",
    ),
  lat: z.coerce
    .number()
    .min(
      INDONESIA_COORDINATE_BOUNDS.minLat,
      "Koordinat lintang berada di luar wilayah Indonesia.",
    )
    .max(
      INDONESIA_COORDINATE_BOUNDS.maxLat,
      "Koordinat lintang berada di luar wilayah Indonesia.",
    ),
  regency: z
    .string()
    .trim()
    .min(2, "Kabupaten/Kota wajib diisi.")
    .max(100, "Nama Kabupaten/Kota maksimal 100 karakter."),
  district: z.string().trim().max(100, "Nama kecamatan maksimal 100 karakter.").nullable().optional(),
  addressNote: z.string().trim().max(250, "Patokan alamat maksimal 250 karakter.").nullable().optional(),
  isPrimary: z.boolean().default(false),
});

export const locationIdSchema = z.object({
  locationId: z.string().uuid("ID lokasi tidak valid."),
});

export type LocationInput = z.infer<typeof locationSchema>;
export type LocationIdInput = z.infer<typeof locationIdSchema>;

/**
 * @file Order Validators - Shared Zod schemas for creating orders, farmer accept/reject responses, and order cancellation.
 */

import { z } from "zod";

export const createOrderSchema = z.object({
  lotId: z.string().uuid("ID lot tidak valid."),
  quantityKg: z.coerce
    .number()
    .positive("Jumlah pesanan minimal lebih dari 0 kg.")
    .max(100_000, "Jumlah pesanan terlalu besar."),
  deliveryMethod: z.enum(["pickup", "farmer_delivery"]).default("pickup"),
  deliveryAddress: z
    .string()
    .trim()
    .max(300, "Alamat pengantaran maksimal 300 karakter.")
    .nullable()
    .optional(),
  deliveryDistanceKm: z.coerce
    .number()
    .min(0.5)
    .max(500)
    .nullable()
    .optional(),
  buyerNote: z
    .string()
    .trim()
    .max(300, "Catatan pesanan maksimal 300 karakter.")
    .nullable()
    .optional(),
});

export const farmerRespondOrderSchema = z.object({
  orderId: z.string().uuid("ID pesanan tidak valid."),
  decision: z.enum(["accept", "reject"], {
    error: "Pilih keputusan terima atau tolak pesanan.",
  }),
  reason: z
    .string()
    .trim()
    .max(300, "Alasan maksimal 300 karakter.")
    .nullable()
    .optional(),
});

export const cancelOrderSchema = z.object({
  orderId: z.string().uuid("ID pesanan tidak valid."),
  reason: z
    .string()
    .trim()
    .max(300, "Alasan pembatalan maksimal 300 karakter.")
    .nullable()
    .optional(),
});

export type CreateOrderInput = z.infer<typeof createOrderSchema>;
export type FarmerRespondOrderInput = z.infer<typeof farmerRespondOrderSchema>;
export type CancelOrderInput = z.infer<typeof cancelOrderSchema>;

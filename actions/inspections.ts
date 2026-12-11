/**
 * @file Order Inspection Server Action - Validates buyer handover inspection, uploads private photo proof, and updates order & lot lifecycle states.
 */

"use server";

import { revalidatePath } from "next/cache";
import { MAX_LOT_PHOTO_BYTES } from "@/constants/ai";
import { APP_ROUTES, PUBLIC_ROUTES } from "@/constants/routes";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { inspectionSchema } from "@/lib/validators/inspection";
import type { ActionResult } from "@/types/common";
import type { InspectionDecision } from "@/types/domain";

const MAX_INSPECTION_PHOTOS = 5;

export interface SubmitInspectionOutput {
  readonly inspectionId: string;
  readonly orderId: string;
  readonly decision: InspectionDecision;
}

export async function submitOrderInspection(
  formData: FormData,
): Promise<ActionResult<SubmitInspectionOutput>> {
  const rawOrderId = String(formData.get("orderId") ?? "").trim();
  const rawDecision = String(formData.get("decision") ?? "").trim();
  const rawReasonCode = formData.get("reasonCode");
  const rawNotes = formData.get("notes");

  const reasonCode =
    typeof rawReasonCode === "string" && rawReasonCode.trim().length > 0
      ? rawReasonCode.trim()
      : null;
  const notes =
    typeof rawNotes === "string" && rawNotes.trim().length > 0
      ? rawNotes.trim()
      : null;

  const photoFiles = formData
    .getAll("photos")
    .filter((entry): entry is File => entry instanceof File && entry.size > 0);

  if (photoFiles.length > MAX_INSPECTION_PHOTOS) {
    return {
      ok: false,
      error: {
        code: "VALIDATION_ERROR",
        message: `Maksimal ${MAX_INSPECTION_PHOTOS} foto bukti dapat diunggah.`,
      },
    };
  }

  for (const file of photoFiles) {
    if (file.type !== "image/webp" && file.type !== "image/jpeg") {
      return {
        ok: false,
        error: {
          code: "VALIDATION_ERROR",
          message: "Format foto bukti harus JPEG atau WebP.",
        },
      };
    }
    if (file.size > MAX_LOT_PHOTO_BYTES * 2) {
      return {
        ok: false,
        error: {
          code: "VALIDATION_ERROR",
          message: "Ukuran tiap foto bukti maksimal 1 MB setelah kompresi.",
        },
      };
    }
  }

  // Validasi awal dengan placeholder path sebelum unggah ke Storage agar penolakan tanpa foto/alasan
  // langsung ditolak Zod tanpa menyisakan berkas yatim di bucket inspection-photos.
  const precheck = inspectionSchema.safeParse({
    orderId: rawOrderId,
    decision: rawDecision,
    reasonCode,
    notes,
    photoPaths: photoFiles.map((_, idx) => `pending-${idx}`),
  });

  if (!precheck.success) {
    const firstFieldError = Object.values(precheck.error.flatten().fieldErrors)
      .flat()
      .find((msg): msg is string => typeof msg === "string");
    return {
      ok: false,
      error: {
        code: "VALIDATION_ERROR",
        message: firstFieldError ?? "Periksa kembali form inspeksi penerimaan barang.",
        fieldErrors: precheck.error.flatten().fieldErrors,
      },
    };
  }

  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return {
      ok: false,
      error: { code: "UNAUTHORIZED", message: "Silakan masuk terlebih dahulu." },
    };
  }

  const { data: order } = await supabase
    .from("orders")
    .select("id, lot_id, buyer_id, farmer_id, quantity_kg, status")
    .eq("id", precheck.data.orderId)
    .maybeSingle();

  if (!order) {
    return {
      ok: false,
      error: { code: "NOT_FOUND", message: "Pesanan tidak ditemukan." },
    };
  }

  if (order.buyer_id !== user.id) {
    return {
      ok: false,
      error: {
        code: "FORBIDDEN",
        message: "Hanya pembeli pemilik pesanan yang dapat mengirim inspeksi serah terima.",
      },
    };
  }

  if (order.status !== "paid") {
    return {
      ok: false,
      error: {
        code: "CONFLICT",
        message:
          "Inspeksi hanya dapat dilakukan pada pesanan yang sudah terkonfirmasi pembayarannya.",
      },
    };
  }

  const { data: existingInspection } = await supabase
    .from("inspections")
    .select("id")
    .eq("order_id", order.id)
    .maybeSingle();

  if (existingInspection) {
    return {
      ok: false,
      error: {
        code: "CONFLICT",
        message: "Pesanan ini sudah memiliki catatan inspeksi serah terima.",
      },
    };
  }

  const uploadedPaths: string[] = [];
  for (let idx = 0; idx < photoFiles.length; idx += 1) {
    const file = photoFiles[idx];
    const ext = file.type === "image/webp" ? "webp" : "jpg";
    const storagePath = `${user.id}/${order.id}/bukti-${idx + 1}-${Date.now()}.${ext}`;
    const buffer = await file.arrayBuffer();

    const { error: uploadError } = await supabase.storage
      .from("inspection-photos")
      .upload(storagePath, buffer, {
        contentType: file.type === "image/webp" ? "image/webp" : "image/jpeg",
        upsert: false,
      });

    if (uploadError) {
      if (uploadedPaths.length > 0) {
        await supabase.storage.from("inspection-photos").remove(uploadedPaths);
      }
      return {
        ok: false,
        error: {
          code: "INTERNAL_ERROR",
          message: "Gagal mengunggah foto bukti ke penyimpanan terenkripsi.",
        },
      };
    }

    uploadedPaths.push(storagePath);
  }

  const parsed = inspectionSchema.safeParse({
    orderId: order.id,
    decision: rawDecision,
    reasonCode,
    notes,
    photoPaths: uploadedPaths,
  });

  if (!parsed.success) {
    if (uploadedPaths.length > 0) {
      await supabase.storage.from("inspection-photos").remove(uploadedPaths);
    }
    return {
      ok: false,
      error: {
        code: "VALIDATION_ERROR",
        message: "Data inspeksi tidak memenuhi syarat validasi.",
        fieldErrors: parsed.error.flatten().fieldErrors,
      },
    };
  }

  const { data: inspectionRow, error: insertError } = await supabase
    .from("inspections")
    .insert({
      order_id: order.id,
      inspector_id: user.id,
      decision: parsed.data.decision,
      reason_code: parsed.data.decision === "rejected" ? (parsed.data.reasonCode ?? null) : null,
      notes: parsed.data.notes ?? null,
      photo_paths: [...parsed.data.photoPaths],
    })
    .select("id")
    .single();

  if (insertError || !inspectionRow) {
    if (uploadedPaths.length > 0) {
      await supabase.storage.from("inspection-photos").remove(uploadedPaths);
    }
    return {
      ok: false,
      error: {
        code: "INTERNAL_ERROR",
        message: "Gagal menyimpan hasil inspeksi pesanan.",
      },
    };
  }

  const nowIso = new Date().toISOString();
  const { error: orderUpdateError } = await supabase
    .from("orders")
    .update({
      status: parsed.data.decision,
      completed_at: nowIso,
    })
    .eq("id", order.id)
    .eq("buyer_id", user.id);

  if (orderUpdateError) {
    return {
      ok: false,
      error: {
        code: "INTERNAL_ERROR",
        message: "Inspeksi tercatat, namun gagal memperbarui status pesanan.",
      },
    };
  }

  // Perbarui siklus hidup lot lewat admin client karena RLS membatasi UPDATE langsung pada lots hanya untuk petani/admin.
  const adminClient = createAdminSupabaseClient();
  const { data: lot } = await adminClient
    .from("lots")
    .select("id, initial_weight_kg, available_weight_kg, status")
    .eq("id", order.lot_id)
    .maybeSingle();

  if (lot) {
    if (parsed.data.decision === "rejected") {
      const restoredWeight = Math.min(
        Number(lot.initial_weight_kg),
        Number(lot.available_weight_kg) + Number(order.quantity_kg),
      );
      await adminClient
        .from("lots")
        .update({
          available_weight_kg: restoredWeight,
          status: "rejected",
        })
        .eq("id", lot.id);
    } else if (Number(lot.available_weight_kg) <= 0) {
      const { count: activeOrderCount } = await adminClient
        .from("orders")
        .select("id", { count: "exact", head: true })
        .eq("lot_id", lot.id)
        .in("status", ["pending_farmer", "pending_payment", "paid"]);

      if ((activeOrderCount ?? 0) === 0) {
        await adminClient
          .from("lots")
          .update({ status: "completed" })
          .eq("id", lot.id);
      }
    }
  }

  revalidatePath(APP_ROUTES.ORDERS);
  revalidatePath(APP_ROUTES.MY_LOTS);
  revalidatePath(APP_ROUTES.LOT_DETAIL(order.lot_id));
  revalidatePath(APP_ROUTES.MAP);
  revalidatePath(PUBLIC_ROUTES.PUBLIC_MAP);

  return {
    ok: true,
    data: {
      inspectionId: inspectionRow.id,
      orderId: order.id,
      decision: parsed.data.decision,
    },
  };
}

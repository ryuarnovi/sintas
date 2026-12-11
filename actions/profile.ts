/**
 * @file Profile Server Actions - Updates user display profile and private transaction contact details in Supabase.
 */

"use server";

import { revalidatePath } from "next/cache";
import { APP_ROUTES } from "@/constants/routes";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import {
  profileContactSchema,
  profileUpdateSchema,
  type ProfileContactInput,
  type ProfileUpdateInput,
} from "@/lib/validators/auth";
import type { ActionResult } from "@/types/common";

const MAX_QRIS_BYTES = 5 * 1024 * 1024;
const ALLOWED_QRIS_MIMES = new Set(["image/jpeg", "image/png", "image/webp"]);

export async function updateUserProfile(
  input: ProfileUpdateInput,
): Promise<ActionResult<{ readonly updated: boolean }>> {
  const parsed = profileUpdateSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: {
        code: "VALIDATION_ERROR",
        message: "Data profil belum valid.",
        fieldErrors: parsed.error.flatten().fieldErrors,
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

  const { error } = await supabase
    .from("profiles")
    .update({
      full_name: parsed.data.fullName,
      farmer_group: parsed.data.farmerGroup || null,
      buyer_segment: parsed.data.buyerSegment || null,
    })
    .eq("id", user.id);

  if (error) {
    return {
      ok: false,
      error: { code: "INTERNAL_ERROR", message: "Gagal memperbarui profil." },
    };
  }

  revalidatePath(APP_ROUTES.PROFILE);
  revalidatePath(APP_ROUTES.ROOT, "layout");
  return { ok: true, data: { updated: true } };
}

export async function updateProfileContact(
  input: ProfileContactInput,
): Promise<ActionResult<{ readonly updated: boolean }>> {
  const parsed = profileContactSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: {
        code: "VALIDATION_ERROR",
        message: "Format nomor kontak belum valid.",
        fieldErrors: parsed.error.flatten().fieldErrors,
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

  const { error } = await supabase.from("profile_contacts").upsert(
    {
      profile_id: user.id,
      phone: parsed.data.phone || null,
      whatsapp_number: parsed.data.whatsappNumber || null,
      notes: parsed.data.notes || null,
    },
    { onConflict: "profile_id" },
  );

  if (error) {
    return {
      ok: false,
      error: { code: "INTERNAL_ERROR", message: "Gagal menyimpan kontak transaksi." },
    };
  }

  revalidatePath(APP_ROUTES.PROFILE);
  return { ok: true, data: { updated: true } };
}

export async function updateFarmerPayoutSettings(
  formData: FormData,
): Promise<ActionResult<{ readonly qrisImagePath: string | null }>> {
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

  const bankName = String(formData.get("bankName") ?? "").trim();
  const bankAccountNumber = String(formData.get("bankAccountNumber") ?? "")
    .replace(/\s+/g, "")
    .trim();
  const bankAccountHolder = String(formData.get("bankAccountHolder") ?? "").trim();
  const existingQrisPath = String(formData.get("existingQrisPath") ?? "").trim() || null;
  const qrisFile = formData.get("qrisFile");

  if (bankAccountNumber && !/^[0-9-]{5,30}$/.test(bankAccountNumber)) {
    return {
      ok: false,
      error: {
        code: "VALIDATION_ERROR",
        message: "Nomor rekening hanya boleh berisi angka (5 sampai 30 digit).",
      },
    };
  }

  let nextQrisPath = existingQrisPath;

  if (qrisFile instanceof File && qrisFile.size > 0) {
    if (!ALLOWED_QRIS_MIMES.has(qrisFile.type)) {
      return {
        ok: false,
        error: {
          code: "VALIDATION_ERROR",
          message: "Format gambar QRIS harus JPG, PNG, atau WEBP.",
        },
      };
    }

    if (qrisFile.size > MAX_QRIS_BYTES) {
      return {
        ok: false,
        error: {
          code: "VALIDATION_ERROR",
          message: "Ukuran gambar QRIS maksimal 5 MB.",
        },
      };
    }

    const ext =
      qrisFile.type === "image/png" ? "png" : qrisFile.type === "image/webp" ? "webp" : "jpg";
    const storagePath = `${user.id}/qris-${Date.now()}.${ext}`;
    const bytes = new Uint8Array(await qrisFile.arrayBuffer());

    const { error: uploadError } = await supabase.storage
      .from("farmer-qris")
      .upload(storagePath, bytes, {
        contentType: qrisFile.type,
        upsert: true,
      });

    if (uploadError) {
      return {
        ok: false,
        error: {
          code: "INTERNAL_ERROR",
          message: "Gagal mengunggah gambar QRIS. Coba ulangi beberapa saat lagi.",
        },
      };
    }

    nextQrisPath = storagePath;
  }

  if (!bankAccountNumber && !nextQrisPath) {
    return {
      ok: false,
      error: {
        code: "VALIDATION_ERROR",
        message: "Isi minimal nomor rekening bank atau unggah gambar QRIS Anda.",
      },
    };
  }

  const { error } = await supabase.from("profile_contacts").upsert(
    {
      profile_id: user.id,
      bank_name: bankName || null,
      bank_account_number: bankAccountNumber || null,
      bank_account_holder: bankAccountHolder || null,
      qris_image_path: nextQrisPath,
    },
    { onConflict: "profile_id" },
  );

  if (error) {
    return {
      ok: false,
      error: { code: "INTERNAL_ERROR", message: "Gagal menyimpan data rekening & QRIS." },
    };
  }

  revalidatePath(APP_ROUTES.PROFILE);
  revalidatePath(APP_ROUTES.LOT_NEW);
  revalidatePath(APP_ROUTES.ORDERS);
  return { ok: true, data: { qrisImagePath: nextQrisPath } };
}

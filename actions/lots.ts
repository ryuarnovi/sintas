/**
 * @file Harvest Lot Server Actions - Handles draft lot creation (with storage condition), publishing with automatic Grade Price Ladder schedule, downgrading, and archiving.
 */

"use server";

import { revalidatePath, updateTag } from "next/cache";
import { DUPLICATE_PHOTO_WINDOW_DAYS, MAX_LOT_PHOTO_BYTES } from "@/constants/ai";
import { STORAGE_SHELF_LIFE_MULTIPLIER } from "@/constants/pricing";
import { APP_ROUTES, PUBLIC_ROUTES } from "@/constants/routes";
import { getAiQuotaStatus } from "@/lib/ai/quota";
import { buildGradePriceLadder } from "@/lib/pricing";
import { hasCompleteFarmerPayout } from "@/lib/storage";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import {
  downgradeLotSchema,
  draftLotSchema,
  publishLotSchema,
  updatePublishedLotSchema,
  type DowngradeLotInput,
  type PublishLotInput,
  type UpdatePublishedLotInput,
} from "@/lib/validators/lot";
import type { ActionResult } from "@/types/common";
import type { Json } from "@/types/database";
import type { Grade } from "@/types/domain";

const NEXT_LOWER_GRADE: Readonly<Record<Grade, Grade>> = {
  A: "B",
  B: "C",
  C: "D",
  D: "D",
};

const FALLBACK_SHELF_LIFE_HOURS: Readonly<Record<Grade, number>> = {
  A: 36,
  B: 18,
  C: 8,
  D: 2,
};

function generateLotCode(): string {
  const now = new Date();
  const yymmdd = now.toISOString().slice(2, 10).replace(/-/g, "");
  const suffix = crypto.randomUUID().slice(0, 5).toUpperCase();
  return `LOT-${yymmdd}-${suffix}`;
}

function readGradeShelfLifeHours(raw: Json | null, grade: Grade): number {
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) {
    return FALLBACK_SHELF_LIFE_HOURS[grade];
  }
  const value = (raw as Readonly<Record<string, unknown>>)[grade];
  return typeof value === "number" && value > 0 ? value : FALLBACK_SHELF_LIFE_HOURS[grade];
}

export async function createDraftLot(
  formData: FormData,
): Promise<
  ActionResult<{ readonly lotId: string; readonly photoId: string; readonly code: string }>
> {
  const photoEntry = formData.get("photo");
  if (!(photoEntry instanceof File) || photoEntry.size === 0) {
    return {
      ok: false,
      error: {
        code: "VALIDATION_ERROR",
        message: "Foto panen dari kamera wajib diunggah.",
      },
    };
  }

  if (photoEntry.size > MAX_LOT_PHOTO_BYTES * 2) {
    return {
      ok: false,
      error: {
        code: "VALIDATION_ERROR",
        message: "Ukuran foto terlalu besar. Maksimal 1 MB setelah kompresi.",
      },
    };
  }

  const parsed = draftLotSchema.safeParse({
    commodityId: formData.get("commodityId"),
    locationId: formData.get("locationId"),
    variety: formData.get("variety") || null,
    initialWeightKg: formData.get("initialWeightKg"),
    harvestedAt: formData.get("harvestedAt"),
    storageCondition: formData.get("storageCondition") || "shaded_room",
    perceptualHash: formData.get("perceptualHash"),
    captureLng: formData.get("captureLng") || null,
    captureLat: formData.get("captureLat") || null,
  });

  if (!parsed.success) {
    return {
      ok: false,
      error: {
        code: "VALIDATION_ERROR",
        message: "Periksa kembali data panen yang Anda masukkan.",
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

  // Tanpa kuota AI, draf tidak dibuat dan foto tidak diunggah.
  const { remaining } = await getAiQuotaStatus(supabase);
  if (remaining <= 0) {
    return {
      ok: false,
      error: { code: "QUOTA_EXCEEDED", message: "Kuota penilaian AI hari ini sudah habis." },
    };
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single();

  if (profile?.role !== "farmer") {
    return {
      ok: false,
      error: { code: "FORBIDDEN", message: "Hanya akun petani yang dapat memposting lot panen." },
    };
  }

  const { data: farmerContact } = await supabase
    .from("profile_contacts")
    .select("bank_account_number, qris_image_path")
    .eq("profile_id", user.id)
    .maybeSingle();

  if (!hasCompleteFarmerPayout(farmerContact)) {
    return {
      ok: false,
      error: {
        code: "FORBIDDEN",
        message:
          "Lengkapi nomor rekening bank atau gambar QRIS di halaman Profil sebelum memposting lot panen.",
      },
    };
  }

  // Tolak foto duplikat dalam jendela 14 hari terakhir untuk mencegah unggahan ulang foto lama.
  const duplicateSince = new Date(
    Date.now() - DUPLICATE_PHOTO_WINDOW_DAYS * 24 * 60 * 60 * 1000,
  ).toISOString();
  const { data: existingPhoto } = await supabase
    .from("lot_photos")
    .select("id")
    .eq("perceptual_hash", parsed.data.perceptualHash)
    .gte("created_at", duplicateSince)
    .limit(1)
    .maybeSingle();

  if (existingPhoto) {
    return {
      ok: false,
      error: {
        code: "CONFLICT",
        message:
          "Foto ini terdeteksi sudah pernah dipakai sebelumnya. Silakan potret langsung kondisi panen saat ini.",
      },
    };
  }

  const code = generateLotCode();
  const { data: lot, error: lotError } = await supabase
    .from("lots")
    .insert({
      code,
      farmer_id: user.id,
      commodity_id: parsed.data.commodityId,
      location_id: parsed.data.locationId,
      variety: parsed.data.variety || null,
      initial_weight_kg: parsed.data.initialWeightKg,
      available_weight_kg: parsed.data.initialWeightKg,
      harvested_at: parsed.data.harvestedAt,
      storage_condition: parsed.data.storageCondition,
      status: "draft",
    })
    .select("id, code")
    .single();

  if (lotError || !lot) {
    return {
      ok: false,
      error: { code: "INTERNAL_ERROR", message: "Gagal membuat draf lot panen." },
    };
  }

  const ext = photoEntry.type === "image/webp" ? "webp" : "jpg";
  const storagePath = `${user.id}/${lot.id}/primary-${Date.now()}.${ext}`;
  const buffer = await photoEntry.arrayBuffer();

  const { error: uploadError } = await supabase.storage
    .from("lot-photos")
    .upload(storagePath, buffer, {
      contentType: photoEntry.type === "image/webp" ? "image/webp" : "image/jpeg",
      upsert: false,
    });

  if (uploadError) {
    return {
      ok: false,
      error: { code: "INTERNAL_ERROR", message: "Gagal mengunggah foto ke penyimpanan." },
    };
  }

  const widthPx = Number(formData.get("widthPx")) || null;
  const heightPx = Number(formData.get("heightPx")) || null;
  const capturePoint =
    parsed.data.captureLng !== null &&
    parsed.data.captureLng !== undefined &&
    parsed.data.captureLat !== null &&
    parsed.data.captureLat !== undefined
      ? `SRID=4326;POINT(${parsed.data.captureLng} ${parsed.data.captureLat})`
      : null;

  const { data: photoRow, error: photoInsertError } = await supabase
    .from("lot_photos")
    .insert({
      lot_id: lot.id,
      storage_path: storagePath,
      perceptual_hash: parsed.data.perceptualHash,
      capture_point: capturePoint,
      width_px: widthPx,
      height_px: heightPx,
      size_bytes: photoEntry.size,
      is_primary: true,
    })
    .select("id")
    .single();

  if (photoInsertError || !photoRow) {
    return {
      ok: false,
      error: { code: "INTERNAL_ERROR", message: "Gagal menyimpan metadata foto panen." },
    };
  }

  revalidatePath(APP_ROUTES.MY_LOTS);
  return {
    ok: true,
    data: { lotId: lot.id, photoId: photoRow.id, code: lot.code },
  };
}

export async function publishLot(
  input: PublishLotInput,
): Promise<ActionResult<{ readonly lotId: string }>> {
  const parsed = publishLotSchema.safeParse(input);
  if (!parsed.success) {
    const firstFieldError = Object.values(parsed.error.flatten().fieldErrors)
      .flat()
      .find((msg): msg is string => typeof msg === "string");
    return {
      ok: false,
      error: {
        code: "VALIDATION_ERROR",
        message: firstFieldError ?? "Harga jual atau persetujuan jadwal harga tidak valid.",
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

  const { data: lot } = await supabase
    .from("lots")
    .select("id, farmer_id, status, current_grade, floor_price_per_kg, remaining_fresh_hours")
    .eq("id", parsed.data.lotId)
    .single();

  if (!lot || lot.farmer_id !== user.id) {
    return {
      ok: false,
      error: { code: "NOT_FOUND", message: "Lot panen tidak ditemukan." },
    };
  }

  const { data: farmerContact } = await supabase
    .from("profile_contacts")
    .select("bank_account_number, qris_image_path")
    .eq("profile_id", user.id)
    .maybeSingle();

  if (!hasCompleteFarmerPayout(farmerContact)) {
    return {
      ok: false,
      error: {
        code: "FORBIDDEN",
        message:
          "Lengkapi nomor rekening bank atau gambar QRIS di halaman Profil sebelum menayangkan lot.",
      },
    };
  }

  if (lot.status !== "graded" || !lot.current_grade) {
    return {
      ok: false,
      error: {
        code: "CONFLICT",
        message: "Lot harus selesai dinilai AI sebelum dapat ditayangkan ke peta.",
      },
    };
  }

  if (
    lot.floor_price_per_kg !== null &&
    parsed.data.finalPricePerKg < lot.floor_price_per_kg &&
    !parsed.data.confirmBelowFloor
  ) {
    return {
      ok: false,
      error: {
        code: "VALIDATION_ERROR",
        message:
          "Harga berada di bawah batas bawah biaya. Centang konfirmasi bila Anda tetap ingin menayangkan.",
      },
    };
  }

  const schedule = buildGradePriceLadder(lot.current_grade, parsed.data.finalPricePerKg);
  const now = new Date();
  const nowIso = now.toISOString();
  const freshWindowHours = Math.max(1, lot.remaining_fresh_hours ?? 12);
  const nextGradeAt = new Date(
    now.getTime() + freshWindowHours * 60 * 60 * 1000,
  ).toISOString();

  const { error } = await supabase
    .from("lots")
    .update({
      final_price_per_kg: parsed.data.finalPricePerKg,
      grade_price_schedule: {
        A: schedule.A,
        B: schedule.B,
        C: schedule.C,
        D: schedule.D,
      },
      next_grade_at: nextGradeAt,
      expires_at: nextGradeAt,
      auto_price_agreed_at: nowIso,
      last_grade_updated_at: nowIso,
      status: "published",
      published_at: nowIso,
    })
    .eq("id", lot.id)
    .eq("farmer_id", user.id);

  if (error) {
    return {
      ok: false,
      error: { code: "INTERNAL_ERROR", message: "Gagal menayangkan lot ke peta." },
    };
  }

  updateTag("map-regencies");
  revalidatePath(PUBLIC_ROUTES.PUBLIC_MAP);
  revalidatePath(APP_ROUTES.MAP);
  revalidatePath(APP_ROUTES.MY_LOTS);
  return { ok: true, data: { lotId: lot.id } };
}

export async function downgradeAndRepublishLot(
  input: DowngradeLotInput,
): Promise<ActionResult<{ readonly lotId: string; readonly nextGrade: Grade }>> {
  const parsed = downgradeLotSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: { code: "VALIDATION_ERROR", message: "Harga baru tidak valid." },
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

  const { data: lot } = await supabase
    .from("lots")
    .select(
      "id, farmer_id, commodity_id, current_grade, storage_condition, status, available_weight_kg",
    )
    .eq("id", parsed.data.lotId)
    .single();

  if (!lot || lot.farmer_id !== user.id || !lot.current_grade) {
    return {
      ok: false,
      error: { code: "NOT_FOUND", message: "Lot tidak ditemukan." },
    };
  }

  if (lot.available_weight_kg <= 0) {
    return {
      ok: false,
      error: { code: "CONFLICT", message: "Stok lot sudah habis." },
    };
  }

  const { data: commodity } = await supabase
    .from("commodities")
    .select("shelf_life_hours")
    .eq("id", lot.commodity_id)
    .maybeSingle();

  const nextGrade = NEXT_LOWER_GRADE[lot.current_grade];
  const schedule = buildGradePriceLadder(nextGrade, parsed.data.newPricePerKg);
  const baseHours = readGradeShelfLifeHours(commodity?.shelf_life_hours ?? null, nextGrade);
  const freshHours = Math.max(
    1,
    Math.round(baseHours * STORAGE_SHELF_LIFE_MULTIPLIER[lot.storage_condition]),
  );
  const now = new Date();
  const nowIso = now.toISOString();
  const nextGradeAt = new Date(now.getTime() + freshHours * 60 * 60 * 1000).toISOString();

  const { error } = await supabase
    .from("lots")
    .update({
      current_grade: nextGrade,
      final_price_per_kg: parsed.data.newPricePerKg,
      remaining_fresh_hours: freshHours,
      grade_price_schedule: {
        A: schedule.A,
        B: schedule.B,
        C: schedule.C,
        D: schedule.D,
      },
      next_grade_at: nextGradeAt,
      expires_at: nextGradeAt,
      last_grade_updated_at: nowIso,
      status: "published",
      published_at: nowIso,
    })
    .eq("id", lot.id)
    .eq("farmer_id", user.id);

  if (error) {
    return {
      ok: false,
      error: { code: "INTERNAL_ERROR", message: "Gagal menayangkan ulang lot." },
    };
  }

  updateTag("map-regencies");
  revalidatePath(PUBLIC_ROUTES.PUBLIC_MAP);
  revalidatePath(APP_ROUTES.MAP);
  revalidatePath(APP_ROUTES.MY_LOTS);
  return { ok: true, data: { lotId: lot.id, nextGrade } };
}

export async function archiveLot(
  lotId: string,
): Promise<ActionResult<{ readonly lotId: string }>> {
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
    .from("lots")
    .update({ status: "expired", next_grade_at: null })
    .eq("id", lotId)
    .eq("farmer_id", user.id);

  if (error) {
    return {
      ok: false,
      error: { code: "INTERNAL_ERROR", message: "Gagal mengarsipkan lot." },
    };
  }

  updateTag("map-regencies");
  revalidatePath(PUBLIC_ROUTES.PUBLIC_MAP);
  revalidatePath(APP_ROUTES.MAP);
  revalidatePath(APP_ROUTES.MY_LOTS);
  return { ok: true, data: { lotId } };
}

export async function updatePublishedLot(
  input: UpdatePublishedLotInput,
): Promise<ActionResult<{ readonly lotId: string; readonly finalPricePerKg: number }>> {
  const parsed = updatePublishedLotSchema.safeParse(input);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0]?.message ?? "Data perubahan lot belum valid.";
    return {
      ok: false,
      error: {
        code: "VALIDATION_ERROR",
        message: firstIssue,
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

  const { data: lot } = await supabase
    .from("lots")
    .select("id, farmer_id, status, current_grade, initial_weight_kg")
    .eq("id", parsed.data.lotId)
    .single();

  if (!lot || lot.farmer_id !== user.id) {
    return {
      ok: false,
      error: { code: "NOT_FOUND", message: "Lot panen tidak ditemukan." },
    };
  }

  const { data: farmerContact } = await supabase
    .from("profile_contacts")
    .select("bank_account_number, qris_image_path")
    .eq("profile_id", user.id)
    .maybeSingle();

  if (!hasCompleteFarmerPayout(farmerContact)) {
    return {
      ok: false,
      error: {
        code: "FORBIDDEN",
        message:
          "Lengkapi nomor rekening bank atau gambar QRIS di halaman Profil sebelum menayangkan lot.",
      },
    };
  }

  if (lot.status !== "published" && lot.status !== "ordered") {
    return {
      ok: false,
      error: {
        code: "CONFLICT",
        message: "Hanya lot yang sedang tayang atau aktif dipesan yang dapat diperbarui.",
      },
    };
  }

  const activeGrade = lot.current_grade ?? "B";
  const nextFinalPrice = parsed.data.gradePriceSchedule[activeGrade];
  const nextInitialWeight = Math.max(lot.initial_weight_kg, parsed.data.availableWeightKg);

  const { error } = await supabase
    .from("lots")
    .update({
      initial_weight_kg: nextInitialWeight,
      available_weight_kg: parsed.data.availableWeightKg,
      final_price_per_kg: nextFinalPrice,
      grade_price_schedule: {
        A: parsed.data.gradePriceSchedule.A,
        B: parsed.data.gradePriceSchedule.B,
        C: parsed.data.gradePriceSchedule.C,
        D: parsed.data.gradePriceSchedule.D,
      },
    })
    .eq("id", lot.id)
    .eq("farmer_id", user.id);

  if (error) {
    return {
      ok: false,
      error: { code: "INTERNAL_ERROR", message: "Gagal menyimpan perubahan harga dan stok lot." },
    };
  }

  updateTag("map-regencies");
  revalidatePath(PUBLIC_ROUTES.PUBLIC_MAP);
  revalidatePath(APP_ROUTES.MAP);
  revalidatePath(APP_ROUTES.MY_LOTS);
  revalidatePath(APP_ROUTES.LOT_DETAIL(lot.id));

  return {
    ok: true,
    data: { lotId: lot.id, finalPricePerKg: nextFinalPrice },
  };
}

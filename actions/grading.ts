/**
 * @file Gemini Grading Server Action - Runs Google Gemini multimodal grading on a draft lot with storage-condition shelf-life scaling, enforces AI quota & safety rules, and computes pricing.
 */

"use server";

import { revalidatePath } from "next/cache";
import { STORAGE_SHELF_LIFE_MULTIPLIER } from "@/constants/pricing";
import { APP_ROUTES } from "@/constants/routes";
import { evaluateHarvestPhotoWithGemini } from "@/lib/gemini/grading";
import { calculateLotPricing } from "@/lib/pricing";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import type { ActionResult } from "@/types/common";
import type { Json } from "@/types/database";
import type {
  CommodityRubric,
  Grade,
  PriceBreakdown,
  StorageCondition,
} from "@/types/domain";
import type { EvaluatedGradingResult } from "@/types/gemini";

export interface GradeLotActionOutput {
  readonly lotId: string;
  readonly storageCondition: StorageCondition;
  readonly grading: EvaluatedGradingResult;
  readonly pricing: PriceBreakdown | null;
}

function parseShelfLifeHours(raw: Json): Readonly<Record<Grade, number>> {
  const fallback: Record<Grade, number> = { A: 36, B: 18, C: 8, D: 2 };
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) {
    return fallback;
  }
  const obj = raw as Readonly<Record<string, unknown>>;
  return {
    A: typeof obj.A === "number" ? obj.A : fallback.A,
    B: typeof obj.B === "number" ? obj.B : fallback.B,
    C: typeof obj.C === "number" ? obj.C : fallback.C,
    D: typeof obj.D === "number" ? obj.D : fallback.D,
  };
}

function parseCommodityRubric(raw: Json): CommodityRubric {
  const fallback: CommodityRubric = {
    version: "v1.0",
    criteriaByGrade: {
      A: "Segar prima, warna merata, tanpa cacat permukaan.",
      B: "Layak konsumsi manusia dengan cacat visual ringan.",
      C: "Tidak layak konsumsi manusia, cocok untuk pakan ternak atau maggot.",
      D: "Busuk atau berjamur, hanya untuk kompos.",
    },
    rejectionHints: [
      "Tolak jika foto buram, gelap, atau bukan komoditas yang dipilih.",
    ],
  };

  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) {
    return fallback;
  }
  const obj = raw as Readonly<Record<string, unknown>>;
  const criteria = obj.criteriaByGrade as Readonly<Record<string, unknown>> | undefined;
  const hints = Array.isArray(obj.rejectionHints)
    ? obj.rejectionHints.filter((item): item is string => typeof item === "string")
    : fallback.rejectionHints;

  return {
    version: typeof obj.version === "string" ? obj.version : fallback.version,
    criteriaByGrade: {
      A: typeof criteria?.A === "string" ? criteria.A : fallback.criteriaByGrade.A,
      B: typeof criteria?.B === "string" ? criteria.B : fallback.criteriaByGrade.B,
      C: typeof criteria?.C === "string" ? criteria.C : fallback.criteriaByGrade.C,
      D: typeof criteria?.D === "string" ? criteria.D : fallback.criteriaByGrade.D,
    },
    rejectionHints: hints,
  };
}

const FARMER_NOTES_MAX_LENGTH = 500;

export async function gradeLotWithGemini(
  lotId: string,
  farmerNotes: string | null = null,
): Promise<ActionResult<GradeLotActionOutput>> {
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

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single();

  if (profile?.role !== "farmer") {
    return {
      ok: false,
      error: { code: "FORBIDDEN", message: "Hanya akun petani yang dapat menjalankan grading AI." },
    };
  }

  const { data: lot } = await supabase
    .from("lots")
    .select("id, farmer_id, commodity_id, location_id, harvested_at, storage_condition, status, variety")
    .eq("id", lotId)
    .eq("farmer_id", user.id)
    .single();

  if (!lot) {
    return {
      ok: false,
      error: { code: "NOT_FOUND", message: "Draf lot tidak ditemukan." },
    };
  }

  const [photoRes, commodityRes, locationRes] = await Promise.all([
    supabase
      .from("lot_photos")
      .select("id, storage_path")
      .eq("lot_id", lot.id)
      .order("is_primary", { ascending: false })
      .limit(1)
      .single(),
    supabase
      .from("commodities")
      .select(
        "id, name, default_floor_cost_per_kg, default_delivery_per_kg, shelf_life_hours, grading_rubric",
      )
      .eq("id", lot.commodity_id)
      .single(),
    supabase
      .from("locations")
      .select("regency")
      .eq("id", lot.location_id)
      .single(),
  ]);

  if (!photoRes.data || !commodityRes.data || !locationRes.data) {
    return {
      ok: false,
      error: { code: "NOT_FOUND", message: "Foto atau data komoditas lot tidak lengkap." },
    };
  }

  const { data: photoBlob, error: downloadError } = await supabase.storage
    .from("lot-photos")
    .download(photoRes.data.storage_path);

  if (downloadError || !photoBlob) {
    return {
      ok: false,
      error: { code: "INTERNAL_ERROR", message: "Gagal membaca foto panen dari penyimpanan." },
    };
  }

  const arrayBuffer = await photoBlob.arrayBuffer();
  const imageBase64 = Buffer.from(arrayBuffer).toString("base64");
  const mimeType: "image/webp" | "image/jpeg" = photoRes.data.storage_path.endsWith(".webp")
    ? "image/webp"
    : "image/jpeg";

  const shelfLifeHours = parseShelfLifeHours(commodityRes.data.shelf_life_hours);
  const rubric = parseCommodityRubric(commodityRes.data.grading_rubric);
  const hoursSinceHarvest = Math.max(
    0,
    (Date.now() - new Date(lot.harvested_at).getTime()) / (1000 * 60 * 60),
  );

  // Kuota dipakai sebelum memanggil AI (atomik), dikembalikan bila layanan AI gagal.
  const { data: quotaLeft, error: quotaError } = await supabase.rpc("consume_ai_quota");
  if (quotaError) {
    return {
      ok: false,
      error: { code: "INTERNAL_ERROR", message: "Kuota AI belum bisa diperiksa. Coba lagi." },
    };
  }
  if (quotaLeft < 0) {
    return {
      ok: false,
      error: { code: "QUOTA_EXCEEDED", message: "Kuota penilaian AI hari ini sudah habis." },
    };
  }

  let evaluated: Awaited<ReturnType<typeof evaluateHarvestPhotoWithGemini>>;
  try {
    evaluated = await evaluateHarvestPhotoWithGemini({
      imageBase64,
      mimeType,
      commodityName: commodityRes.data.name,
      rubric,
      shelfLifeHoursByGrade: shelfLifeHours,
      hoursSinceHarvest,
      storageCondition: lot.storage_condition,
      variety: lot.variety,
      farmerNotes:
        typeof farmerNotes === "string" && farmerNotes.trim().length > 0
          ? farmerNotes.trim().slice(0, FARMER_NOTES_MAX_LENGTH)
          : null,
    });
  } catch (error: unknown) {
    await createAdminSupabaseClient().rpc("refund_ai_quota", { p_profile_id: user.id });
    return {
      ok: false,
      error: {
        code: "AI_ERROR",
        message:
          error instanceof Error
            ? `${error.message} Draf lot tetap tersimpan, silakan klik Nilai Ulang.`
            : "Gagal menghubungi layanan AI. Silakan coba lagi.",
      },
    };
  }

  const { result, rawPayload } = evaluated;

  if (result.status === "rejected_photo") {
    // Foto ditolak = lot tidak boleh ada. Hapus file + draf (cascade ke lot_photos/gradings) via admin karena RLS tidak memberi izin DELETE ke petani.
    const adminClient = createAdminSupabaseClient();
    await adminClient.storage.from("lot-photos").remove([photoRes.data.storage_path]);
    await adminClient
      .from("lots")
      .delete()
      .eq("id", lot.id)
      .eq("farmer_id", user.id)
      .eq("status", "draft");

    revalidatePath(APP_ROUTES.MY_LOTS);
    return {
      ok: true,
      data: {
        lotId: lot.id,
        storageCondition: lot.storage_condition,
        grading: result,
        pricing: null,
      },
    };
  }

  const { data: refPriceRow } = await supabase
    .from("reference_prices")
    .select("price_per_kg, supply_factor")
    .eq("commodity_id", commodityRes.data.id)
    .order("effective_date", { ascending: false })
    .limit(1)
    .maybeSingle();

  const referencePricePerKg =
    refPriceRow?.price_per_kg ??
    Math.round(commodityRes.data.default_floor_cost_per_kg * 1.6);
  const supplyFactor = refPriceRow?.supply_factor ?? 1.0;

  const adjustedMaxShelfLifeHours = Math.max(
    1,
    Math.round(
      shelfLifeHours[result.effectiveGrade] *
        STORAGE_SHELF_LIFE_MULTIPLIER[lot.storage_condition],
    ),
  );

  const pricing = calculateLotPricing({
    referencePricePerKg,
    grade: result.effectiveGrade,
    remainingFreshHours: result.remainingFreshHours,
    maxShelfLifeHours: adjustedMaxShelfLifeHours,
    deliveryEstimatePerKg: commodityRes.data.default_delivery_per_kg,
    floorPricePerKg: commodityRes.data.default_floor_cost_per_kg,
    supplyFactor,
  });

  await supabase.from("gradings").insert({
    lot_id: lot.id,
    photo_id: photoRes.data.id,
    model_name: result.modelName,
    rubric_version: result.rubricVersion,
    is_valid_photo: true,
    raw_grade: result.rawGrade,
    effective_grade: result.effectiveGrade,
    confidence_pct: result.confidencePct,
    downgraded_by_safety_rule: result.downgradedBySafetyRule,
    estimated_remaining_hours: result.remainingFreshHours,
    reasons: [...result.reasonsId],
    raw_response: rawPayload as unknown as Json,
  });

  await supabase
    .from("lots")
    .update({
      status: "graded",
      current_grade: result.effectiveGrade,
      remaining_fresh_hours: result.remainingFreshHours,
      recommended_price_per_kg: pricing.recommendedPricePerKg,
      floor_price_per_kg: pricing.floorPricePerKg,
      price_breakdown: pricing as unknown as Json,
    })
    .eq("id", lot.id)
    .eq("farmer_id", user.id);

  revalidatePath(APP_ROUTES.MY_LOTS);
  revalidatePath(APP_ROUTES.PROFILE);

  return {
    ok: true,
    data: {
      lotId: lot.id,
      storageCondition: lot.storage_condition,
      grading: result,
      pricing,
    },
  };
}

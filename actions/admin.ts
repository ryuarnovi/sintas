/**
 * @file Admin Server Actions - Privileged operational mutations (user verification, AI grade override, reference price upsert, dispute resolution) with strict admin role checks and audit logging.
 */

"use server";

import { revalidatePath, revalidateTag } from "next/cache";
import { STORAGE_SHELF_LIFE_MULTIPLIER } from "@/constants/pricing";
import { APP_ROUTES, PUBLIC_ROUTES } from "@/constants/routes";
import { buildGradePriceLadder } from "@/lib/pricing";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import {
  adminOverrideGradeSchema,
  referencePriceSchema,
  resolveDisputeSchema,
  verifyUserSchema,
  type AdminOverrideGradeInput,
  type ReferencePriceInput,
  type ResolveDisputeInput,
  type VerifyUserInput,
} from "@/lib/validators/admin";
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

interface AdminContext {
  readonly adminId: string;
}

async function requireAdminContext(): Promise<ActionResult<AdminContext>> {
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
    .maybeSingle();

  if (profile?.role !== "admin") {
    return {
      ok: false,
      error: {
        code: "FORBIDDEN",
        message: "Akses ditolak. Fitur ini hanya untuk admin operasional Nirsisa.",
      },
    };
  }

  return { ok: true, data: { adminId: user.id } };
}

function readGradeShelfLifeHours(raw: Json | null, grade: Grade): number {
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) {
    return FALLBACK_SHELF_LIFE_HOURS[grade];
  }
  const value = (raw as Readonly<Record<string, unknown>>)[grade];
  return typeof value === "number" && value > 0 ? value : FALLBACK_SHELF_LIFE_HOURS[grade];
}

export async function verifyUserAccount(
  input: VerifyUserInput,
): Promise<ActionResult<{ readonly profileId: string; readonly status: "verified" | "rejected" }>> {
  const auth = await requireAdminContext();
  if (!auth.ok) {
    return auth;
  }

  const parsed = verifyUserSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: {
        code: "VALIDATION_ERROR",
        message: "Input verifikasi akun tidak valid.",
        fieldErrors: parsed.error.flatten().fieldErrors,
      },
    };
  }

  const adminClient = createAdminSupabaseClient();
  const { data: targetProfile } = await adminClient
    .from("profiles")
    .select("id, full_name, role, verification_status")
    .eq("id", parsed.data.profileId)
    .maybeSingle();

  if (!targetProfile) {
    return {
      ok: false,
      error: { code: "NOT_FOUND", message: "Akun pengguna tidak ditemukan." },
    };
  }

  const { error: updateError } = await adminClient
    .from("profiles")
    .update({ verification_status: parsed.data.status })
    .eq("id", parsed.data.profileId);

  if (updateError) {
    return {
      ok: false,
      error: { code: "INTERNAL_ERROR", message: "Gagal memperbarui status verifikasi akun." },
    };
  }

  await adminClient.from("admin_audit_logs").insert({
    admin_id: auth.data.adminId,
    action: "verify_user",
    target_table: "profiles",
    target_id: parsed.data.profileId,
    payload: {
      previousStatus: targetProfile.verification_status,
      newStatus: parsed.data.status,
      note: parsed.data.note ?? null,
      fullName: targetProfile.full_name,
      role: targetProfile.role,
    },
  });

  revalidatePath(APP_ROUTES.ADMIN);
  revalidatePath(APP_ROUTES.ADMIN_VERIFICATION);
  revalidatePath(APP_ROUTES.MAP);
  revalidatePath(PUBLIC_ROUTES.PUBLIC_MAP);

  return {
    ok: true,
    data: { profileId: parsed.data.profileId, status: parsed.data.status },
  };
}

export async function overrideLotGrade(
  input: AdminOverrideGradeInput,
): Promise<ActionResult<{ readonly lotId: string; readonly newGrade: Grade }>> {
  const auth = await requireAdminContext();
  if (!auth.ok) {
    return auth;
  }

  const parsed = adminOverrideGradeSchema.safeParse(input);
  if (!parsed.success) {
    const firstError = Object.values(parsed.error.flatten().fieldErrors)
      .flat()
      .find((msg): msg is string => typeof msg === "string");
    return {
      ok: false,
      error: {
        code: "VALIDATION_ERROR",
        message: firstError ?? "Data koreksi grade tidak valid.",
        fieldErrors: parsed.error.flatten().fieldErrors,
      },
    };
  }

  const adminClient = createAdminSupabaseClient();
  const [lotRes, gradingRes] = await Promise.all([
    adminClient
      .from("lots")
      .select("id, current_grade, final_price_per_kg, grade_price_schedule, status")
      .eq("id", parsed.data.lotId)
      .maybeSingle(),
    adminClient
      .from("gradings")
      .select("id, lot_id, effective_grade")
      .eq("id", parsed.data.gradingId)
      .eq("lot_id", parsed.data.lotId)
      .maybeSingle(),
  ]);

  if (!lotRes.data || !gradingRes.data) {
    return {
      ok: false,
      error: { code: "NOT_FOUND", message: "Lot atau catatan penilaian AI tidak ditemukan." },
    };
  }

  const nowIso = new Date().toISOString();

  const { error: gradingError } = await adminClient
    .from("gradings")
    .update({
      effective_grade: parsed.data.newGrade,
      admin_corrected_by: auth.data.adminId,
      admin_correction_note: parsed.data.note,
    })
    .eq("id", parsed.data.gradingId);

  if (gradingError) {
    return {
      ok: false,
      error: { code: "INTERNAL_ERROR", message: "Gagal menyimpan koreksi grade pada log AI." },
    };
  }

  // Jika lot memiliki harga dan jadwal tangga harga, ikut sesuaikan harga aktif ke tier grade baru.
  const currentSchedule = lotRes.data.grade_price_schedule;
  let updatedPrice = lotRes.data.final_price_per_kg;
  if (
    typeof currentSchedule === "object" &&
    currentSchedule !== null &&
    !Array.isArray(currentSchedule)
  ) {
    const candidatePrice = Number(
      (currentSchedule as Readonly<Record<string, unknown>>)[parsed.data.newGrade],
    );
    if (Number.isFinite(candidatePrice) && candidatePrice >= 100) {
      updatedPrice = Math.round(candidatePrice);
    }
  }

  const { error: lotError } = await adminClient
    .from("lots")
    .update({
      current_grade: parsed.data.newGrade,
      final_price_per_kg: updatedPrice,
      last_grade_updated_at: nowIso,
    })
    .eq("id", parsed.data.lotId);

  if (lotError) {
    return {
      ok: false,
      error: { code: "INTERNAL_ERROR", message: "Gagal memperbarui grade lot." },
    };
  }

  await adminClient.from("admin_audit_logs").insert({
    admin_id: auth.data.adminId,
    action: "correct_grade",
    target_table: "gradings",
    target_id: parsed.data.gradingId,
    payload: {
      lotId: parsed.data.lotId,
      previousGrade: gradingRes.data.effective_grade,
      newGrade: parsed.data.newGrade,
      note: parsed.data.note,
    },
  });

  revalidatePath(APP_ROUTES.ADMIN);
  revalidatePath(APP_ROUTES.ADMIN_DISPUTES);
  revalidatePath(APP_ROUTES.LOT_DETAIL(parsed.data.lotId));
  revalidatePath(APP_ROUTES.MAP);
  revalidatePath(PUBLIC_ROUTES.PUBLIC_MAP);

  return {
    ok: true,
    data: { lotId: parsed.data.lotId, newGrade: parsed.data.newGrade },
  };
}

export async function upsertReferencePrice(
  input: ReferencePriceInput,
): Promise<ActionResult<{ readonly id: string }>> {
  const auth = await requireAdminContext();
  if (!auth.ok) {
    return auth;
  }

  const parsed = referencePriceSchema.safeParse(input);
  if (!parsed.success) {
    const firstError = Object.values(parsed.error.flatten().fieldErrors)
      .flat()
      .find((msg): msg is string => typeof msg === "string");
    return {
      ok: false,
      error: {
        code: "VALIDATION_ERROR",
        message: firstError ?? "Data harga acuan tidak valid.",
        fieldErrors: parsed.error.flatten().fieldErrors,
      },
    };
  }

  const adminClient = createAdminSupabaseClient();
  const { data: upserted, error } = await adminClient
    .from("reference_prices")
    .upsert(
      {
        commodity_id: parsed.data.commodityId,
        regency: parsed.data.regency,
        price_per_kg: parsed.data.pricePerKg,
        supply_factor: parsed.data.supplyFactor,
        effective_date: parsed.data.effectiveDate,
        updated_by: auth.data.adminId,
      },
      {
        onConflict: "commodity_id,regency,effective_date",
      },
    )
    .select("id")
    .single();

  if (error || !upserted) {
    return {
      ok: false,
      error: { code: "INTERNAL_ERROR", message: "Gagal menyimpan harga acuan komoditas." },
    };
  }

  await adminClient.from("admin_audit_logs").insert({
    admin_id: auth.data.adminId,
    action: "update_reference_price",
    target_table: "reference_prices",
    target_id: upserted.id,
    payload: {
      commodityId: parsed.data.commodityId,
      regency: parsed.data.regency,
      pricePerKg: parsed.data.pricePerKg,
      supplyFactor: parsed.data.supplyFactor,
      effectiveDate: parsed.data.effectiveDate,
    },
  });

  revalidateTag("reference-prices", "max");
  revalidatePath(APP_ROUTES.ADMIN);
  revalidatePath(APP_ROUTES.ADMIN_REFERENCE_PRICES);
  revalidatePath(APP_ROUTES.LOT_NEW);

  return { ok: true, data: { id: upserted.id } };
}

export async function resolveDispute(
  input: ResolveDisputeInput,
): Promise<ActionResult<{ readonly orderId: string; readonly republished: boolean }>> {
  const auth = await requireAdminContext();
  if (!auth.ok) {
    return auth;
  }

  const parsed = resolveDisputeSchema.safeParse(input);
  if (!parsed.success) {
    const firstError = Object.values(parsed.error.flatten().fieldErrors)
      .flat()
      .find((msg): msg is string => typeof msg === "string");
    return {
      ok: false,
      error: {
        code: "VALIDATION_ERROR",
        message: firstError ?? "Catatan resolusi sengketa tidak valid.",
        fieldErrors: parsed.error.flatten().fieldErrors,
      },
    };
  }

  const adminClient = createAdminSupabaseClient();
  const { data: order } = await adminClient
    .from("orders")
    .select("id, order_code, lot_id, status")
    .eq("id", parsed.data.orderId)
    .maybeSingle();

  if (!order) {
    return {
      ok: false,
      error: { code: "NOT_FOUND", message: "Pesanan sengketa tidak ditemukan." },
    };
  }

  if (order.status !== "rejected") {
    return {
      ok: false,
      error: {
        code: "CONFLICT",
        message: "Hanya pesanan berstatus ditolak yang dapat diselesaikan sebagai sengketa.",
      },
    };
  }

  let republished = false;

  if (parsed.data.downgradeLot) {
    const { data: lot } = await adminClient
      .from("lots")
      .select(
        "id, commodity_id, current_grade, storage_condition, available_weight_kg, final_price_per_kg, grade_price_schedule",
      )
      .eq("id", order.lot_id)
      .maybeSingle();

    if (lot && lot.current_grade && Number(lot.available_weight_kg) > 0) {
      const nextGrade = NEXT_LOWER_GRADE[lot.current_grade];
      const { data: commodity } = await adminClient
        .from("commodities")
        .select("shelf_life_hours")
        .eq("id", lot.commodity_id)
        .maybeSingle();

      const fallbackPrice = Math.max(
        100,
        Math.round(((lot.final_price_per_kg ?? 4000) * 0.74) / 50) * 50,
      );
      const scheduleObj =
        typeof lot.grade_price_schedule === "object" &&
        lot.grade_price_schedule !== null &&
        !Array.isArray(lot.grade_price_schedule)
          ? (lot.grade_price_schedule as Readonly<Record<string, unknown>>)
          : null;
      const scheduledPrice = scheduleObj ? Number(scheduleObj[nextGrade]) : NaN;
      const nextPrice =
        Number.isFinite(scheduledPrice) && scheduledPrice >= 100
          ? Math.round(scheduledPrice)
          : fallbackPrice;

      const nextSchedule = buildGradePriceLadder(nextGrade, nextPrice);
      const baseHours = readGradeShelfLifeHours(commodity?.shelf_life_hours ?? null, nextGrade);
      const freshHours = Math.max(
        1,
        Math.round(baseHours * STORAGE_SHELF_LIFE_MULTIPLIER[lot.storage_condition]),
      );
      const now = new Date();
      const nowIso = now.toISOString();
      const nextGradeAt = new Date(now.getTime() + freshHours * 60 * 60 * 1000).toISOString();

      const { error: republishError } = await adminClient
        .from("lots")
        .update({
          current_grade: nextGrade,
          final_price_per_kg: nextPrice,
          remaining_fresh_hours: freshHours,
          grade_price_schedule: {
            A: nextSchedule.A,
            B: nextSchedule.B,
            C: nextSchedule.C,
            D: nextSchedule.D,
          },
          next_grade_at: nextGradeAt,
          expires_at: nextGradeAt,
          last_grade_updated_at: nowIso,
          status: "published",
          published_at: nowIso,
        })
        .eq("id", lot.id);

      if (!republishError) {
        republished = true;
      }
    }
  }

  const { error: logError } = await adminClient.from("admin_audit_logs").insert({
    admin_id: auth.data.adminId,
    action: "resolve_dispute",
    target_table: "orders",
    target_id: order.id,
    payload: {
      orderCode: order.order_code,
      lotId: order.lot_id,
      resolutionNote: parsed.data.resolutionNote,
      downgradedAndRepublished: republished,
    },
  });

  if (logError) {
    return {
      ok: false,
      error: { code: "INTERNAL_ERROR", message: "Gagal mencatat resolusi sengketa." },
    };
  }

  revalidatePath(APP_ROUTES.ADMIN);
  revalidatePath(APP_ROUTES.ADMIN_DISPUTES);
  revalidatePath(APP_ROUTES.ORDERS);
  revalidatePath(APP_ROUTES.MY_LOTS);
  revalidatePath(APP_ROUTES.MAP);
  revalidatePath(PUBLIC_ROUTES.PUBLIC_MAP);

  return {
    ok: true,
    data: { orderId: order.id, republished },
  };
}

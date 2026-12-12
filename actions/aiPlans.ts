/**
 * @file AI Plan Server Actions - Starts checkout for a 30-day AI grading plan.
 */

"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { AI_PLAN_IDS, AI_PLAN_REFERENCE_PREFIX, AI_PLANS } from "@/constants/aiPlans";
import { APP_ROUTES } from "@/constants/routes";
import { activateAiPlan } from "@/lib/ai/activatePlan";
import { getPaymentProvider } from "@/lib/payments/factory";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import type { ActionResult } from "@/types/common";

export interface AiPlanCheckoutOutput {
  readonly activated: boolean;
  readonly paymentUrl: string | null;
}

const planIdSchema = z.enum(AI_PLAN_IDS);

export async function startAiPlanCheckout(
  rawPlanId: string,
): Promise<ActionResult<AiPlanCheckoutOutput>> {
  const parsed = planIdSchema.safeParse(rawPlanId);
  if (!parsed.success) {
    return { ok: false, error: { code: "VALIDATION_ERROR", message: "Paket tidak dikenal." } };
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

  const { data: profile } = await supabase
    .from("profiles")
    .select("role, full_name")
    .eq("id", user.id)
    .single();
  if (profile?.role !== "farmer") {
    return {
      ok: false,
      error: { code: "FORBIDDEN", message: "Paket AI hanya untuk akun petani." },
    };
  }

  const plan = AI_PLANS[parsed.data];
  // Order ID Midtrans maksimal 50 karakter.
  const reference = `${AI_PLAN_REFERENCE_PREFIX}${randomUUID().replaceAll("-", "").slice(0, 24)}`;
  const appUrl = process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, "");
  const provider = getPaymentProvider();

  let session;
  try {
    session = await provider.createCheckoutSession({
      orderId: reference,
      orderCode: reference,
      amount: plan.priceIdr,
      buyerName: profile.full_name || "Petani SINTAS",
      buyerEmail: user.email ?? "petani@sintas.nirsisa.id",
      itemName: `Paket AI ${plan.label} 30 hari`,
      finishUrl: appUrl ? `${appUrl}${APP_ROUTES.AI_PLANS}?status=finish` : undefined,
    });
  } catch (error: unknown) {
    return {
      ok: false,
      error: {
        code: "INTERNAL_ERROR",
        message:
          error instanceof Error ? error.message : "Gagal terhubung ke layanan pembayaran.",
      },
    };
  }

  const adminClient = createAdminSupabaseClient();
  const { data: subscription, error: insertError } = await adminClient
    .from("ai_plan_subscriptions")
    .insert({
      profile_id: user.id,
      plan: plan.id,
      amount: plan.priceIdr,
      daily_limit: plan.dailyLimit,
      provider: session.provider,
      external_reference: session.externalReference,
      payment_url: session.paymentUrl,
    })
    .select("id")
    .single();

  if (insertError) {
    return {
      ok: false,
      error: { code: "INTERNAL_ERROR", message: "Gagal mencatat pembelian paket." },
    };
  }

  if (session.immediatePaid) {
    await activateAiPlan(adminClient, subscription.id, new Date().toISOString());
    revalidatePath(APP_ROUTES.AI_PLANS);
    revalidatePath(APP_ROUTES.PROFILE);
    revalidatePath(APP_ROUTES.LOT_NEW);
    return { ok: true, data: { activated: true, paymentUrl: null } };
  }

  if (!session.paymentUrl) {
    return {
      ok: false,
      error: { code: "INTERNAL_ERROR", message: "Halaman pembayaran tidak tersedia." },
    };
  }

  return { ok: true, data: { activated: false, paymentUrl: session.paymentUrl } };
}

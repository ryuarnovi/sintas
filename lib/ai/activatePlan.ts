/**
 * @file AI Plan Activation - Marks a subscription paid and opens its 30-day window (idempotent).
 */

import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { AI_PLAN_DURATION_DAYS } from "@/constants/aiPlans";
import type { Database } from "@/types/database";

export async function activateAiPlan(
  adminClient: SupabaseClient<Database>,
  subscriptionId: string,
  paidAt: string,
): Promise<void> {
  const { data: subscription, error } = await adminClient
    .from("ai_plan_subscriptions")
    .select("id, profile_id, plan, status")
    .eq("id", subscriptionId)
    .single();

  if (error) {
    throw new Error("Langganan paket AI tidak ditemukan.");
  }
  if (subscription.status === "paid" || subscription.status === "refunded") {
    return;
  }

  // Perpanjangan paket yang sama dimulai setelah masa aktif berjalan berakhir.
  const { data: current } = await adminClient
    .from("ai_plan_subscriptions")
    .select("period_end")
    .eq("profile_id", subscription.profile_id)
    .eq("plan", subscription.plan)
    .eq("status", "paid")
    .gt("period_end", paidAt)
    .order("period_end", { ascending: false })
    .limit(1)
    .maybeSingle();

  const start = new Date(current?.period_end ?? paidAt);
  const end = new Date(start.getTime() + AI_PLAN_DURATION_DAYS * 24 * 60 * 60 * 1000);

  const { error: updateError } = await adminClient
    .from("ai_plan_subscriptions")
    .update({
      status: "paid",
      paid_at: paidAt,
      period_start: start.toISOString(),
      period_end: end.toISOString(),
    })
    .eq("id", subscription.id)
    .neq("status", "paid");

  if (updateError) {
    throw new Error("Paket AI gagal diaktifkan.");
  }
}

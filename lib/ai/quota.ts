/**
 * @file AI Quota - Server-only reader for the daily AI grading quota.
 */

import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { FREE_DAILY_AI_QUOTA, type AiPlanId } from "@/constants/aiPlans";
import type { Database } from "@/types/database";

export interface AiQuotaStatus {
  readonly dailyLimit: number;
  readonly usedToday: number;
  readonly remaining: number;
  readonly activePlan: AiPlanId | null;
  readonly planEndsAt: string | null;
}

export async function getAiQuotaStatus(
  supabase: SupabaseClient<Database>,
): Promise<AiQuotaStatus> {
  const { data, error } = await supabase.rpc("get_ai_quota_status");
  if (error) {
    throw new Error("Kuota AI belum bisa dimuat.");
  }

  const row = data[0];
  const dailyLimit = row?.daily_limit ?? FREE_DAILY_AI_QUOTA;
  const usedToday = row?.used_today ?? 0;
  return {
    dailyLimit,
    usedToday,
    remaining: Math.max(0, dailyLimit - usedToday),
    activePlan: row?.active_plan ?? null,
    planEndsAt: row?.plan_ends_at ?? null,
  };
}

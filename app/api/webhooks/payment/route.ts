/**
 * @file Payment Webhook Route Handler (/api/webhooks/payment) - Verifies gateway signatures and idempotently updates payment & order state.
 */

import { revalidatePath } from "next/cache";
import { NextResponse, type NextRequest } from "next/server";
import { AI_PLAN_REFERENCE_PREFIX } from "@/constants/aiPlans";
import { APP_ROUTES } from "@/constants/routes";
import { activateAiPlan } from "@/lib/ai/activatePlan";
import { getPaymentProvider } from "@/lib/payments/factory";
import type { ParsedWebhookEvent } from "@/lib/payments/types";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import type { Json } from "@/types/database";

async function handleAiPlanEvent(
  adminClient: ReturnType<typeof createAdminSupabaseClient>,
  event: ParsedWebhookEvent,
  grossAmount: number,
): Promise<NextResponse> {
  const { data: subscription } = await adminClient
    .from("ai_plan_subscriptions")
    .select("id, amount, status")
    .eq("external_reference", event.externalReference)
    .maybeSingle();

  if (!subscription) {
    return NextResponse.json({ error: "Referensi pembayaran tidak ditemukan." }, { status: 404 });
  }
  if (grossAmount !== subscription.amount) {
    return NextResponse.json({ error: "Nominal pembayaran tidak sesuai." }, { status: 400 });
  }
  // Setelah lunas hanya refund yang boleh mengubah status.
  if (subscription.status === "paid" && event.status !== "refunded") {
    return NextResponse.json({ ok: true, idempotent: true });
  }

  await adminClient
    .from("ai_plan_subscriptions")
    .update({
      raw_webhook_payload: event.rawPayload as unknown as Json,
      ...(event.status === "paid" ? {} : { status: event.status }),
    })
    .eq("id", subscription.id);

  if (event.status === "paid") {
    await activateAiPlan(adminClient, subscription.id, event.paidAt ?? new Date().toISOString());
    revalidatePath(APP_ROUTES.AI_PLANS);
  }

  return NextResponse.json({ ok: true });
}

export async function POST(request: NextRequest): Promise<NextResponse> {
  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json({ error: "Payload JSON tidak valid." }, { status: 400 });
  }

  if (typeof payload !== "object" || payload === null || Array.isArray(payload)) {
    return NextResponse.json({ error: "Format payload tidak didukung." }, { status: 400 });
  }

  const record = payload as Readonly<Record<string, unknown>>;
  const provider = getPaymentProvider();

  if (!provider.verifyWebhookSignature(record, request.headers)) {
    return NextResponse.json({ error: "Signature webhook tidak valid." }, { status: 401 });
  }

  const event = provider.parseWebhookEvent(record);
  if (!event) {
    return NextResponse.json({ error: "Event pembayaran tidak dikenali." }, { status: 400 });
  }

  const adminClient = createAdminSupabaseClient();

  if (event.externalReference.startsWith(AI_PLAN_REFERENCE_PREFIX)) {
    return handleAiPlanEvent(adminClient, event, Number(record.gross_amount));
  }

  const { data: paymentRow } = await adminClient
    .from("payments")
    .select("id, order_id, status")
    .eq("external_reference", event.externalReference)
    .maybeSingle();

  if (!paymentRow) {
    return NextResponse.json({ error: "Referensi pembayaran tidak ditemukan." }, { status: 404 });
  }

  // Idempoten: abaikan webhook duplikat jika pembayaran sudah berstatus paid.
  if (paymentRow.status === "paid" && event.status === "paid") {
    return NextResponse.json({ ok: true, idempotent: true });
  }

  await adminClient
    .from("payments")
    .update({
      status: event.status,
      paid_at: event.paidAt,
      raw_webhook_payload: event.rawPayload as unknown as Json,
    })
    .eq("id", paymentRow.id);

  if (event.status === "paid") {
    await adminClient
      .from("orders")
      .update({
        status: "paid",
        paid_at: event.paidAt ?? new Date().toISOString(),
      })
      .eq("id", paymentRow.order_id)
      .eq("status", "pending_payment");
  }

  return NextResponse.json({ ok: true });
}

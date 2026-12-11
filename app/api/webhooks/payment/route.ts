/**
 * @file Payment Webhook Route Handler (/api/webhooks/payment) - Verifies gateway signatures and idempotently updates payment & order state.
 */

import { NextResponse, type NextRequest } from "next/server";
import { getPaymentProvider } from "@/lib/payments/factory";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import type { Json } from "@/types/database";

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

/**
 * @file Midtrans Payment Provider - Server-only Midtrans Snap checkout & SHA-512 webhook signature verification adapter.
 */

import "server-only";

import { createHash, timingSafeEqual } from "node:crypto";
import type { PaymentStatus } from "@/types/domain";
import type {
  CheckoutSessionInput,
  CheckoutSessionOutput,
  ParsedWebhookEvent,
  PaymentProvider,
} from "@/lib/payments/types";

function getMidtransServerKey(): string {
  const key = process.env.PAYMENT_SERVER_KEY;
  if (!key) {
    throw new Error("PAYMENT_SERVER_KEY belum dikonfigurasi untuk Midtrans.");
  }
  return key;
}

function getMidtransSnapBaseUrl(serverKey: string): string {
  return serverKey.startsWith("SB-")
    ? "https://app.sandbox.midtrans.com/snap/v1/transactions"
    : "https://app.midtrans.com/snap/v1/transactions";
}

function mapMidtransStatus(transactionStatus: string, fraudStatus?: string): PaymentStatus {
  if (transactionStatus === "settlement") {
    return "paid";
  }
  if (transactionStatus === "capture" && (!fraudStatus || fraudStatus === "accept")) {
    return "paid";
  }
  if (transactionStatus === "expire") {
    return "expired";
  }
  if (transactionStatus === "cancel" || transactionStatus === "deny") {
    return "failed";
  }
  if (transactionStatus === "refund" || transactionStatus === "partial_refund") {
    return "refunded";
  }
  return "pending";
}

export const midtransProvider: PaymentProvider = {
  providerName: "midtrans",

  async createCheckoutSession(input: CheckoutSessionInput): Promise<CheckoutSessionOutput> {
    const serverKey = getMidtransServerKey();
    const authHeader = Buffer.from(`${serverKey}:`).toString("base64");
    const response = await fetch(getMidtransSnapBaseUrl(serverKey), {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        Authorization: `Basic ${authHeader}`,
      },
      body: JSON.stringify({
        transaction_details: {
          order_id: input.orderCode,
          gross_amount: input.amount,
        },
        customer_details: {
          first_name: input.buyerName,
          email: input.buyerEmail,
        },
        ...(input.itemName
          ? {
              item_details: [
                { id: input.orderCode, price: input.amount, quantity: 1, name: input.itemName },
              ],
            }
          : {}),
        ...(input.finishUrl ? { callbacks: { finish: input.finishUrl } } : {}),
      }),
    });

    if (!response.ok) {
      throw new Error("Gagal membuat sesi pembayaran Midtrans.");
    }

    const body = (await response.json()) as { readonly redirect_url?: unknown };
    return {
      provider: "midtrans",
      externalReference: input.orderCode,
      paymentUrl: typeof body.redirect_url === "string" ? body.redirect_url : null,
      immediatePaid: false,
    };
  },

  verifyWebhookSignature(payload: Readonly<Record<string, unknown>>): boolean {
    const serverKey = process.env.PAYMENT_WEBHOOK_SECRET ?? process.env.PAYMENT_SERVER_KEY;
    if (!serverKey) {
      return false;
    }

    const orderId = typeof payload.order_id === "string" ? payload.order_id : "";
    const statusCode = typeof payload.status_code === "string" ? payload.status_code : "";
    const grossAmount = typeof payload.gross_amount === "string" ? payload.gross_amount : "";
    const signatureKey =
      typeof payload.signature_key === "string" ? payload.signature_key : "";

    if (!orderId || !statusCode || !grossAmount || !signatureKey) {
      return false;
    }

    const expected = createHash("sha512")
      .update(`${orderId}${statusCode}${grossAmount}${serverKey}`)
      .digest("hex");

    const expectedBuf = Buffer.from(expected, "utf8");
    const actualBuf = Buffer.from(signatureKey, "utf8");
    return expectedBuf.length === actualBuf.length && timingSafeEqual(expectedBuf, actualBuf);
  },

  parseWebhookEvent(payload: Readonly<Record<string, unknown>>): ParsedWebhookEvent | null {
    const orderId = typeof payload.order_id === "string" ? payload.order_id : null;
    const txStatus =
      typeof payload.transaction_status === "string" ? payload.transaction_status : null;
    if (!orderId || !txStatus) {
      return null;
    }

    const fraudStatus =
      typeof payload.fraud_status === "string" ? payload.fraud_status : undefined;
    const status = mapMidtransStatus(txStatus, fraudStatus);

    return {
      externalReference: orderId,
      status,
      paidAt: status === "paid" ? new Date().toISOString() : null,
      rawPayload: payload,
    };
  },
};

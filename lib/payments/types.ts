/**
 * @file Payment Provider Contracts - Server-only generic interface decoupling SINTAS orders from specific payment gateways.
 */

import "server-only";

import type { PaymentStatus } from "@/types/domain";

export interface CheckoutSessionInput {
  readonly orderId: string;
  readonly orderCode: string;
  readonly amount: number;
  readonly buyerName: string;
  readonly buyerEmail: string;
  readonly itemName?: string;
  readonly finishUrl?: string;
}

export interface CheckoutSessionOutput {
  readonly provider: string;
  readonly externalReference: string;
  readonly paymentUrl: string | null;
  readonly immediatePaid: boolean;
}

export interface ParsedWebhookEvent {
  readonly externalReference: string;
  readonly status: PaymentStatus;
  readonly paidAt: string | null;
  readonly rawPayload: Readonly<Record<string, unknown>>;
}

export interface PaymentProvider {
  readonly providerName: string;
  createCheckoutSession(input: CheckoutSessionInput): Promise<CheckoutSessionOutput>;
  verifyWebhookSignature(
    payload: Readonly<Record<string, unknown>>,
    headers: Headers,
  ): boolean;
  parseWebhookEvent(payload: Readonly<Record<string, unknown>>): ParsedWebhookEvent | null;
}

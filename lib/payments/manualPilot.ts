/**
 * @file Manual Pilot Payment Provider - Fallback adapter when ENABLE_PAYMENT_GATEWAY=false for early field validation.
 */

import "server-only";

import type {
  CheckoutSessionInput,
  CheckoutSessionOutput,
  ParsedWebhookEvent,
  PaymentProvider,
} from "@/lib/payments/types";

export const manualPilotProvider: PaymentProvider = {
  providerName: "manual_pilot",

  async createCheckoutSession(input: CheckoutSessionInput): Promise<CheckoutSessionOutput> {
    return {
      provider: "manual_pilot",
      externalReference: `PILOT-${input.orderCode}`,
      paymentUrl: null,
      immediatePaid: true,
    };
  },

  verifyWebhookSignature(): boolean {
    return false;
  },

  parseWebhookEvent(): ParsedWebhookEvent | null {
    return null;
  },
};

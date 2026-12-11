/**
 * @file Payment Provider Factory - Resolves the active payment adapter based on ENABLE_PAYMENT_GATEWAY and PAYMENT_PROVIDER.
 */

import "server-only";

import { manualPilotProvider } from "@/lib/payments/manualPilot";
import { midtransProvider } from "@/lib/payments/midtrans";
import type { PaymentProvider } from "@/lib/payments/types";

export function isPaymentGatewayEnabled(): boolean {
  return process.env.ENABLE_PAYMENT_GATEWAY === "true";
}

export function getPaymentProvider(): PaymentProvider {
  if (!isPaymentGatewayEnabled()) {
    return manualPilotProvider;
  }

  return midtransProvider;
}

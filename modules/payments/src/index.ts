import {
  createEvent,
  type EventEnvelope,
  type PaymentSucceededPayload,
} from "@sd-supermodules/shared";

export * from "./money.js";
export * from "./webhook.js";
export * from "./providers/paystack.js";
export * from "./providers/monnify.js";
export type { ProviderFetch } from "./providers/http.js";
export type {
  InitializePaymentInput,
  PaymentInitializationResult,
  PaymentProviderStatus,
  PaymentTransferInput,
  PaymentTransferResult,
  PaymentVerificationResult,
  VerifyPaymentInput,
  WebhookParseInput,
  WebhookParseResult,
  WebhookSignatureInput,
  WebhookSignatureResult,
} from "./providers/types.js";

export const PAYMENTS_MODULE_VERSION = "0.1.0";

export const CUSTODY_RULE = "The provider holds the money. The kit keeps the ledger.";

export function createPaymentSucceededEvent(
  payload: PaymentSucceededPayload,
  occurredAt?: string,
): EventEnvelope<"payment.succeeded", PaymentSucceededPayload> {
  return createEvent(
    "payment.succeeded",
    payload,
    occurredAt === undefined ? { source: "payments" } : { source: "payments", occurredAt },
  );
}

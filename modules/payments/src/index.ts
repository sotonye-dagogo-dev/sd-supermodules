/**
 * Provider-neutral payments core.
 * The provider holds the money. The kit keeps the ledger.
 */

import {
  createEvent,
  type EventEnvelope,
  type PaymentSucceededPayload,
} from "@sd-supermodules/shared";

export * from "./money.js";
export * from "./webhook.js";
export * from "./providers/paystack.js";
export * from "./providers/monnify.js";
export * from "./domain.js";
export * from "./repositories.js";
export * from "./ledger-service.js";
export * from "./fees.js";
export * from "./escrow.js";
export * from "./webhook-pipeline.js";
export * from "./bank-transfer.js";
export * from "./reconciliation.js";
export * from "./checkout.js";
export * from "./http.js";
export * from "./adapters/next.js";
export * from "./adapters/postgres/index.js";
export * from "./contracts/payments-storage-contract.js";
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

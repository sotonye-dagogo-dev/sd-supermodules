/**
 * Browser-safe payments entry. This entry exposes money, ledger, wallet,
 * escrow, checkout, bank transfer, reconciliation, UI, and memory storage.
 * It does not import signature verification, the webhook pipeline, provider
 * adapters, or the Postgres adapter.
 */

export * from "./money.js";
export * from "./fees.js";
export * from "./domain.js";
export * from "./repositories.js";
export * from "./ledger-service.js";
export * from "./escrow.js";
export * from "./bank-transfer.js";
export * from "./reconciliation.js";
export * from "./checkout.js";
export * from "./browser-runtime.js";
export * from "./ui/index.js";

export const PAYMENTS_BROWSER_ENTRY = true as const;

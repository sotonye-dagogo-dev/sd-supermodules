/**
 * Reusable webhook normalization and replay protection.
 * Payload shapes follow the fields handled by host code.
 * Samples in tests are sanitized.
 */

import { toMinorUnits } from "./money.js";

export interface PaymentWebhookEvent {
  readonly provider: "paystack" | "monnify";
  readonly eventId: string;
  readonly eventType: string;
  readonly reference: string;
  readonly amount: number;
  readonly currency: string;
  readonly status: string;
}

export interface WebhookReplayGuard {
  readonly seenCount: number;
  accept(event: Pick<PaymentWebhookEvent, "provider" | "eventId">): "accepted" | "duplicate";
}

export class WebhookPayloadError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "WebhookPayloadError";
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function requireString(record: Record<string, unknown>, field: string, context: string): string {
  const value = record[field];
  if (typeof value !== "string" || value.length === 0) {
    throw new WebhookPayloadError(`${context}.${field} must be a non-empty string`);
  }
  return value;
}

function requireAmount(record: Record<string, unknown>, field: string, context: string): number {
  const value = record[field];
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value < 0) {
    throw new WebhookPayloadError(`${context}.${field} must be a non-negative integer`);
  }
  return value;
}

export function assertSanitizedPayload(payload: unknown): void {
  const text = JSON.stringify(payload);
  const forbidden = [
    /sk_(?:live|test)_[A-Za-z0-9]{4,}/,
    /whsec_[A-Za-z0-9]{4,}/,
    /"authorization"\s*:\s*\{[^}]*"(?:access_code|authorization_code)"/i,
  ];
  if (forbidden.some((pattern) => pattern.test(text))) {
    throw new WebhookPayloadError("Webhook fixture contains secret or live authorization data");
  }
}

/**
 * Normalize a Paystack webhook. Unknown events return null so the host can acknowledge them.
 */
export function parsePaystackWebhook(payload: unknown): PaymentWebhookEvent | null {
  assertSanitizedPayload(payload);
  if (!isRecord(payload)) {
    throw new WebhookPayloadError("Paystack webhook must be an object");
  }
  const eventType = requireString(payload, "event", "payload");
  if (
    eventType !== "charge.success" &&
    eventType !== "charge.failed" &&
    !eventType.startsWith("transfer.") &&
    eventType !== "dedicatedaccount.assign.success"
  ) {
    return null;
  }
  const data = payload.data;
  if (!isRecord(data)) {
    throw new WebhookPayloadError("payload.data must be an object");
  }

  if (eventType === "dedicatedaccount.assign.success") {
    const accountReference = data.account_reference;
    const reference =
      typeof accountReference === "string" && accountReference.length > 0
        ? accountReference
        : requireString(data, "reference", "payload.data");
    return {
      provider: "paystack",
      eventId: String(data.id ?? reference),
      eventType,
      reference,
      amount: 0,
      currency: typeof data.currency === "string" ? data.currency : "NGN",
      status: "success",
    };
  }

  if (eventType.startsWith("transfer.")) {
    const reference =
      typeof data.reference === "string" && data.reference.length > 0
        ? data.reference
        : requireString(data, "transfer_code", "payload.data");
    return {
      provider: "paystack",
      eventId: String(data.id ?? reference),
      eventType,
      reference,
      amount: requireAmount(data, "amount", "payload.data"),
      currency: typeof data.currency === "string" ? data.currency : "NGN",
      status: typeof data.status === "string" ? data.status : "unknown",
    };
  }

  const reference = requireString(data, "reference", "payload.data");
  const amount = requireAmount(data, "amount", "payload.data");
  const currency = requireString(data, "currency", "payload.data");
  if (!/^[A-Z]{3}$/.test(currency)) {
    throw new WebhookPayloadError("payload.data.currency must be a 3-letter code");
  }
  return {
    provider: "paystack",
    eventId: String(data.id ?? reference),
    eventType,
    reference,
    amount,
    currency,
    status: typeof data.status === "string" ? data.status : "unknown",
  };
}

/**
 * Normalize a Monnify webhook. Amounts arrive in major units and become minor units.
 */
export function parseMonnifyWebhook(payload: unknown): PaymentWebhookEvent | null {
  assertSanitizedPayload(payload);
  if (!isRecord(payload)) {
    throw new WebhookPayloadError("Monnify webhook must be an object");
  }
  const eventType = requireString(payload, "eventType", "payload");
  if (eventType !== "SUCCESSFUL_TRANSACTION") {
    return null;
  }
  const data = payload.eventData;
  if (!isRecord(data)) {
    throw new WebhookPayloadError("payload.eventData must be an object");
  }
  const reference = requireString(data, "transactionReference", "payload.eventData");
  const amountMajor = data.amountPaid;
  if (typeof amountMajor !== "number" || !Number.isFinite(amountMajor) || amountMajor < 0) {
    throw new WebhookPayloadError("payload.eventData.amountPaid must be a non-negative number");
  }
  const currency =
    typeof data.currency === "string" && /^[A-Z]{3}$/.test(data.currency) ? data.currency : "NGN";
  let amount: number;
  try {
    amount = toMinorUnits(amountMajor, currency);
  } catch (error) {
    throw new WebhookPayloadError(
      error instanceof Error ? error.message : "Monnify amount could not be converted",
    );
  }
  return {
    provider: "monnify",
    eventId: String(data.transactionReference),
    eventType,
    reference,
    amount,
    currency,
    status: typeof data.paymentStatus === "string" ? data.paymentStatus : "unknown",
  };
}

export function createWebhookReplayGuard(): WebhookReplayGuard {
  const seen = new Set<string>();
  return {
    get seenCount() {
      return seen.size;
    },
    accept(event) {
      const key = `${event.provider}:${event.eventId}`;
      if (seen.has(key)) {
        return "duplicate";
      }
      seen.add(key);
      return "accepted";
    },
  };
}

export interface WebhookReplayOutcome {
  readonly events: readonly PaymentWebhookEvent[];
  readonly duplicates: number;
  readonly ignored: number;
}

/**
 * Replay a list of raw webhook payloads through the parser and replay guard.
 * The host maps each accepted event to its own ledger or order action.
 */
export function replayWebhooks(
  provider: "paystack" | "monnify",
  payloads: readonly unknown[],
): WebhookReplayOutcome {
  const guard = createWebhookReplayGuard();
  const events: PaymentWebhookEvent[] = [];
  let duplicates = 0;
  let ignored = 0;
  for (const payload of payloads) {
    const parsed =
      provider === "paystack" ? parsePaystackWebhook(payload) : parseMonnifyWebhook(payload);
    if (!parsed) {
      ignored += 1;
      continue;
    }
    if (guard.accept(parsed) === "duplicate") {
      duplicates += 1;
      continue;
    }
    events.push(parsed);
  }
  return { events, duplicates, ignored };
}

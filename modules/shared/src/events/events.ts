/**
 * Typed event contract shared by all modules.
 * Every event carries a version. Consumers reject unknown versions.
 */

export const EVENT_SCHEMA_VERSION = 1 as const;

export const EVENT_NAMES = [
  "ad.impression",
  "ad.click",
  "payment.succeeded",
  "payment.failed",
  "ledger.entry.posted",
] as const;

export type EventName = (typeof EVENT_NAMES)[number];

export interface AdImpressionPayload {
  adId: string;
  slotId: string;
  placement: string;
  provider: string;
  viewerId?: string;
  dedupeKey?: string;
  pageViewId?: string;
}

export interface AdClickPayload {
  adId: string;
  slotId: string;
  placement: string;
  provider: string;
  viewerId?: string;
  dedupeKey?: string;
  pageViewId?: string;
}

export interface PaymentSucceededPayload {
  paymentId: string;
  provider: string;
  reference: string;
  amount: number;
  currency: string;
  customerId?: string;
}

export interface PaymentFailedPayload {
  paymentId: string;
  provider: string;
  reference: string;
  amount: number;
  currency: string;
  reason?: string;
}

export interface LedgerEntryPostedPayload {
  transactionId: string;
  entryId: string;
  accountId: string;
  direction: "debit" | "credit";
  amount: number;
  currency: string;
}

export interface EventPayloadMap {
  "ad.impression": AdImpressionPayload;
  "ad.click": AdClickPayload;
  "payment.succeeded": PaymentSucceededPayload;
  "payment.failed": PaymentFailedPayload;
  "ledger.entry.posted": LedgerEntryPostedPayload;
}

export interface EventEnvelope<Name extends EventName, Payload> {
  readonly id: string;
  readonly name: Name;
  readonly version: typeof EVENT_SCHEMA_VERSION;
  readonly occurredAt: string;
  readonly source: string;
  readonly payload: Readonly<Payload>;
}

export type AnyEvent = {
  [Name in EventName]: EventEnvelope<Name, EventPayloadMap[Name]>;
}[EventName];

export interface CreateEventOptions {
  id?: string;
  occurredAt?: string;
  source?: string;
}

function nextEventId(): string {
  const cryptoValue = (globalThis as { crypto?: { randomUUID?: () => string } }).crypto;
  if (cryptoValue?.randomUUID) {
    return `evt_${cryptoValue.randomUUID()}`;
  }
  const random = Math.random().toString(36).slice(2, 12);
  return `evt_${Date.now().toString(36)}_${random}`;
}

export function createEvent<Name extends EventName>(
  name: Name,
  payload: EventPayloadMap[Name],
  options: CreateEventOptions = {},
): EventEnvelope<Name, EventPayloadMap[Name]> {
  const event = {
    id: options.id ?? nextEventId(),
    name,
    version: EVENT_SCHEMA_VERSION,
    occurredAt: options.occurredAt ?? new Date().toISOString(),
    source: options.source ?? "sd-supermodules",
    payload: Object.freeze({ ...payload }),
  } as EventEnvelope<Name, EventPayloadMap[Name]>;

  const validation = validateEvent(event);
  if (!validation.valid) {
    throw new Error(`Invalid event ${name}: ${validation.errors.join("; ")}`);
  }
  return Object.freeze(event);
}

interface PayloadRule {
  required: readonly string[];
  strings?: readonly string[];
  integers?: readonly string[];
  enums?: Record<string, readonly string[]>;
}

const payloadRules: Record<EventName, PayloadRule> = {
  "ad.impression": {
    required: ["adId", "slotId", "placement", "provider"],
    strings: ["adId", "slotId", "placement", "provider", "viewerId", "dedupeKey", "pageViewId"],
  },
  "ad.click": {
    required: ["adId", "slotId", "placement", "provider"],
    strings: ["adId", "slotId", "placement", "provider", "viewerId", "dedupeKey", "pageViewId"],
  },
  "payment.succeeded": {
    required: ["paymentId", "provider", "reference", "amount", "currency"],
    strings: ["paymentId", "provider", "reference", "currency", "customerId"],
    integers: ["amount"],
  },
  "payment.failed": {
    required: ["paymentId", "provider", "reference", "amount", "currency"],
    strings: ["paymentId", "provider", "reference", "currency", "reason"],
    integers: ["amount"],
  },
  "ledger.entry.posted": {
    required: ["transactionId", "entryId", "accountId", "direction", "amount", "currency"],
    strings: ["transactionId", "entryId", "accountId", "currency"],
    integers: ["amount"],
    enums: { direction: ["debit", "credit"] },
  },
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function validatePayload(name: EventName, payload: unknown): string[] {
  const errors: string[] = [];
  if (!isRecord(payload)) {
    return ["payload: expected object"];
  }
  const rule = payloadRules[name];
  for (const field of rule.required) {
    if (payload[field] === undefined) {
      errors.push(`payload.${field}: required field is missing`);
    }
  }
  for (const field of rule.strings ?? []) {
    const value = payload[field];
    if (value !== undefined && (typeof value !== "string" || value.length === 0)) {
      errors.push(`payload.${field}: expected non-empty string`);
    }
  }
  for (const field of rule.integers ?? []) {
    const value = payload[field];
    if (
      value !== undefined &&
      (typeof value !== "number" || !Number.isSafeInteger(value) || value < 0)
    ) {
      errors.push(`payload.${field}: expected non-negative integer`);
    }
  }
  for (const [field, allowed] of Object.entries(rule.enums ?? {})) {
    const value = payload[field];
    if (value !== undefined && (typeof value !== "string" || !allowed.includes(value))) {
      errors.push(`payload.${field}: expected one of ${allowed.join(", ")}`);
    }
  }
  return errors;
}

export interface EventValidationResult {
  valid: boolean;
  errors: string[];
}

export function validateEvent(
  value: unknown,
  supportedVersion: number = EVENT_SCHEMA_VERSION,
): EventValidationResult {
  const errors: string[] = [];
  if (!isRecord(value)) {
    return { valid: false, errors: ["event: expected object"] };
  }
  if (typeof value.id !== "string" || value.id.length === 0) {
    errors.push("id: expected non-empty string");
  }
  if (typeof value.name !== "string" || !EVENT_NAMES.includes(value.name as EventName)) {
    errors.push(`name: expected one of ${EVENT_NAMES.join(", ")}`);
  }
  if (value.version !== EVENT_SCHEMA_VERSION) {
    errors.push(`version: expected ${EVENT_SCHEMA_VERSION}`);
  }
  if (typeof value.version === "number" && value.version !== supportedVersion) {
    errors.push(`version: unsupported version ${value.version}`);
  }
  if (typeof value.occurredAt !== "string" || Number.isNaN(Date.parse(value.occurredAt))) {
    errors.push("occurredAt: expected ISO date string");
  }
  if (typeof value.source !== "string" || value.source.length === 0) {
    errors.push("source: expected non-empty string");
  }
  if (typeof value.name === "string" && EVENT_NAMES.includes(value.name as EventName)) {
    errors.push(...validatePayload(value.name as EventName, value.payload));
  }
  return { valid: errors.length === 0, errors };
}

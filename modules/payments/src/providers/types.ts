import type { ProviderResponse } from "@sd-supermodules/shared";
import { assertMinorUnits, getCurrencyDefinition, type CurrencyCode } from "../money.js";
import type { PaymentWebhookEvent } from "../webhook.js";

export type PaymentProviderStatus = "success" | "failed" | "pending";

export interface InitializePaymentInput {
  readonly amountMinor: number;
  readonly currency?: string;
  readonly email: string;
  readonly reference: string;
  readonly callbackUrl?: string;
  readonly metadata?: Record<string, unknown>;
  readonly channels?: readonly string[];
  readonly customerName?: string;
  readonly description?: string;
  readonly paymentMethods?: readonly string[];
}

export interface PaymentInitializationResult {
  readonly provider: string;
  readonly authorizationUrl: string;
  readonly accessCode: string | null;
  readonly reference: string;
  readonly providerReference: string | null;
}

export interface VerifyPaymentInput {
  readonly reference: string;
}

export interface PaymentVerificationResult {
  readonly provider: string;
  readonly status: PaymentProviderStatus;
  readonly reference: string;
  readonly amountMinor: number;
  readonly currency: string;
  readonly customerEmail: string | null;
  readonly metadata: Record<string, unknown>;
  readonly providerReference: string | null;
  readonly providerStatus: string;
}

export interface PaymentTransferInput {
  readonly amountMinor: number;
  readonly currency?: string;
  readonly recipient: string;
  readonly reference: string;
  readonly reason?: string;
  readonly source?: string;
}

export interface PaymentTransferResult {
  readonly provider: string;
  readonly transferCode: string;
  readonly reference: string;
  readonly status: string;
  readonly providerReference: string | null;
}

export interface WebhookSignatureInput {
  readonly rawBody: string;
  readonly signature: string;
}

export interface WebhookSignatureResult {
  readonly valid: boolean;
}

export interface WebhookParseInput {
  readonly rawBody: string;
  readonly signature: string;
}

export interface WebhookParseResult {
  readonly event: PaymentWebhookEvent | null;
}

export class ProviderRequestError extends Error {
  readonly code: string;
  readonly retryable: boolean;

  constructor(code: string, message: string, retryable = false) {
    super(message);
    this.name = "ProviderRequestError";
    this.code = code;
    this.retryable = retryable;
  }
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function requireRecord(value: unknown, field: string): Record<string, unknown> {
  if (!isRecord(value)) {
    throw new ProviderRequestError("invalid_request", `${field} must be an object`);
  }
  return value;
}

export function requireStringField(
  record: Record<string, unknown>,
  field: string,
  context = "payload",
  code = "invalid_request",
): string {
  const value = record[field];
  if (typeof value !== "string" || value.length === 0) {
    throw new ProviderRequestError(code, `${context}.${field} must be a non-empty string`);
  }
  return value;
}

export function optionalStringField(
  record: Record<string, unknown>,
  field: string,
  context = "payload",
  code = "invalid_request",
): string | undefined {
  const value = record[field];
  if (value === undefined) {
    return undefined;
  }
  if (typeof value !== "string" || value.length === 0) {
    throw new ProviderRequestError(code, `${context}.${field} must be a non-empty string`);
  }
  return value;
}

export function requireRecordField(
  record: Record<string, unknown>,
  field: string,
  context: string,
  code = "invalid_response",
): Record<string, unknown> {
  const value = record[field];
  if (!isRecord(value)) {
    throw new ProviderRequestError(code, `${context}.${field} must be an object`);
  }
  return value;
}

export function optionalRecordField(
  record: Record<string, unknown>,
  field: string,
  context = "payload",
): Record<string, unknown> | undefined {
  const value = record[field];
  if (value === undefined) {
    return undefined;
  }
  if (!isRecord(value)) {
    throw new ProviderRequestError("invalid_request", `${context}.${field} must be an object`);
  }
  return value;
}

export function optionalStringListField(
  record: Record<string, unknown>,
  field: string,
  context = "payload",
): readonly string[] | undefined {
  const value = record[field];
  if (value === undefined) {
    return undefined;
  }
  if (
    !Array.isArray(value) ||
    value.some((item) => typeof item !== "string" || item.length === 0)
  ) {
    throw new ProviderRequestError(
      "invalid_request",
      `${context}.${field} must be an array of non-empty strings`,
    );
  }
  return value;
}

export function requirePositiveMinorAmount(value: unknown, field = "amountMinor"): number {
  if (typeof value !== "number") {
    throw new ProviderRequestError("invalid_request", `${field} must be an integer in minor units`);
  }
  let amount: number;
  try {
    amount = assertMinorUnits(value, field);
  } catch (error) {
    throw new ProviderRequestError(
      "invalid_request",
      error instanceof Error ? error.message : `${field} must be an integer in minor units`,
    );
  }
  if (amount <= 0) {
    throw new ProviderRequestError("invalid_request", `${field} must be greater than zero`);
  }
  return amount;
}

export function requireMinorAmount(value: unknown, field: string): number {
  if (typeof value !== "number") {
    throw new ProviderRequestError(
      "invalid_response",
      `${field} must be an integer in minor units`,
    );
  }
  try {
    return assertMinorUnits(value, field);
  } catch (error) {
    throw new ProviderRequestError(
      "invalid_response",
      error instanceof Error ? error.message : `${field} must be an integer in minor units`,
    );
  }
}

export function resolveCurrency(value: unknown): CurrencyCode {
  const currency = value === undefined ? "NGN" : value;
  if (typeof currency !== "string" || currency.length === 0) {
    throw new ProviderRequestError("invalid_request", "currency must be a 3-letter code");
  }
  try {
    return getCurrencyDefinition(currency).code;
  } catch (error) {
    throw new ProviderRequestError(
      "invalid_request",
      error instanceof Error ? error.message : "Unknown currency",
    );
  }
}

export function failureResponse(
  providerId: string,
  operation: string,
  code: string,
  message: string,
  retryable: boolean,
): ProviderResponse {
  return {
    ok: false,
    providerId,
    operation,
    error: { code, message, retryable },
  };
}

export function successResponse<T>(
  providerId: string,
  operation: string,
  result: T,
): ProviderResponse<T> {
  return {
    ok: true,
    providerId,
    operation,
    result,
  };
}

export function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "Unknown provider error";
}

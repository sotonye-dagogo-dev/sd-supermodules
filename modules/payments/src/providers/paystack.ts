import { createHmac } from "node:crypto";
import {
  defineProvider,
  getProviderConfig,
  type ProviderAdapter,
  type ProviderRequest,
  type ProviderResponse,
} from "@sd-supermodules/shared";
import { parsePaystackWebhook } from "../webhook.js";
import {
  JSON_HEADERS,
  mapHttpStatusError,
  normalizeBaseUrl,
  requestProviderJson,
  type ProviderFetch,
} from "./http.js";
import { timingSafeHexEqual } from "./signature.js";
import {
  errorMessage,
  failureResponse,
  isRecord,
  optionalStringField,
  ProviderRequestError,
  requireMinorAmount,
  requirePositiveMinorAmount,
  requireRecord,
  requireRecordField,
  requireStringField,
  resolveCurrency,
  successResponse,
  type PaymentInitializationResult,
  type PaymentProviderStatus,
  type PaymentTransferResult,
  type PaymentVerificationResult,
  type WebhookParseResult,
  type WebhookSignatureResult,
} from "./types.js";

export const PAYSTACK_PROVIDER_ID = "paystack" as const;
export const PAYSTACK_BASE_URL = "https://api.paystack.co";
export const PAYSTACK_CAPABILITIES = Object.freeze([
  "initialize",
  "verify",
  "transfer",
  "verify-webhook",
  "parse-webhook",
] as const);

export interface PaystackAdapterOptions {
  readonly config: unknown;
  readonly fetch?: ProviderFetch;
  readonly timeoutMs?: number;
}

interface PaystackContext {
  readonly baseUrl: string;
  readonly apiKey: string | undefined;
  readonly webhookSecret: string | undefined;
  readonly fetchImpl: ProviderFetch | undefined;
  readonly timeoutMs: number;
}

function nonEmpty(value: unknown): string | undefined {
  return typeof value === "string" && value.length > 0 ? value : undefined;
}

function resolveContext(options: PaystackAdapterOptions): PaystackContext {
  const provider = getProviderConfig(options.config, PAYSTACK_PROVIDER_ID);
  const apiKey = nonEmpty(provider.apiKey);
  const webhookSecret = nonEmpty(provider.webhookSecret) ?? apiKey;
  return {
    baseUrl: normalizeBaseUrl(nonEmpty(provider.baseUrl) ?? PAYSTACK_BASE_URL),
    apiKey,
    webhookSecret,
    fetchImpl: options.fetch,
    timeoutMs: options.timeoutMs ?? 15_000,
  };
}

function requireApiKey(context: PaystackContext): string {
  if (!context.apiKey) {
    throw new ProviderRequestError("provider_unavailable", "Paystack API key is not configured");
  }
  return context.apiKey;
}

function requireWebhookSecret(context: PaystackContext): string {
  if (!context.webhookSecret) {
    throw new ProviderRequestError(
      "provider_unavailable",
      "Paystack webhook secret is not configured",
    );
  }
  return context.webhookSecret;
}

/**
 * Paystack signs raw webhook bodies with HMAC SHA512 using the secret key.
 * The header name is x-paystack-signature.
 */
export function verifyPaystackWebhookSignature(
  rawBody: string,
  signature: string,
  secret: string,
): boolean {
  if (
    typeof rawBody !== "string" ||
    typeof signature !== "string" ||
    typeof secret !== "string" ||
    secret.length === 0 ||
    signature.length === 0
  ) {
    return false;
  }
  const expected = createHmac("sha512", secret).update(rawBody).digest("hex");
  return timingSafeHexEqual(expected, signature);
}

function envelopeRecord(
  data: unknown,
  status: number,
  ok: boolean,
  text: string,
): Record<string, unknown> {
  if (!ok) {
    throw mapHttpStatusError("Paystack", status, text);
  }
  if (!isRecord(data)) {
    throw new ProviderRequestError("invalid_response", "Paystack response must be an object");
  }
  if (data.status === false) {
    const message =
      typeof data.message === "string" && data.message.length > 0
        ? data.message
        : "Paystack rejected the request";
    throw new ProviderRequestError("provider_rejected", message);
  }
  if (data.status !== true) {
    throw new ProviderRequestError(
      "invalid_response",
      "Paystack response must include a boolean status",
    );
  }
  return data;
}

function mapPaystackStatus(status: string): PaymentProviderStatus {
  const normalized = status.trim().toLowerCase();
  if (normalized === "success") {
    return "success";
  }
  if (normalized === "failed" || normalized === "reversed") {
    return "failed";
  }
  return "pending";
}

function responseCurrency(value: unknown): string {
  return typeof value === "string" && /^[A-Z]{3}$/.test(value) ? value : "NGN";
}

async function initializePayment(
  context: PaystackContext,
  payload: unknown,
  operation: string,
  signal?: AbortSignal,
): Promise<ProviderResponse> {
  const apiKey = requireApiKey(context);
  const input = requireRecord(payload, "payload");
  const amountMinor = requirePositiveMinorAmount(input.amountMinor);
  const currency = resolveCurrency(input.currency);
  const email = requireStringField(input, "email");
  const reference = requireStringField(input, "reference");
  const callbackUrl = optionalStringField(input, "callbackUrl");
  const metadata = input.metadata;
  if (metadata !== undefined && !isRecord(metadata)) {
    throw new ProviderRequestError("invalid_request", "payload.metadata must be an object");
  }
  const channels = input.channels;
  if (
    channels !== undefined &&
    (!Array.isArray(channels) || channels.some((item) => typeof item !== "string"))
  ) {
    throw new ProviderRequestError(
      "invalid_request",
      "payload.channels must be an array of strings",
    );
  }

  const body: Record<string, unknown> = {
    email,
    amount: amountMinor,
    currency,
    reference,
  };
  if (callbackUrl !== undefined) {
    body.callback_url = callbackUrl;
  }
  if (metadata !== undefined) {
    body.metadata = metadata;
  }
  if (channels !== undefined) {
    body.channels = channels;
  }

  const response = await requestProviderJson(
    context.fetchImpl,
    `${context.baseUrl}/transaction/initialize`,
    {
      method: "POST",
      headers: { ...JSON_HEADERS, Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify(body),
      ...(signal === undefined ? {} : { signal }),
    },
    context.timeoutMs,
  );
  const envelope = envelopeRecord(response.data, response.status, response.ok, response.text);
  const data = requireRecordField(envelope, "data", "response");
  const authorizationUrl = requireStringField(data, "authorization_url", "response.data");
  const accessCode = requireStringField(data, "access_code", "response.data");
  const returnedReference = optionalStringField(data, "reference", "response.data") ?? reference;
  const result: PaymentInitializationResult = {
    provider: PAYSTACK_PROVIDER_ID,
    authorizationUrl,
    accessCode,
    reference: returnedReference,
    providerReference: null,
  };
  return successResponse(PAYSTACK_PROVIDER_ID, operation, result);
}

async function verifyPayment(
  context: PaystackContext,
  payload: unknown,
  operation: string,
  signal?: AbortSignal,
): Promise<ProviderResponse> {
  const apiKey = requireApiKey(context);
  const input = requireRecord(payload, "payload");
  const reference = requireStringField(input, "reference");
  const response = await requestProviderJson(
    context.fetchImpl,
    `${context.baseUrl}/transaction/verify/${encodeURIComponent(reference)}`,
    {
      method: "GET",
      headers: { ...JSON_HEADERS, Authorization: `Bearer ${apiKey}` },
      ...(signal === undefined ? {} : { signal }),
    },
    context.timeoutMs,
  );
  const envelope = envelopeRecord(response.data, response.status, response.ok, response.text);
  const data = requireRecordField(envelope, "data", "response");
  const providerStatus =
    typeof data.status === "string" && data.status.length > 0 ? data.status : "unknown";
  const returnedReference = optionalStringField(data, "reference", "response.data") ?? reference;
  const amountMinor = requireMinorAmount(data.amount, "response.data.amount");
  const customer = isRecord(data.customer) ? data.customer : undefined;
  const customerEmail =
    customer && typeof customer.email === "string" && customer.email.length > 0
      ? customer.email
      : null;
  const result: PaymentVerificationResult = {
    provider: PAYSTACK_PROVIDER_ID,
    status: mapPaystackStatus(providerStatus),
    reference: returnedReference,
    amountMinor,
    currency: responseCurrency(data.currency),
    customerEmail,
    metadata: isRecord(data.metadata) ? data.metadata : {},
    providerReference: null,
    providerStatus,
  };
  return successResponse(PAYSTACK_PROVIDER_ID, operation, result);
}

async function transferPayment(
  context: PaystackContext,
  payload: unknown,
  operation: string,
  signal?: AbortSignal,
): Promise<ProviderResponse> {
  const apiKey = requireApiKey(context);
  const input = requireRecord(payload, "payload");
  const amountMinor = requirePositiveMinorAmount(input.amountMinor);
  const currency = input.currency === undefined ? undefined : resolveCurrency(input.currency);
  const recipient = requireStringField(input, "recipient");
  const reference = requireStringField(input, "reference");
  const reason = optionalStringField(input, "reason");
  const source = optionalStringField(input, "source") ?? "balance";
  const body: Record<string, unknown> = {
    source,
    amount: amountMinor,
    recipient,
    reference,
  };
  if (reason !== undefined) {
    body.reason = reason;
  }
  if (currency !== undefined) {
    body.currency = currency;
  }
  const response = await requestProviderJson(
    context.fetchImpl,
    `${context.baseUrl}/transfer`,
    {
      method: "POST",
      headers: { ...JSON_HEADERS, Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify(body),
      ...(signal === undefined ? {} : { signal }),
    },
    context.timeoutMs,
  );
  const envelope = envelopeRecord(response.data, response.status, response.ok, response.text);
  const data = requireRecordField(envelope, "data", "response");
  const transferCode = requireStringField(data, "transfer_code", "response.data");
  const returnedReference = optionalStringField(data, "reference", "response.data") ?? reference;
  const status =
    typeof data.status === "string" && data.status.length > 0 ? data.status : "pending";
  const providerReference =
    typeof data.id === "string" || typeof data.id === "number" ? String(data.id) : null;
  const result: PaymentTransferResult = {
    provider: PAYSTACK_PROVIDER_ID,
    transferCode,
    reference: returnedReference,
    status,
    providerReference,
  };
  return successResponse(PAYSTACK_PROVIDER_ID, operation, result);
}

function readSignatureInput(payload: unknown): { rawBody: string; signature: string } {
  const input = requireRecord(payload, "payload");
  const rawBody = requireStringField(input, "rawBody");
  if (typeof input.signature !== "string") {
    throw new ProviderRequestError("invalid_request", "payload.signature must be a string");
  }
  return { rawBody, signature: input.signature };
}

function verifyWebhook(
  context: PaystackContext,
  payload: unknown,
  operation: string,
): ProviderResponse {
  const secret = requireWebhookSecret(context);
  const input = readSignatureInput(payload);
  const result: WebhookSignatureResult = {
    valid: verifyPaystackWebhookSignature(input.rawBody, input.signature, secret),
  };
  return successResponse(PAYSTACK_PROVIDER_ID, operation, result);
}

function parseWebhook(
  context: PaystackContext,
  payload: unknown,
  operation: string,
): ProviderResponse {
  const secret = requireWebhookSecret(context);
  const input = readSignatureInput(payload);
  if (!verifyPaystackWebhookSignature(input.rawBody, input.signature, secret)) {
    throw new ProviderRequestError("invalid_signature", "Paystack webhook signature is invalid");
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(input.rawBody) as unknown;
  } catch {
    throw new ProviderRequestError("invalid_request", "Webhook rawBody must be valid JSON");
  }
  let event;
  try {
    event = parsePaystackWebhook(parsed);
  } catch (error) {
    throw new ProviderRequestError("invalid_request", errorMessage(error));
  }
  const result: WebhookParseResult = { event };
  return successResponse(PAYSTACK_PROVIDER_ID, operation, result);
}

async function handleOperation(
  context: PaystackContext,
  request: ProviderRequest,
): Promise<ProviderResponse> {
  switch (request.operation) {
    case "initialize":
      return initializePayment(context, request.payload, request.operation, request.signal);
    case "verify":
      return verifyPayment(context, request.payload, request.operation, request.signal);
    case "transfer":
      return transferPayment(context, request.payload, request.operation, request.signal);
    case "verify-webhook":
      return verifyWebhook(context, request.payload, request.operation);
    case "parse-webhook":
      return parseWebhook(context, request.payload, request.operation);
    default:
      return failureResponse(
        PAYSTACK_PROVIDER_ID,
        request.operation,
        "unsupported_capability",
        `Provider paystack does not support ${request.operation}`,
        false,
      );
  }
}

export function createPaystackAdapter(
  options: PaystackAdapterOptions,
): ProviderAdapter<unknown, unknown> {
  const context = resolveContext(options);
  return defineProvider<unknown, unknown>({
    id: PAYSTACK_PROVIDER_ID,
    kind: "payment",
    capabilities: PAYSTACK_CAPABILITIES,
    isAvailable() {
      return context.apiKey !== undefined;
    },
    async execute(request) {
      if (
        !PAYSTACK_CAPABILITIES.includes(request.operation as (typeof PAYSTACK_CAPABILITIES)[number])
      ) {
        return failureResponse(
          PAYSTACK_PROVIDER_ID,
          request.operation,
          "unsupported_capability",
          `Provider paystack does not support ${request.operation}`,
          false,
        );
      }
      try {
        return await handleOperation(context, request);
      } catch (error) {
        if (error instanceof ProviderRequestError) {
          return failureResponse(
            PAYSTACK_PROVIDER_ID,
            request.operation,
            error.code,
            error.message,
            error.retryable,
          );
        }
        return failureResponse(
          PAYSTACK_PROVIDER_ID,
          request.operation,
          "provider_error",
          errorMessage(error),
          false,
        );
      }
    },
  });
}

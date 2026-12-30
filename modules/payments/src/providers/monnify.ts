import { Buffer } from "node:buffer";
import { createHmac } from "node:crypto";
import {
  defineProvider,
  getProviderConfig,
  type ProviderAdapter,
  type ProviderRequest,
  type ProviderResponse,
} from "@sd-supermodules/shared";
import { fromMinorUnits, toMinorUnits } from "../money.js";
import { parseMonnifyWebhook } from "../webhook.js";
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
  optionalStringListField,
  ProviderRequestError,
  requirePositiveMinorAmount,
  requireRecord,
  requireRecordField,
  requireStringField,
  resolveCurrency,
  successResponse,
  type PaymentInitializationResult,
  type PaymentProviderStatus,
  type PaymentVerificationResult,
  type WebhookParseResult,
  type WebhookSignatureResult,
} from "./types.js";

export const MONNIFY_PROVIDER_ID = "monnify" as const;
export const MONNIFY_PROVIDER_LABEL = "Moniepoint (Monnify)";
export const MONNIFY_SANDBOX_BASE_URL = "https://sandbox.monnify.com";
export const MONNIFY_CAPABILITIES = Object.freeze([
  "initialize",
  "verify",
  "verify-webhook",
  "parse-webhook",
] as const);

export interface MonnifyAdapterOptions {
  readonly config: unknown;
  readonly fetch?: ProviderFetch;
  readonly timeoutMs?: number;
  readonly now?: () => number;
}

interface MonnifyToken {
  readonly token: string;
  readonly expiresAt: number;
}

interface MonnifyContext {
  readonly baseUrl: string;
  readonly apiKey: string | undefined;
  readonly secretKey: string | undefined;
  readonly contractCode: string | undefined;
  readonly testMode: boolean;
  readonly fetchImpl: ProviderFetch | undefined;
  readonly timeoutMs: number;
  readonly now: () => number;
  token: MonnifyToken | undefined;
}

function nonEmpty(value: unknown): string | undefined {
  return typeof value === "string" && value.length > 0 ? value : undefined;
}

function resolveContext(options: MonnifyAdapterOptions): MonnifyContext {
  const provider = getProviderConfig(options.config, MONNIFY_PROVIDER_ID);
  const metadata = isRecord(provider.metadata) ? provider.metadata : {};
  const testMode = provider.testMode === true;
  const baseUrl = normalizeBaseUrl(
    testMode ? (nonEmpty(provider.baseUrl) ?? MONNIFY_SANDBOX_BASE_URL) : MONNIFY_SANDBOX_BASE_URL,
  );
  return {
    baseUrl,
    apiKey: nonEmpty(provider.apiKey),
    // Monnify uses the client secret key for both Basic auth and webhook
    // signatures. metadata.secretKey is the explicit field; webhookSecret is
    // accepted as the existing shared provider field.
    secretKey: nonEmpty(metadata.secretKey) ?? nonEmpty(provider.webhookSecret),
    contractCode: nonEmpty(metadata.contractCode),
    testMode,
    fetchImpl: options.fetch,
    timeoutMs: options.timeoutMs ?? 15_000,
    now: options.now ?? Date.now,
    token: undefined,
  };
}

function ensureTestMode(context: MonnifyContext): void {
  if (!context.testMode) {
    throw new ProviderRequestError(
      "test_mode_required",
      "Monnify adapter is test mode only until the owner confirms a live transaction",
    );
  }
}

function requireApiKey(context: MonnifyContext): string {
  if (!context.apiKey) {
    throw new ProviderRequestError("provider_unavailable", "Monnify API key is not configured");
  }
  return context.apiKey;
}

function requireSecretKey(context: MonnifyContext): string {
  if (!context.secretKey) {
    throw new ProviderRequestError("provider_unavailable", "Monnify secret key is not configured");
  }
  return context.secretKey;
}

function requireContractCode(context: MonnifyContext): string {
  if (!context.contractCode) {
    throw new ProviderRequestError(
      "provider_unavailable",
      "Monnify contract code is not configured",
    );
  }
  return context.contractCode;
}

/**
 * Monnify signs webhooks with HMAC-SHA512 over the raw body using the client
 * secret key in the monnify-signature header.
 */
export function verifyMonnifyWebhookSignature(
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

function mapMonnifyStatus(status: string): PaymentProviderStatus {
  switch (status.trim().toUpperCase()) {
    case "PAID":
    case "OVERPAID":
      return "success";
    case "FAILED":
    case "REVERSED":
    case "EXPIRED":
    case "CANCELLED":
    case "ABANDONED":
      return "failed";
    default:
      return "pending";
  }
}

function envelopeRecord(
  data: unknown,
  status: number,
  ok: boolean,
  text: string,
): Record<string, unknown> {
  if (!ok) {
    throw mapHttpStatusError("Monnify", status, text);
  }
  if (!isRecord(data)) {
    throw new ProviderRequestError("invalid_response", "Monnify response must be an object");
  }
  if (data.requestSuccessful !== true) {
    const message =
      typeof data.responseMessage === "string" && data.responseMessage.length > 0
        ? data.responseMessage
        : "Monnify rejected the request";
    throw new ProviderRequestError("provider_rejected", message);
  }
  return data;
}

function responseCurrency(value: unknown): string {
  return typeof value === "string" && /^[A-Z]{3}$/.test(value) ? value : "NGN";
}

function responseMajorToMinor(value: unknown, currency: string, field: string): number {
  const numeric =
    typeof value === "number"
      ? value
      : typeof value === "string" && value.trim().length > 0
        ? Number(value)
        : Number.NaN;
  if (!Number.isFinite(numeric) || numeric < 0) {
    throw new ProviderRequestError("invalid_response", `${field} must be a non-negative number`);
  }
  try {
    return toMinorUnits(numeric, currency);
  } catch (error) {
    throw new ProviderRequestError(
      "invalid_response",
      error instanceof Error ? error.message : `${field} is not a valid amount`,
    );
  }
}

async function getAccessToken(context: MonnifyContext, signal?: AbortSignal): Promise<string> {
  ensureTestMode(context);
  const apiKey = requireApiKey(context);
  const secretKey = requireSecretKey(context);
  const now = context.now();
  if (context.token && context.token.expiresAt > now + 30_000) {
    return context.token.token;
  }
  const basic = Buffer.from(`${apiKey}:${secretKey}`, "utf8").toString("base64");
  const response = await requestProviderJson(
    context.fetchImpl,
    `${context.baseUrl}/api/v1/auth/login`,
    {
      method: "POST",
      headers: { Accept: "application/json", Authorization: `Basic ${basic}` },
      ...(signal === undefined ? {} : { signal }),
    },
    context.timeoutMs,
  );
  if (!response.ok) {
    throw mapHttpStatusError("Monnify", response.status, response.text);
  }
  if (!isRecord(response.data)) {
    throw new ProviderRequestError(
      "invalid_response",
      "Monnify authentication response must be an object",
    );
  }
  if (response.data.requestSuccessful !== true) {
    const message =
      typeof response.data.responseMessage === "string" && response.data.responseMessage.length > 0
        ? response.data.responseMessage
        : "Monnify authentication failed";
    throw new ProviderRequestError("authentication_failed", message);
  }
  const body = requireRecordField(
    response.data,
    "responseBody",
    "authentication response",
    "invalid_response",
  );
  const token = requireStringField(
    body,
    "accessToken",
    "authentication response.responseBody",
    "invalid_response",
  );
  const expiresIn =
    typeof body.expiresIn === "number" && Number.isFinite(body.expiresIn) ? body.expiresIn : 3300;
  const ttlSeconds = Math.max(60, expiresIn);
  context.token = { token, expiresAt: now + ttlSeconds * 1000 };
  return token;
}

async function monnifyRequest(
  context: MonnifyContext,
  path: string,
  init: { readonly method?: string; readonly body?: unknown; readonly signal?: AbortSignal } = {},
): Promise<Record<string, unknown>> {
  const token = await getAccessToken(context, init.signal);
  const body = init.body === undefined ? undefined : JSON.stringify(init.body);
  const response = await requestProviderJson(
    context.fetchImpl,
    `${context.baseUrl}${path}`,
    {
      method: init.method ?? "GET",
      headers: { ...JSON_HEADERS, Authorization: `Bearer ${token}` },
      ...(body === undefined ? {} : { body }),
      ...(init.signal === undefined ? {} : { signal: init.signal }),
    },
    context.timeoutMs,
  );
  const envelope = envelopeRecord(response.data, response.status, response.ok, response.text);
  return isRecord(envelope.responseBody) ? envelope.responseBody : {};
}

async function initializePayment(
  context: MonnifyContext,
  payload: unknown,
  operation: string,
  signal?: AbortSignal,
): Promise<ProviderResponse> {
  const contractCode = requireContractCode(context);
  const input = requireRecord(payload, "payload");
  const amountMinor = requirePositiveMinorAmount(input.amountMinor);
  const currency = resolveCurrency(input.currency);
  const email = requireStringField(input, "email");
  const reference = requireStringField(input, "reference");
  const customerName = optionalStringField(input, "customerName") ?? email;
  const description = optionalStringField(input, "description") ?? "Payment";
  const callbackUrl = optionalStringField(input, "callbackUrl");
  const paymentMethods = optionalStringListField(input, "paymentMethods");
  const metadata = input.metadata;
  if (metadata !== undefined && !isRecord(metadata)) {
    throw new ProviderRequestError("invalid_request", "payload.metadata must be an object");
  }
  const metaData: Record<string, string> = {};
  for (const [key, value] of Object.entries(isRecord(metadata) ? metadata : {})) {
    metaData[key] = String(value);
  }
  const body: Record<string, unknown> = {
    amount: fromMinorUnits(amountMinor, currency),
    customerName,
    customerEmail: email,
    paymentReference: reference,
    paymentDescription: description,
    currencyCode: currency,
    contractCode,
    metaData,
  };
  if (callbackUrl !== undefined) {
    body.redirectUrl = callbackUrl;
  }
  if (paymentMethods !== undefined) {
    body.paymentMethods = paymentMethods;
  }
  const data = await monnifyRequest(context, "/api/v1/merchant/transactions/init-transaction", {
    method: "POST",
    body,
    ...(signal === undefined ? {} : { signal }),
  });
  const checkoutUrl = requireStringField(
    data,
    "checkoutUrl",
    "response.responseBody",
    "invalid_response",
  );
  const transactionReference = requireStringField(
    data,
    "transactionReference",
    "response.responseBody",
    "invalid_response",
  );
  const returnedReference =
    optionalStringField(data, "paymentReference", "response.responseBody", "invalid_response") ??
    reference;
  const result: PaymentInitializationResult = {
    provider: MONNIFY_PROVIDER_ID,
    authorizationUrl: checkoutUrl,
    accessCode: null,
    reference: returnedReference,
    providerReference: transactionReference,
  };
  return successResponse(MONNIFY_PROVIDER_ID, operation, result);
}

async function verifyPayment(
  context: MonnifyContext,
  payload: unknown,
  operation: string,
  signal?: AbortSignal,
): Promise<ProviderResponse> {
  const input = requireRecord(payload, "payload");
  const reference = requireStringField(input, "reference");
  const data = await monnifyRequest(
    context,
    `/api/v2/transactions/${encodeURIComponent(reference)}`,
    signal === undefined ? {} : { signal },
  );
  const providerStatus =
    typeof data.paymentStatus === "string" && data.paymentStatus.length > 0
      ? data.paymentStatus
      : "unknown";
  const returnedReference =
    optionalStringField(data, "paymentReference", "response.responseBody", "invalid_response") ??
    reference;
  const currency = responseCurrency(data.currency);
  const amountMinor = responseMajorToMinor(
    data.amountPaid,
    currency,
    "response.responseBody.amountPaid",
  );
  const customer = isRecord(data.customer) ? data.customer : undefined;
  const customerEmail =
    customer && typeof customer.email === "string" && customer.email.length > 0
      ? customer.email
      : null;
  const providerReference =
    typeof data.transactionReference === "string" && data.transactionReference.length > 0
      ? data.transactionReference
      : null;
  const result: PaymentVerificationResult = {
    provider: MONNIFY_PROVIDER_ID,
    status: mapMonnifyStatus(providerStatus),
    reference: returnedReference,
    amountMinor,
    currency,
    customerEmail,
    metadata: isRecord(data.metaData) ? data.metaData : {},
    providerReference,
    providerStatus,
  };
  return successResponse(MONNIFY_PROVIDER_ID, operation, result);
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
  context: MonnifyContext,
  payload: unknown,
  operation: string,
): ProviderResponse {
  ensureTestMode(context);
  const secret = requireSecretKey(context);
  const input = readSignatureInput(payload);
  const result: WebhookSignatureResult = {
    valid: verifyMonnifyWebhookSignature(input.rawBody, input.signature, secret),
  };
  return successResponse(MONNIFY_PROVIDER_ID, operation, result);
}

function parseWebhook(
  context: MonnifyContext,
  payload: unknown,
  operation: string,
): ProviderResponse {
  ensureTestMode(context);
  const secret = requireSecretKey(context);
  const input = readSignatureInput(payload);
  if (!verifyMonnifyWebhookSignature(input.rawBody, input.signature, secret)) {
    throw new ProviderRequestError("invalid_signature", "Monnify webhook signature is invalid");
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(input.rawBody) as unknown;
  } catch {
    throw new ProviderRequestError("invalid_request", "Webhook rawBody must be valid JSON");
  }
  let event;
  try {
    event = parseMonnifyWebhook(parsed);
  } catch (error) {
    throw new ProviderRequestError("invalid_request", errorMessage(error));
  }
  const result: WebhookParseResult = { event };
  return successResponse(MONNIFY_PROVIDER_ID, operation, result);
}

async function handleOperation(
  context: MonnifyContext,
  request: ProviderRequest,
): Promise<ProviderResponse> {
  ensureTestMode(context);
  switch (request.operation) {
    case "initialize":
      return initializePayment(context, request.payload, request.operation, request.signal);
    case "verify":
      return verifyPayment(context, request.payload, request.operation, request.signal);
    case "verify-webhook":
      return verifyWebhook(context, request.payload, request.operation);
    case "parse-webhook":
      return parseWebhook(context, request.payload, request.operation);
    default:
      return failureResponse(
        MONNIFY_PROVIDER_ID,
        request.operation,
        "unsupported_capability",
        `Provider monnify does not support ${request.operation}`,
        false,
      );
  }
}

export function createMonnifyAdapter(
  options: MonnifyAdapterOptions,
): ProviderAdapter<unknown, unknown> {
  const context = resolveContext(options);
  return defineProvider<unknown, unknown>({
    id: MONNIFY_PROVIDER_ID,
    kind: "payment",
    capabilities: MONNIFY_CAPABILITIES,
    isAvailable() {
      return (
        context.testMode &&
        context.apiKey !== undefined &&
        context.secretKey !== undefined &&
        context.contractCode !== undefined
      );
    },
    async execute(request) {
      if (
        !MONNIFY_CAPABILITIES.includes(request.operation as (typeof MONNIFY_CAPABILITIES)[number])
      ) {
        return failureResponse(
          MONNIFY_PROVIDER_ID,
          request.operation,
          "unsupported_capability",
          `Provider monnify does not support ${request.operation}`,
          false,
        );
      }
      try {
        return await handleOperation(context, request);
      } catch (error) {
        if (error instanceof ProviderRequestError) {
          return failureResponse(
            MONNIFY_PROVIDER_ID,
            request.operation,
            error.code,
            error.message,
            error.retryable,
          );
        }
        return failureResponse(
          MONNIFY_PROVIDER_ID,
          request.operation,
          "provider_error",
          errorMessage(error),
          false,
        );
      }
    },
  });
}

/**
 * Framework-neutral HTTP handlers for checkout, verification, and webhooks.
 * Hosts mount these handlers behind their own server and auth middleware.
 */

import type { PaymentProviderId } from "./domain.js";
import { CheckoutError } from "./checkout.js";
import type { CheckoutService } from "./checkout.js";
import type { LedgerService } from "./ledger-service.js";
import type { PaymentsStorageAdapter } from "./repositories.js";
import { readRawWebhookBody, type WebhookBodySource } from "./webhook-pipeline.js";
import type { WebhookPipeline } from "./webhook-pipeline.js";

export interface PaymentsHttpRequest {
  readonly method: string;
  readonly path: string;
  readonly headers?: Readonly<Record<string, string | undefined>>;
  readonly body?: WebhookBodySource;
  readonly query?: Readonly<Record<string, string | undefined>>;
}

export interface PaymentsHttpResponse {
  readonly statusCode: number;
  readonly headers: Readonly<Record<string, string>>;
  readonly body: string;
}

export interface PaymentsHttpHandlersOptions {
  readonly checkout: CheckoutService;
  readonly webhooks?: Partial<Record<PaymentProviderId, WebhookPipeline>>;
  readonly storage?: PaymentsStorageAdapter;
  readonly ledger?: LedgerService;
}

export interface PaymentsHttpHandlers {
  readonly handle: (request: PaymentsHttpRequest) => Promise<PaymentsHttpResponse>;
  readonly handleCheckout: (request: PaymentsHttpRequest) => Promise<PaymentsHttpResponse>;
  readonly handleGetPayment: (request: PaymentsHttpRequest) => Promise<PaymentsHttpResponse>;
  readonly handleVerifyPayment: (request: PaymentsHttpRequest) => Promise<PaymentsHttpResponse>;
  readonly handleWebhook: (
    provider: PaymentProviderId,
    request: PaymentsHttpRequest,
  ) => Promise<PaymentsHttpResponse>;
  readonly handleWalletBalance: (request: PaymentsHttpRequest) => Promise<PaymentsHttpResponse>;
}

function jsonResponse(
  statusCode: number,
  payload: unknown,
  extraHeaders: Record<string, string> = {},
): PaymentsHttpResponse {
  return {
    statusCode,
    headers: Object.freeze({ "content-type": "application/json", ...extraHeaders }),
    body: JSON.stringify(payload),
  };
}

function errorResponse(error: unknown): PaymentsHttpResponse {
  if (error instanceof CheckoutError) {
    const status =
      error.code === "payment_not_found"
        ? 404
        : error.code === "provider_unavailable"
          ? 503
          : error.code === "amount_mismatch" || error.code === "currency_mismatch"
            ? 409
            : error.code === "unsupported_verification" || error.code === "currency_not_enabled"
              ? 400
              : 400;
    return jsonResponse(status, { error: { code: error.code, message: error.message } });
  }
  return jsonResponse(500, {
    error: {
      code: "internal_error",
      message: error instanceof Error ? error.message : "Unknown error",
    },
  });
}

function headerValue(
  headers: Readonly<Record<string, string | undefined>> | undefined,
  name: string,
): string {
  if (!headers) return "";
  const target = name.toLowerCase();
  for (const [key, value] of Object.entries(headers)) {
    if (key.toLowerCase() === target && value !== undefined) {
      return value;
    }
  }
  return "";
}

function pathSegments(path: string): readonly string[] {
  const normalized = path.split("?")[0] ?? path;
  return normalized.split("/").filter((segment) => segment.length > 0);
}

async function readJsonBody(body: WebhookBodySource | undefined): Promise<unknown> {
  if (body === undefined) {
    return {};
  }
  const text = await readRawWebhookBody(body);
  if (text.trim().length === 0) {
    return {};
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    throw new CheckoutError("invalid_json", "Request body must be valid JSON");
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parseCheckoutBody(value: unknown): Parameters<CheckoutService["createCheckout"]>[0] {
  if (!isRecord(value)) {
    throw new CheckoutError("invalid_input", "Checkout body must be a JSON object");
  }
  const destination = value.destination;
  if (!isRecord(destination) || typeof destination.kind !== "string") {
    throw new CheckoutError("invalid_destination", "destination is required");
  }
  if (typeof value.amountMinor !== "number") {
    throw new CheckoutError("invalid_amount", "amountMinor is required");
  }
  if (typeof value.email !== "string") {
    throw new CheckoutError("invalid_input", "email is required");
  }
  if (value.currency !== undefined && typeof value.currency !== "string") {
    throw new CheckoutError("invalid_currency", "currency must be a string");
  }
  let parsedDestination:
    | { readonly kind: "user_wallet"; readonly userId: string }
    | { readonly kind: "merchant_wallet"; readonly merchantId: string }
    | { readonly kind: "escrow_holding"; readonly escrowId: string };
  if (destination.kind === "user_wallet") {
    parsedDestination = { kind: "user_wallet", userId: String(destination.userId ?? "") };
  } else if (destination.kind === "merchant_wallet") {
    parsedDestination = {
      kind: "merchant_wallet",
      merchantId: String(destination.merchantId ?? ""),
    };
  } else if (destination.kind === "escrow_holding") {
    parsedDestination = {
      kind: "escrow_holding",
      escrowId: String(destination.escrowId ?? ""),
    };
  } else {
    throw new CheckoutError("invalid_destination", "destination kind is not supported");
  }
  const input: Record<string, unknown> = {
    amountMinor: value.amountMinor,
    email: value.email,
    destination: parsedDestination,
  };
  if (typeof value.currency === "string") input.currency = value.currency;
  if (typeof value.reference === "string") input.reference = value.reference;
  if (typeof value.callbackUrl === "string") input.callbackUrl = value.callbackUrl;
  if (typeof value.customerId === "string") input.customerId = value.customerId;
  if (value.provider === "paystack" || value.provider === "monnify") {
    input.provider = value.provider;
  }
  if (isRecord(value.metadata)) input.metadata = value.metadata;
  return input as unknown as Parameters<CheckoutService["createCheckout"]>[0];
}

export function createPaymentsHttpHandlers(
  options: PaymentsHttpHandlersOptions,
): PaymentsHttpHandlers {
  const storage = options.storage ?? options.checkout.storage;
  const ledger = options.ledger;

  async function handleCheckout(request: PaymentsHttpRequest): Promise<PaymentsHttpResponse> {
    if (request.method.toUpperCase() !== "POST") {
      return jsonResponse(
        405,
        { error: { code: "method_not_allowed", message: "Use POST" } },
        {
          allow: "POST",
        },
      );
    }
    try {
      const body = parseCheckoutBody(await readJsonBody(request.body));
      const result = await options.checkout.createCheckout(body);
      return jsonResponse(201, result);
    } catch (error) {
      return errorResponse(error);
    }
  }

  async function handleGetPayment(request: PaymentsHttpRequest): Promise<PaymentsHttpResponse> {
    if (request.method.toUpperCase() !== "GET") {
      return jsonResponse(
        405,
        { error: { code: "method_not_allowed", message: "Use GET" } },
        {
          allow: "GET",
        },
      );
    }
    const segments = pathSegments(request.path);
    const id = segments.at(-1);
    if (!id) {
      return jsonResponse(400, {
        error: { code: "missing_id", message: "Payment id is required" },
      });
    }
    if (!storage) {
      return jsonResponse(501, {
        error: { code: "storage_unavailable", message: "Payment storage is not configured" },
      });
    }
    const payment = await storage.payments.getPayment(id);
    if (!payment) {
      return jsonResponse(404, {
        error: { code: "payment_not_found", message: `Payment ${id} was not found` },
      });
    }
    return jsonResponse(200, { payment });
  }

  async function handleVerifyPayment(request: PaymentsHttpRequest): Promise<PaymentsHttpResponse> {
    if (request.method.toUpperCase() !== "POST") {
      return jsonResponse(
        405,
        { error: { code: "method_not_allowed", message: "Use POST" } },
        {
          allow: "POST",
        },
      );
    }
    const segments = pathSegments(request.path);
    const id = segments.at(-2);
    if (!id) {
      return jsonResponse(400, {
        error: { code: "missing_id", message: "Payment id is required" },
      });
    }
    try {
      const result = await options.checkout.verifyPayment(id);
      return jsonResponse(200, result);
    } catch (error) {
      return errorResponse(error);
    }
  }

  async function handleWebhook(
    provider: PaymentProviderId,
    request: PaymentsHttpRequest,
  ): Promise<PaymentsHttpResponse> {
    if (request.method.toUpperCase() !== "POST") {
      return jsonResponse(
        405,
        { error: { code: "method_not_allowed", message: "Use POST" } },
        {
          allow: "POST",
        },
      );
    }
    const pipeline = options.webhooks?.[provider];
    if (!pipeline) {
      return jsonResponse(404, {
        error: { code: "webhook_not_configured", message: `No webhook pipeline for ${provider}` },
      });
    }
    const signature = headerValue(
      request.headers,
      provider === "paystack" ? "x-paystack-signature" : "monnify-signature",
    );
    const result = await pipeline.handle({
      rawBody: request.body ?? "",
      signature,
    });
    const extraHeaders: Record<string, string> = {};
    const retryAfter = result.headers["retry-after"];
    if (retryAfter !== undefined) {
      extraHeaders["retry-after"] = retryAfter;
    }
    return jsonResponse(result.statusCode, result.body, extraHeaders);
  }

  async function handleWalletBalance(request: PaymentsHttpRequest): Promise<PaymentsHttpResponse> {
    if (request.method.toUpperCase() !== "GET") {
      return jsonResponse(
        405,
        { error: { code: "method_not_allowed", message: "Use GET" } },
        {
          allow: "GET",
        },
      );
    }
    if (!ledger) {
      return jsonResponse(501, {
        error: { code: "ledger_unavailable", message: "Ledger service is not configured" },
      });
    }
    const segments = pathSegments(request.path);
    const userId = segments.at(-2);
    if (!userId) {
      return jsonResponse(400, { error: { code: "missing_user", message: "User id is required" } });
    }
    const currency = request.query?.currency ?? "NGN";
    try {
      const balanceMinor = ledger.walletBalance(userId, currency);
      return jsonResponse(200, { userId, currency, balanceMinor });
    } catch (error) {
      return errorResponse(error);
    }
  }

  async function handle(request: PaymentsHttpRequest): Promise<PaymentsHttpResponse> {
    const segments = pathSegments(request.path);
    if (segments[0] === "api" && segments[1] === "payments") {
      if (segments[2] === "checkout" && segments.length === 3) {
        return handleCheckout(request);
      }
      if (segments[2] !== undefined && segments.length === 3) {
        return handleGetPayment(request);
      }
      if (segments[2] !== undefined && segments[3] === "verify" && segments.length === 4) {
        return handleVerifyPayment(request);
      }
    }
    if (segments[0] === "api" && segments[1] === "webhooks" && segments[2] !== undefined) {
      const provider = segments[2] === "monnify" ? "monnify" : "paystack";
      return handleWebhook(provider, request);
    }
    if (segments[0] === "api" && segments[1] === "wallets" && segments[3] === "balance") {
      return handleWalletBalance(request);
    }
    return jsonResponse(404, { error: { code: "not_found", message: "Route not found" } });
  }

  return {
    handle,
    handleCheckout,
    handleGetPayment,
    handleVerifyPayment,
    handleWebhook,
    handleWalletBalance,
  };
}

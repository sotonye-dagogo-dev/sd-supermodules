import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { createServerConfig } from "@sd-supermodules/shared";
import { runProviderContract } from "@sd-supermodules/shared/contracts";
import {
  createPaystackAdapter,
  PAYSTACK_PROVIDER_ID,
  verifyPaystackWebhookSignature,
} from "../../src/providers/paystack.js";
import { createFakeFetch, parseRequestBody, type RecordedCall } from "./helpers.js";

const config = createServerConfig({
  providers: {
    paystack: {
      apiKey: "paystack-test-key",
      webhookSecret: "paystack-hook-key",
      testMode: true,
    },
  },
});

const initResponse = {
  status: true,
  message: "Authorization URL created",
  data: {
    authorization_url: "https://checkout.paystack.com/sample",
    access_code: "access-sample",
    reference: "PAY-001",
  },
};

const verifyResponse = {
  status: true,
  message: "Verification successful",
  data: {
    status: "success",
    reference: "PAY-001",
    amount: 500000,
    currency: "NGN",
    customer: { email: "buyer@example.com" },
    metadata: { purpose: "WALLET_TOPUP", userId: "user-1" },
  },
};

const transferResponse = {
  status: true,
  message: "Transfer queued",
  data: {
    id: 9001,
    transfer_code: "TRF-sample",
    reference: "PAYOUT-001",
    status: "pending",
  },
};

function fixture(name: string): string {
  const path = join(import.meta.dirname, "..", "fixtures", name);
  return readFileSync(path, "utf8");
}

// Expected signatures were computed once with openssl:
// openssl dgst -sha512 -hmac <secret> <fixture file>
const PAYSTACK_CHARGE_SUCCESS_SIGNATURE =
  "e5cd808752822ecd15e225550a8ce496c32a75748f1d73476c0714246620859d31b28dddd696abeb494fd430fbfdf559dc13e5666a8c8dc7f10d90e1a7f8e053";
const PAYSTACK_TRANSFER_SUCCESS_SIGNATURE =
  "a20a73c248c4256b6eb1553c09bd6880761177853ecaf6e4cd6b48b7bb2e5c0f8062703cb5a3e7cc625a2078eb756720622150914087bd463e4974e479cbe9a6";
const PAYSTACK_DEDICATED_ACCOUNT_SIGNATURE =
  "6d273f42c4010bfb36762ec375bfad95ada7b858bef35cbed77b8aeae36774bc94b0c56ea6b4d31ea5d3dc90e9dbb9a3787aa0a8a748396dbab8f6d796d3cf10";

function firstCall(calls: readonly RecordedCall[]): RecordedCall {
  const call = calls[0];
  if (!call) {
    throw new Error("Expected at least one HTTP call");
  }
  return call;
}

describe("Paystack provider adapter", () => {
  it("initializes a payment with minor units and a bearer key", async () => {
    const { fetch, calls } = createFakeFetch(() => ({ body: initResponse }));
    const adapter = createPaystackAdapter({ config, fetch });
    const response = await adapter.execute({
      operation: "initialize",
      payload: {
        amountMinor: 500000,
        currency: "NGN",
        email: "buyer@example.com",
        reference: "PAY-001",
        callbackUrl: "https://example.com/callback",
        metadata: { purpose: "WALLET_TOPUP", userId: "user-1" },
      },
    });

    expect(response.ok).toBe(true);
    expect(response.result).toEqual({
      provider: "paystack",
      authorizationUrl: "https://checkout.paystack.com/sample",
      accessCode: "access-sample",
      reference: "PAY-001",
      providerReference: null,
    });
    expect(calls).toHaveLength(1);
    const call = firstCall(calls);
    expect(call.url).toBe("https://api.paystack.co/transaction/initialize");
    expect(call.init.method).toBe("POST");
    expect(call.init.headers.Authorization).toBe("Bearer paystack-test-key");
    expect(parseRequestBody(call.init)).toEqual({
      email: "buyer@example.com",
      amount: 500000,
      currency: "NGN",
      reference: "PAY-001",
      callback_url: "https://example.com/callback",
      metadata: { purpose: "WALLET_TOPUP", userId: "user-1" },
    });
  });

  it("verifies a payment and maps the provider status", async () => {
    const { fetch, calls } = createFakeFetch(() => ({ body: verifyResponse }));
    const adapter = createPaystackAdapter({ config, fetch });
    const response = await adapter.execute({
      operation: "verify",
      payload: { reference: "PAY/001" },
    });

    expect(response.ok).toBe(true);
    expect(response.result).toEqual({
      provider: "paystack",
      status: "success",
      reference: "PAY-001",
      amountMinor: 500000,
      currency: "NGN",
      customerEmail: "buyer@example.com",
      metadata: { purpose: "WALLET_TOPUP", userId: "user-1" },
      providerReference: null,
      providerStatus: "success",
    });
    expect(firstCall(calls).url).toBe("https://api.paystack.co/transaction/verify/PAY%2F001");
    expect(firstCall(calls).init.method).toBe("GET");
  });

  it("initiates a transfer with minor units", async () => {
    const { fetch, calls } = createFakeFetch(() => ({ body: transferResponse }));
    const adapter = createPaystackAdapter({ config, fetch });
    const response = await adapter.execute({
      operation: "transfer",
      payload: {
        amountMinor: 250000,
        recipient: "RCP_sample",
        reference: "PAYOUT-001",
        reason: "Order settlement",
      },
    });

    expect(response.ok).toBe(true);
    expect(response.result).toEqual({
      provider: "paystack",
      transferCode: "TRF-sample",
      reference: "PAYOUT-001",
      status: "pending",
      providerReference: "9001",
    });
    const call = firstCall(calls);
    expect(call.url).toBe("https://api.paystack.co/transfer");
    expect(parseRequestBody(call.init)).toEqual({
      source: "balance",
      amount: 250000,
      recipient: "RCP_sample",
      reference: "PAYOUT-001",
      reason: "Order settlement",
    });
  });

  it("passes Paystack known-answer signature checks from openssl values", () => {
    const rawBody = fixture("paystack-charge-success.json");
    const secret = "paystack-hook-key";
    const expected = PAYSTACK_CHARGE_SUCCESS_SIGNATURE;

    expect(verifyPaystackWebhookSignature(rawBody, expected, secret)).toBe(true);
    expect(verifyPaystackWebhookSignature(rawBody, expected.toUpperCase(), secret)).toBe(true);
    expect(verifyPaystackWebhookSignature(rawBody, expected, "wrong-key")).toBe(false);
    expect(
      verifyPaystackWebhookSignature(
        rawBody.replace("SAMPLE_REF_001", "ALTERED_REF"),
        expected,
        secret,
      ),
    ).toBe(false);
    expect(verifyPaystackWebhookSignature(`${rawBody} `, expected, secret)).toBe(false);
    expect(verifyPaystackWebhookSignature(` ${rawBody}`, expected, secret)).toBe(false);
    expect(verifyPaystackWebhookSignature(rawBody, "", secret)).toBe(false);
    expect(verifyPaystackWebhookSignature(rawBody, expected.slice(0, -2), secret)).toBe(false);
    expect(verifyPaystackWebhookSignature(rawBody, `${expected}00`, secret)).toBe(false);
    expect(verifyPaystackWebhookSignature(rawBody, expected, "")).toBe(false);
  });

  it("checks webhook signatures and parses charge, transfer, and dedicated account events", async () => {
    const { fetch } = createFakeFetch(() => ({ body: {} }));
    const adapter = createPaystackAdapter({ config, fetch });
    const rawBody = fixture("paystack-charge-success.json");
    const signature = PAYSTACK_CHARGE_SUCCESS_SIGNATURE;

    const checked = await adapter.execute({
      operation: "verify-webhook",
      payload: { rawBody, signature },
    });
    expect(checked.ok).toBe(true);
    expect(checked.result).toEqual({ valid: true });

    const parsed = await adapter.execute({
      operation: "parse-webhook",
      payload: { rawBody, signature },
    });
    expect(parsed.ok).toBe(true);
    expect(parsed.result).toEqual({
      event: {
        provider: "paystack",
        eventId: "100001",
        eventType: "charge.success",
        reference: "SAMPLE_REF_001",
        amount: 500000,
        currency: "NGN",
        status: "success",
      },
    });

    const transferBody = fixture("paystack-transfer-success.json");
    const transferParsed = await adapter.execute({
      operation: "parse-webhook",
      payload: {
        rawBody: transferBody,
        signature: PAYSTACK_TRANSFER_SUCCESS_SIGNATURE,
      },
    });
    expect(transferParsed.ok).toBe(true);
    expect(transferParsed.result).toMatchObject({
      event: { eventType: "transfer.success", amount: 250000 },
    });

    const accountBody = fixture("paystack-dedicated-account-assign.json");
    const accountParsed = await adapter.execute({
      operation: "parse-webhook",
      payload: {
        rawBody: accountBody,
        signature: PAYSTACK_DEDICATED_ACCOUNT_SIGNATURE,
      },
    });
    expect(accountParsed.ok).toBe(true);
    expect(accountParsed.result).toMatchObject({
      event: {
        eventType: "dedicatedaccount.assign.success",
        reference: "SAMPLE_ACCOUNT_REF_001",
      },
    });
  });

  it("rejects a bad signature before parsing the payload", async () => {
    const { fetch } = createFakeFetch(() => ({ body: {} }));
    const adapter = createPaystackAdapter({ config, fetch });
    const response = await adapter.execute({
      operation: "parse-webhook",
      payload: { rawBody: "{not json", signature: "bad-signature" },
    });
    expect(response.ok).toBe(false);
    expect(response.error?.code).toBe("invalid_signature");
  });

  it("passes the shared provider contract for all operations with fake HTTP", async () => {
    const { fetch } = createFakeFetch((url) => {
      if (url.endsWith("/transaction/initialize")) return { body: initResponse };
      if (url.endsWith("/transfer")) return { body: transferResponse };
      return { body: verifyResponse };
    });
    const adapter = createPaystackAdapter({ config, fetch });
    const rawBody = fixture("paystack-charge-success.json");
    const signature = PAYSTACK_CHARGE_SUCCESS_SIGNATURE;
    const cases = [
      {
        operation: "initialize",
        payload: {
          amountMinor: 500000,
          email: "buyer@example.com",
          reference: "PAY-001",
        },
      },
      { operation: "verify", payload: { reference: "PAY-001" } },
      {
        operation: "transfer",
        payload: {
          amountMinor: 250000,
          recipient: "RCP_sample",
          reference: "PAYOUT-001",
        },
      },
      { operation: "verify-webhook", payload: { rawBody, signature } },
      { operation: "parse-webhook", payload: { rawBody, signature } },
    ];

    for (const supported of cases) {
      await runProviderContract({ adapter, supported });
    }
    expect(adapter.id).toBe(PAYSTACK_PROVIDER_ID);
    expect(adapter.kind).toBe("payment");
  });

  it("rejects invalid input and maps HTTP, network, and response errors", async () => {
    const zero = createPaystackAdapter({
      config,
      fetch: createFakeFetch(() => ({ body: initResponse })).fetch,
    });
    const zeroResponse = await zero.execute({
      operation: "initialize",
      payload: { amountMinor: 0, email: "buyer@example.com", reference: "PAY-001" },
    });
    expect(zeroResponse.ok).toBe(false);
    expect(zeroResponse.error?.code).toBe("invalid_request");

    const float = createPaystackAdapter({
      config,
      fetch: createFakeFetch(() => ({ body: initResponse })).fetch,
    });
    const floatResponse = await float.execute({
      operation: "initialize",
      payload: { amountMinor: 10.5, email: "buyer@example.com", reference: "PAY-001" },
    });
    expect(floatResponse.ok).toBe(false);
    expect(floatResponse.error?.code).toBe("invalid_request");

    const unauthorized = createPaystackAdapter({
      config,
      fetch: createFakeFetch(() => ({ status: 401, body: { status: false } })).fetch,
    });
    const unauthorizedResponse = await unauthorized.execute({
      operation: "verify",
      payload: { reference: "PAY-001" },
    });
    expect(unauthorizedResponse.error?.code).toBe("authentication_failed");
    expect(unauthorizedResponse.error?.retryable).toBe(false);

    const unavailable = createPaystackAdapter({
      config,
      fetch: createFakeFetch(() => ({ status: 503, body: "down" })).fetch,
    });
    const unavailableResponse = await unavailable.execute({
      operation: "verify",
      payload: { reference: "PAY-001" },
    });
    expect(unavailableResponse.error?.code).toBe("provider_unavailable");
    expect(unavailableResponse.error?.retryable).toBe(true);

    const malformed = createPaystackAdapter({
      config,
      fetch: createFakeFetch(() => ({ body: "not json" })).fetch,
    });
    const malformedResponse = await malformed.execute({
      operation: "verify",
      payload: { reference: "PAY-001" },
    });
    expect(malformedResponse.error?.code).toBe("invalid_response");

    const network = createPaystackAdapter({
      config,
      fetch: async () => {
        throw new Error("connection refused");
      },
    });
    const networkResponse = await network.execute({
      operation: "verify",
      payload: { reference: "PAY-001" },
    });
    expect(networkResponse.error?.code).toBe("network_error");
    expect(networkResponse.error?.retryable).toBe(true);

    const timedOut = createPaystackAdapter({
      config,
      timeoutMs: 10,
      fetch: (_url, init) =>
        new Promise((_resolve, reject) => {
          init.signal?.addEventListener("abort", () => reject(new Error("aborted")), {
            once: true,
          });
        }),
    });
    const timeoutResponse = await timedOut.execute({
      operation: "verify",
      payload: { reference: "PAY-001" },
    });
    expect(timeoutResponse.error?.code).toBe("request_timeout");
    expect(timeoutResponse.error?.retryable).toBe(true);

    const controller = new AbortController();
    controller.abort();
    const cancelled = createPaystackAdapter({
      config,
      fetch: async (_url, init) => {
        if (init.signal?.aborted) {
          throw new Error("cancelled");
        }
        return { status: 200, ok: true, text: async () => JSON.stringify(verifyResponse) };
      },
    });
    const cancelledResponse = await cancelled.execute({
      operation: "verify",
      payload: { reference: "PAY-001" },
      signal: controller.signal,
    });
    expect(cancelledResponse.error?.code).toBe("request_timeout");
  });

  it("reports unavailable when the API key is missing", async () => {
    const emptyConfig = createServerConfig({ providers: { paystack: { testMode: true } } });
    const adapter = createPaystackAdapter({
      config: emptyConfig,
      fetch: createFakeFetch(() => ({ body: {} })).fetch,
    });
    expect(adapter.isAvailable()).toBe(false);
    const response = await adapter.execute({
      operation: "verify",
      payload: { reference: "PAY-001" },
    });
    expect(response.error?.code).toBe("provider_unavailable");
  });
});

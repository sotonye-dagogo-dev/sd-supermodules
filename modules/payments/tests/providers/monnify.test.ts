import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { createServerConfig } from "@sd-supermodules/shared";
import { runProviderContract } from "@sd-supermodules/shared/contracts";
import {
  createMonnifyAdapter,
  MONNIFY_PROVIDER_ID,
  MONNIFY_PROVIDER_LABEL,
  verifyMonnifyWebhookSignature,
} from "../../src/providers/monnify.js";
import { createFakeFetch, parseRequestBody, type RecordedCall } from "./helpers.js";

const libConfig = createServerConfig({
  providers: {
    monnify: {
      apiKey: "monnify-test-key",
      webhookSecret: "monnify-client-secret",
      testMode: true,
      metadata: { contractCode: "TEST_CONTRACT" },
    },
  },
});

const loginResponse = {
  requestSuccessful: true,
  responseMessage: "success",
  responseCode: "0",
  responseBody: { accessToken: "token-sample", expiresIn: 3600 },
};

const initResponse = {
  requestSuccessful: true,
  responseMessage: "success",
  responseCode: "0",
  responseBody: {
    checkoutUrl: "https://sandbox.monnify.com/checkout/sample",
    transactionReference: "MON-TX-001",
    paymentReference: "MON-001",
  },
};

const verifyResponse = {
  requestSuccessful: true,
  responseMessage: "success",
  responseCode: "0",
  responseBody: {
    paymentStatus: "PAID",
    paymentReference: "MON-001",
    transactionReference: "MON-TX-001",
    amountPaid: 5000.5,
    currency: "NGN",
    customer: { email: "buyer@example.com" },
    metaData: { purpose: "WALLET_TOPUP", testMode: "true" },
  },
};

function fixture(name: string): string {
  const path = join(import.meta.dirname, "..", "fixtures", name);
  return readFileSync(path, "utf8");
}

// Expected signatures were computed once with openssl:
// openssl dgst -sha512 -hmac <secret> <fixture file>
const MONNIFY_SUCCESS_BODY_SIGNATURE =
  "39155a7c01cd88849b48d7fdf5b4fc1a52a8c37b5020b58d24c4a1c2ae23f02a24e5707a4c82cc4e820b15149f73bfa1bd732d02140f25a27ae2caf85c0ee031";
const MONNIFY_METADATA_EXPECTED_SIGNATURE =
  "c3c69466ce4e1d99e5fc3dca2fcc1f61cb9d1d207a95b4583442b8d5c3e16b7e150eec66dcf28c8810775ae756642bfba47d19f6355f1dc7394ca3d6f01121d7";

function firstCall(calls: readonly RecordedCall[]): RecordedCall {
  const call = calls[0];
  if (!call) {
    throw new Error("Expected at least one HTTP call");
  }
  return call;
}

function createMonnifyTestFetch(): ReturnType<typeof createFakeFetch> {
  return createFakeFetch((url) => {
    if (url.endsWith("/api/v1/auth/login")) return { body: loginResponse };
    if (url.endsWith("/api/v1/merchant/transactions/init-transaction")) {
      return { body: initResponse };
    }
    if (url.includes("/api/v2/transactions/")) return { body: verifyResponse };
    throw new Error(`Unexpected Monnify URL: ${url}`);
  });
}

describe("Monnify provider adapter", () => {
  it("has the monnify adapter id and test-mode label", () => {
    const adapter = createMonnifyAdapter({
      config: libConfig,
      fetch: createMonnifyTestFetch().fetch,
    });
    expect(adapter.id).toBe(MONNIFY_PROVIDER_ID);
    expect(adapter.kind).toBe("payment");
    expect(MONNIFY_PROVIDER_LABEL).toBe("Moniepoint (Monnify)");
    expect(adapter.isAvailable()).toBe(true);
  });

  it("reads the secret key from metadata when webhookSecret is absent", async () => {
    const metadataConfig = createServerConfig({
      providers: {
        monnify: {
          apiKey: "monnify-test-key",
          testMode: true,
          metadata: { contractCode: "TEST_CONTRACT", secretKey: "metadata-secret" },
        },
      },
    });
    const adapter = createMonnifyAdapter({
      config: metadataConfig,
      fetch: createFakeFetch(() => ({ body: {} })).fetch,
    });
    const rawBody = fixture("monnify-successful-transaction.json");
    const response = await adapter.execute({
      operation: "verify-webhook",
      payload: { rawBody, signature: MONNIFY_METADATA_EXPECTED_SIGNATURE },
    });
    expect(response.ok).toBe(true);
    expect(response.result).toEqual({ valid: true });
  });

  it("logs in with basic auth and initializes a payment in major units", async () => {
    const { fetch, calls } = createMonnifyTestFetch();
    const adapter = createMonnifyAdapter({ config: libConfig, fetch });
    const response = await adapter.execute({
      operation: "initialize",
      payload: {
        amountMinor: 500050,
        currency: "NGN",
        email: "buyer@example.com",
        reference: "MON-001",
        callbackUrl: "https://example.com/callback",
        metadata: { purpose: "WALLET_TOPUP", testMode: true },
      },
    });

    expect(response.ok).toBe(true);
    expect(response.result).toEqual({
      provider: "monnify",
      authorizationUrl: "https://sandbox.monnify.com/checkout/sample",
      accessCode: null,
      reference: "MON-001",
      providerReference: "MON-TX-001",
    });
    expect(calls).toHaveLength(2);
    const login = firstCall(calls);
    expect(login.url).toBe("https://sandbox.monnify.com/api/v1/auth/login");
    expect(login.init.method).toBe("POST");
    expect(login.init.headers.Authorization).toBe(
      `Basic ${Buffer.from("monnify-test-key:monnify-client-secret").toString("base64")}`,
    );
    const initCall = calls[1];
    if (!initCall) {
      throw new Error("Expected an initialize call");
    }
    expect(initCall.url).toBe(
      "https://sandbox.monnify.com/api/v1/merchant/transactions/init-transaction",
    );
    expect(initCall.init.headers.Authorization).toBe("Bearer token-sample");
    expect(parseRequestBody(initCall.init)).toEqual({
      amount: 5000.5,
      customerName: "buyer@example.com",
      customerEmail: "buyer@example.com",
      paymentReference: "MON-001",
      paymentDescription: "Payment",
      currencyCode: "NGN",
      contractCode: "TEST_CONTRACT",
      redirectUrl: "https://example.com/callback",
      metaData: { purpose: "WALLET_TOPUP", testMode: "true" },
    });
  });

  it("verifies a payment and converts major units to minor units", async () => {
    const { fetch, calls } = createMonnifyTestFetch();
    const adapter = createMonnifyAdapter({ config: libConfig, fetch });
    const response = await adapter.execute({
      operation: "verify",
      payload: { reference: "MON-001" },
    });

    expect(response.ok).toBe(true);
    expect(response.result).toEqual({
      provider: "monnify",
      status: "success",
      reference: "MON-001",
      amountMinor: 500050,
      currency: "NGN",
      customerEmail: "buyer@example.com",
      metadata: { purpose: "WALLET_TOPUP", testMode: "true" },
      providerReference: "MON-TX-001",
      providerStatus: "PAID",
    });
    expect(calls).toHaveLength(2);
    expect(calls[1]?.url).toBe("https://sandbox.monnify.com/api/v2/transactions/MON-001");
    expect(calls[1]?.init.method).toBe("GET");
  });

  it("reuses the cached access token across requests", async () => {
    const { fetch, calls } = createMonnifyTestFetch();
    const adapter = createMonnifyAdapter({ config: libConfig, fetch });
    await adapter.execute({
      operation: "verify",
      payload: { reference: "MON-001" },
    });
    await adapter.execute({
      operation: "verify",
      payload: { reference: "MON-001" },
    });
    const loginCalls = calls.filter((call) => call.url.endsWith("/api/v1/auth/login"));
    expect(loginCalls).toHaveLength(1);
    expect(calls).toHaveLength(3);
  });

  it("passes Monnify known-answer signature checks from openssl values", () => {
    const rawBody = fixture("monnify-successful-transaction.json");
    const secret = "monnify-client-secret";
    const expected = MONNIFY_SUCCESS_BODY_SIGNATURE;

    expect(verifyMonnifyWebhookSignature(rawBody, expected, secret)).toBe(true);
    expect(verifyMonnifyWebhookSignature(rawBody, expected.toUpperCase(), secret)).toBe(true);
    expect(verifyMonnifyWebhookSignature(rawBody, expected, "wrong-secret")).toBe(false);
    expect(
      verifyMonnifyWebhookSignature(
        rawBody.replace("SAMPLE_MONNIFY_REF_001", "ALTERED_REF"),
        expected,
        secret,
      ),
    ).toBe(false);
    expect(verifyMonnifyWebhookSignature(`${rawBody} `, expected, secret)).toBe(false);
    expect(verifyMonnifyWebhookSignature(` ${rawBody}`, expected, secret)).toBe(false);
    expect(verifyMonnifyWebhookSignature(rawBody, "", secret)).toBe(false);
    expect(verifyMonnifyWebhookSignature(rawBody, expected.slice(0, -2), secret)).toBe(false);
    expect(verifyMonnifyWebhookSignature(rawBody, `${expected}00`, secret)).toBe(false);
    expect(verifyMonnifyWebhookSignature(rawBody, expected, "")).toBe(false);
  });

  it("verifies raw webhook signatures and parses SUCCESSFUL_TRANSACTION", async () => {
    const { fetch } = createFakeFetch(() => ({ body: { requestSuccessful: true } }));
    const adapter = createMonnifyAdapter({ config: libConfig, fetch });
    const rawBody = fixture("monnify-successful-transaction.json");
    const signature = MONNIFY_SUCCESS_BODY_SIGNATURE;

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
        provider: "monnify",
        eventId: "SAMPLE_MONNIFY_REF_001",
        eventType: "SUCCESSFUL_TRANSACTION",
        reference: "SAMPLE_MONNIFY_REF_001",
        amount: 500050,
        currency: "NGN",
        status: "PAID",
      },
    });
  });

  it("rejects a bad signature before parsing the payload", async () => {
    const { fetch } = createFakeFetch(() => ({ body: {} }));
    const adapter = createMonnifyAdapter({ config: libConfig, fetch });
    const response = await adapter.execute({
      operation: "parse-webhook",
      payload: { rawBody: "{not json", signature: "bad-signature" },
    });
    expect(response.ok).toBe(false);
    expect(response.error?.code).toBe("invalid_signature");
  });

  it("passes the shared provider contract for all operations with fake HTTP", async () => {
    const { fetch } = createMonnifyTestFetch();
    const adapter = createMonnifyAdapter({ config: libConfig, fetch });
    const rawBody = fixture("monnify-successful-transaction.json");
    const signature = MONNIFY_SUCCESS_BODY_SIGNATURE;
    const cases = [
      {
        operation: "initialize",
        payload: {
          amountMinor: 500050,
          email: "buyer@example.com",
          reference: "MON-001",
        },
      },
      { operation: "verify", payload: { reference: "MON-001" } },
      { operation: "verify-webhook", payload: { rawBody, signature } },
      { operation: "parse-webhook", payload: { rawBody, signature } },
    ];

    for (const supported of cases) {
      await runProviderContract({ adapter, supported });
    }
    expect(adapter.id).toBe(MONNIFY_PROVIDER_ID);
    expect(adapter.kind).toBe("payment");
  });

  it("blocks live mode and reports test_mode_required", async () => {
    const liveConfig = createServerConfig({
      providers: {
        monnify: {
          apiKey: "monnify-test-key",
          webhookSecret: "monnify-client-secret",
          testMode: false,
          metadata: { contractCode: "TEST_CONTRACT" },
        },
      },
    });
    const adapter = createMonnifyAdapter({
      config: liveConfig,
      fetch: createFakeFetch(() => ({ body: loginResponse })).fetch,
    });
    expect(adapter.isAvailable()).toBe(false);
    const response = await adapter.execute({
      operation: "initialize",
      payload: {
        amountMinor: 500050,
        email: "buyer@example.com",
        reference: "MON-001",
      },
    });
    expect(response.ok).toBe(false);
    expect(response.error?.code).toBe("test_mode_required");
  });

  it("rejects invalid input and maps auth, rejection, response, and network errors", async () => {
    const missingContract = createServerConfig({
      providers: {
        monnify: {
          apiKey: "monnify-test-key",
          webhookSecret: "monnify-client-secret",
          testMode: true,
        },
      },
    });
    const missingAdapter = createMonnifyAdapter({
      config: missingContract,
      fetch: createFakeFetch(() => ({ body: loginResponse })).fetch,
    });
    expect(missingAdapter.isAvailable()).toBe(false);
    const missingResponse = await missingAdapter.execute({
      operation: "initialize",
      payload: {
        amountMinor: 500050,
        email: "buyer@example.com",
        reference: "MON-001",
      },
    });
    expect(missingResponse.error?.code).toBe("provider_unavailable");

    const invalid = createMonnifyAdapter({
      config: libConfig,
      fetch: createMonnifyTestFetch().fetch,
    });
    const invalidResponse = await invalid.execute({
      operation: "initialize",
      payload: {
        amountMinor: 10.5,
        email: "buyer@example.com",
        reference: "MON-001",
      },
    });
    expect(invalidResponse.error?.code).toBe("invalid_request");

    const badLogin = createMonnifyAdapter({
      config: libConfig,
      fetch: createFakeFetch(() => ({ status: 401, body: { message: "Unauthorized" } })).fetch,
    });
    const badLoginResponse = await badLogin.execute({
      operation: "verify",
      payload: { reference: "MON-001" },
    });
    expect(badLoginResponse.error?.code).toBe("authentication_failed");
    expect(badLoginResponse.error?.retryable).toBe(false);

    const rejected = createMonnifyAdapter({
      config: libConfig,
      fetch: createFakeFetch((url) => {
        if (url.endsWith("/api/v1/auth/login")) return { body: loginResponse };
        return {
          body: {
            requestSuccessful: false,
            responseMessage: "Invalid contract code",
          },
        };
      }).fetch,
    });
    const rejectedResponse = await rejected.execute({
      operation: "verify",
      payload: { reference: "MON-001" },
    });
    expect(rejectedResponse.error?.code).toBe("provider_rejected");

    const malformed = createMonnifyAdapter({
      config: libConfig,
      fetch: createFakeFetch((url) => {
        if (url.endsWith("/api/v1/auth/login")) return { body: loginResponse };
        return {
          body: {
            requestSuccessful: true,
            responseBody: {
              paymentStatus: "PAID",
              paymentReference: "MON-001",
              amountPaid: "not-a-number",
            },
          },
        };
      }).fetch,
    });
    const malformedResponse = await malformed.execute({
      operation: "verify",
      payload: { reference: "MON-001" },
    });
    expect(malformedResponse.error?.code).toBe("invalid_response");

    const network = createMonnifyAdapter({
      config: libConfig,
      fetch: async () => {
        throw new Error("connection refused");
      },
    });
    const networkResponse = await network.execute({
      operation: "verify",
      payload: { reference: "MON-001" },
    });
    expect(networkResponse.error?.code).toBe("network_error");
    expect(networkResponse.error?.retryable).toBe(true);
  });
});

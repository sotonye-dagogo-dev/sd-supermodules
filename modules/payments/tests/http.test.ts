import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import {
  createMemoryEventsRepository,
  defineProvider,
  loadServerConfig,
  type ProviderAdapter,
} from "@sd-supermodules/shared";
import { createCheckoutService } from "../src/checkout.js";
import { createPaymentsHttpHandlers } from "../src/http.js";
import { LedgerService } from "../src/ledger-service.js";
import { createMemoryPaymentsStorage } from "../src/repositories.js";
import { createWebhookPipeline } from "../src/webhook-pipeline.js";
import { createNextPaymentsHandler } from "../src/adapters/next.js";

const secret = "http-test-webhook-secret";

function setup() {
  const storage = createMemoryPaymentsStorage();
  const events = createMemoryEventsRepository();
  const config = loadServerConfig();
  const ledger = new LedgerService({ config, storage });
  const adapter: ProviderAdapter = defineProvider<unknown, unknown>({
    id: "paystack",
    kind: "payment",
    capabilities: ["initialize", "verify"],
    isAvailable: () => true,
    execute: async (request) => {
      const payload = request.payload as { reference: string; amountMinor?: number };
      if (request.operation === "initialize") {
        return {
          ok: true,
          providerId: "paystack",
          operation: request.operation,
          result: {
            provider: "paystack",
            authorizationUrl: "https://paystack.example/checkout",
            accessCode: "access-1",
            reference: payload.reference,
            providerReference: "provider-ref-1",
          },
        };
      }
      return {
        ok: true,
        providerId: "paystack",
        operation: request.operation,
        result: {
          provider: "paystack",
          status: "success",
          reference: payload.reference,
          amountMinor: 50_000,
          currency: "NGN",
          customerEmail: "sample@example.com",
          metadata: {},
          providerReference: "provider-ref-2",
          providerStatus: "success",
        },
      };
    },
  });
  const checkout = createCheckoutService({
    config,
    adapters: { paystack: adapter },
    storage,
    ledger,
    events,
  });
  const pipeline = createWebhookPipeline({
    provider: "paystack",
    secret,
    storage,
    routes: {
      "charge.success": async (event) => {
        const result = await checkout.confirmFromWebhook(event);
        return {
          handled: true,
          transactionId: result.ledgerTransactionId,
          result: { paymentId: result.payment.id },
        };
      },
    },
  });
  const handlers = createPaymentsHttpHandlers({
    checkout,
    webhooks: { paystack: pipeline },
    storage,
    ledger,
  });
  return { storage, events, config, ledger, checkout, pipeline, handlers };
}

function sign(rawBody: string): string {
  return createHmac("sha512", secret).update(rawBody).digest("hex");
}

describe("payments HTTP handlers", () => {
  it("handles checkout, payment read, verify, wallet balance, and webhooks", async () => {
    const { handlers, storage, ledger } = setup();
    const checkoutResponse = await handlers.handle({
      method: "POST",
      path: "/api/payments/checkout",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        amountMinor: 50_000,
        email: "sample@example.com",
        reference: "HTTP-1",
        destination: { kind: "user_wallet", userId: "user-1" },
      }),
    });
    expect(checkoutResponse.statusCode).toBe(201);
    expect(checkoutResponse.headers["content-type"]).toBe("application/json");
    const checkoutBody = JSON.parse(checkoutResponse.body) as {
      payment: { id: string; reference: string; status: string };
      action: { type: string; authorizationUrl?: string };
    };
    expect(checkoutBody.action.type).toBe("redirect");
    expect(checkoutBody.action.authorizationUrl).toBe("https://paystack.example/checkout");
    expect(checkoutBody.payment.status).toBe("requires_action");

    const readResponse = await handlers.handle({
      method: "GET",
      path: `/api/payments/${checkoutBody.payment.id}`,
    });
    expect(readResponse.statusCode).toBe(200);
    expect(JSON.parse(readResponse.body)).toMatchObject({
      payment: { id: checkoutBody.payment.id, reference: "HTTP-1" },
    });

    const verifyResponse = await handlers.handle({
      method: "POST",
      path: `/api/payments/${checkoutBody.payment.id}/verify`,
    });
    expect(verifyResponse.statusCode).toBe(200);
    expect(JSON.parse(verifyResponse.body)).toMatchObject({ payment: { status: "succeeded" } });
    expect(ledger.walletBalance("user-1", "NGN")).toBe(50_000);

    const balanceResponse = await handlers.handle({
      method: "GET",
      path: "/api/wallets/user-1/balance",
      query: { currency: "NGN" },
    });
    expect(balanceResponse.statusCode).toBe(200);
    expect(JSON.parse(balanceResponse.body)).toEqual({
      userId: "user-1",
      currency: "NGN",
      balanceMinor: 50_000,
    });

    const webhookCheckout = await handlers.handle({
      method: "POST",
      path: "/api/payments/checkout",
      body: JSON.stringify({
        amountMinor: 50_000,
        email: "sample@example.com",
        reference: "HTTP-WEBHOOK",
        destination: { kind: "user_wallet", userId: "user-2" },
      }),
    });
    const webhookPayment = (
      JSON.parse(webhookCheckout.body) as { payment: { id: string; reference: string } }
    ).payment;
    const rawBody = JSON.stringify({
      event: "charge.success",
      data: {
        id: 7001,
        reference: webhookPayment.reference,
        amount: 50_000,
        currency: "NGN",
        status: "success",
      },
    });
    const signature = sign(rawBody);
    const webhookResponse = await handlers.handle({
      method: "POST",
      path: "/api/webhooks/paystack",
      headers: { "x-paystack-signature": signature },
      body: rawBody,
    });
    expect(webhookResponse.statusCode).toBe(200);
    const webhookBody = JSON.parse(webhookResponse.body) as {
      status: string;
      transactionId?: string;
    };
    expect(webhookBody.status).toBe("processed");
    expect(webhookBody.transactionId).toBeDefined();
    expect((await storage.payments.getPayment(webhookPayment.id))?.status).toBe("succeeded");

    const duplicateResponse = await handlers.handle({
      method: "POST",
      path: "/api/webhooks/paystack",
      headers: { "x-paystack-signature": signature },
      body: rawBody,
    });
    expect(duplicateResponse.statusCode).toBe(200);
    expect(JSON.parse(duplicateResponse.body)).toMatchObject({ status: "duplicate" });

    const invalidSignature = await handlers.handle({
      method: "POST",
      path: "/api/webhooks/paystack",
      headers: { "x-paystack-signature": "bad" },
      body: rawBody,
    });
    expect(invalidSignature.statusCode).toBe(401);
  });

  it("returns clear status codes for bad requests, missing records, and unknown routes", async () => {
    const { handlers } = setup();
    const methodNotAllowed = await handlers.handle({
      method: "GET",
      path: "/api/payments/checkout",
    });
    expect(methodNotAllowed.statusCode).toBe(405);
    expect(methodNotAllowed.headers.allow).toBe("POST");

    const badJson = await handlers.handle({
      method: "POST",
      path: "/api/payments/checkout",
      body: "{not json",
    });
    expect(badJson.statusCode).toBe(400);
    expect(JSON.parse(badJson.body)).toMatchObject({ error: { code: "invalid_json" } });

    const missing = await handlers.handle({
      method: "GET",
      path: "/api/payments/pay_missing",
    });
    expect(missing.statusCode).toBe(404);

    const missingWebhook = await handlers.handle({
      method: "POST",
      path: "/api/webhooks/monnify",
      body: "{}",
    });
    expect(missingWebhook.statusCode).toBe(404);

    const unknown = await handlers.handle({ method: "GET", path: "/api/unknown" });
    expect(unknown.statusCode).toBe(404);
  });

  it("adapts the handlers to Next.js App Router Request and Response objects", async () => {
    const { checkout, pipeline, storage, ledger } = setup();
    const nextHandler = createNextPaymentsHandler({
      checkout,
      webhooks: { paystack: pipeline },
      storage,
      ledger,
    });
    const checkoutResponse = await nextHandler(
      new Request("http://localhost/api/payments/checkout", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          amountMinor: 50_000,
          email: "sample@example.com",
          reference: "NEXT-1",
          destination: { kind: "user_wallet", userId: "user-1" },
        }),
      }),
    );
    expect(checkoutResponse.status).toBe(201);
    const created = (await checkoutResponse.json()) as { payment: { id: string } };
    expect(created.payment.id).toMatch(/^pay_/);

    const verifyResponse = await nextHandler(
      new Request(`http://localhost/api/payments/${created.payment.id}/verify`, { method: "POST" }),
    );
    expect(verifyResponse.status).toBe(200);
    expect(await verifyResponse.json()).toMatchObject({ payment: { status: "succeeded" } });

    const rawBody = JSON.stringify({
      event: "charge.success",
      data: {
        id: 8001,
        reference: "UNKNOWN-NEXT-REF",
        amount: 50_000,
        currency: "NGN",
        status: "success",
      },
    });
    const webhookResponse = await nextHandler(
      new Request("http://localhost/api/webhooks/paystack", {
        method: "POST",
        headers: { "x-paystack-signature": sign(rawBody) },
        body: rawBody,
      }),
    );
    // Signature is valid but no matching payment exists, so the route fails and can retry.
    expect(webhookResponse.status).toBe(503);
    expect(await webhookResponse.json()).toMatchObject({ status: "retry" });
  });
});

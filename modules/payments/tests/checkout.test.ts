import { describe, expect, it } from "vitest";
import {
  createMemoryEventsRepository,
  defineProvider,
  loadServerConfig,
  type ProviderAdapter,
} from "@sd-supermodules/shared";
import { CheckoutError, createCheckoutService } from "../src/checkout.js";
import { LedgerService, type LedgerService as LedgerServiceType } from "../src/ledger-service.js";
import { createMemoryPaymentsStorage } from "../src/repositories.js";

type Handler = Parameters<typeof defineProvider<unknown, unknown>>[0]["execute"];

function adapter(id: "paystack" | "monnify", execute: Handler, available = true): ProviderAdapter {
  return defineProvider<unknown, unknown>({
    id,
    kind: "payment",
    capabilities: ["initialize", "verify"],
    isAvailable: () => available,
    execute,
  });
}

function initializeSuccess(id: string, reference?: string) {
  return async (request: { operation: string; payload: unknown }) => {
    const payload = request.payload as { reference: string; amountMinor: number };
    return {
      ok: true,
      providerId: id,
      operation: request.operation,
      result: {
        provider: id,
        authorizationUrl: `https://${id}.example/checkout`,
        accessCode: "access-1",
        reference: reference ?? payload.reference,
        providerReference: "provider-ref-1",
        amountMinor: payload.amountMinor,
      },
    };
  };
}

function verifySuccess(id: string, amountMinor = 50_000, status = "success") {
  return async (request: { operation: string; payload: unknown }) => {
    const payload = request.payload as { reference: string };
    return {
      ok: true,
      providerId: id,
      operation: request.operation,
      result: {
        provider: id,
        status,
        reference: payload.reference,
        amountMinor,
        currency: "NGN",
        customerEmail: "sample@example.com",
        metadata: {},
        providerReference: "provider-ref-2",
        providerStatus: status === "success" ? "success" : "reversed",
      },
    };
  };
}

function setup(
  overrides: {
    adapters?: Partial<Record<"paystack" | "monnify", ProviderAdapter>>;
    config?: ReturnType<typeof loadServerConfig>;
  } = {},
) {
  const storage = createMemoryPaymentsStorage();
  const events = createMemoryEventsRepository();
  const config = overrides.config ?? loadServerConfig({ payments: { currencies: ["NGN", "USD"] } });
  const ledger = new LedgerService({ config, storage });
  const checkout = createCheckoutService({
    config,
    adapters: overrides.adapters ?? {},
    storage,
    ledger,
    events,
    now: () => new Date("2026-12-26T10:00:00.000Z"),
  });
  return { storage, events, config, ledger, checkout };
}

async function createPayment(
  checkout: ReturnType<typeof setup>["checkout"],
  reference = "PAY-1",
  amountMinor = 50_000,
) {
  return checkout.createCheckout({
    amountMinor,
    currency: "NGN",
    email: "sample@example.com",
    reference,
    destination: { kind: "user_wallet", userId: "user-1" },
  });
}

describe("checkout service", () => {
  it("creates a payment through the selected provider and returns the provider action", async () => {
    const calls: string[] = [];
    const paystack = adapter("paystack", async (request) => {
      calls.push(request.operation);
      return initializeSuccess("paystack")(request);
    });
    const { checkout, storage } = setup({ adapters: { paystack } });
    const result = await createPayment(checkout);
    expect(calls).toEqual(["initialize"]);
    expect(result.action).toMatchObject({
      type: "redirect",
      authorizationUrl: "https://paystack.example/checkout",
      accessCode: "access-1",
    });
    expect(result.payment.status).toBe("requires_action");
    expect(result.payment.method).toBe("provider");
    expect(result.payment.amountMinor).toBe(50_000);
    expect(await storage.payments.getPayment(result.payment.id)).toMatchObject({
      provider: "paystack",
      reference: result.payment.reference,
    });
  });

  it("confirms on webhook, posts ledger entries once, and emits one success event", async () => {
    const paystack = adapter("paystack", async (request) => {
      if (request.operation === "initialize") return initializeSuccess("paystack")(request);
      return verifySuccess("paystack")(request);
    });
    const { checkout, ledger, events, storage } = setup({ adapters: { paystack } });
    const { payment } = await createPayment(checkout);
    const event = {
      provider: "paystack" as const,
      eventId: "evt-1",
      eventType: "charge.success",
      reference: payment.reference,
      amount: payment.amountMinor,
      currency: "NGN",
      status: "success",
    };
    const confirmed = await checkout.confirmFromWebhook(event);
    expect(confirmed.payment.status).toBe("succeeded");
    expect(confirmed.duplicate).toBe(false);
    expect(confirmed.ledgerTransactionId).toBeDefined();
    expect(ledger.walletBalance("user-1", "NGN")).toBe(50_000);
    expect(ledger.accountBalance(ledger.providerClearingAccountId("NGN"))).toBe(50_000);
    expect((await events.list()).items).toHaveLength(1);
    expect((await events.list()).items[0]?.name).toBe("payment.succeeded");
    expect((await storage.payments.getPayment(payment.id))?.ledgerTransactionId).toBe(
      confirmed.ledgerTransactionId,
    );

    const duplicate = await checkout.confirmFromWebhook(event);
    expect(duplicate.duplicate).toBe(true);
    expect(ledger.ledger.transactions).toHaveLength(1);
    expect((await events.list()).items).toHaveLength(1);
    const verifiedAfterSuccess = await checkout.verifyPayment(payment.id);
    expect(verifiedAfterSuccess.duplicate).toBe(true);
  });

  it("verifies a payment with the provider and posts on success", async () => {
    let verifyCalls = 0;
    const paystack = adapter("paystack", async (request) => {
      if (request.operation === "initialize") return initializeSuccess("paystack")(request);
      verifyCalls += 1;
      return verifySuccess("paystack")(request);
    });
    const { checkout, ledger, events } = setup({ adapters: { paystack } });
    const { payment } = await createPayment(checkout, "PAY-VERIFY");
    const verified = await checkout.verifyPayment(payment.id);
    expect(verifyCalls).toBe(1);
    expect(verified.payment.status).toBe("succeeded");
    expect(ledger.walletBalance("user-1", "NGN")).toBe(50_000);
    expect((await events.list()).items[0]?.name).toBe("payment.succeeded");
  });

  it("marks a payment failed on verify failure and emits one failure event", async () => {
    const paystack = adapter("paystack", async (request) => {
      if (request.operation === "initialize") return initializeSuccess("paystack")(request);
      return verifySuccess("paystack", 50_000, "failed")(request);
    });
    const { checkout, ledger, events } = setup({ adapters: { paystack } });
    const { payment } = await createPayment(checkout, "PAY-FAIL");
    const verified = await checkout.verifyPayment(payment.id);
    expect(verified.payment.status).toBe("failed");
    expect(verified.payment.failureReason).toBe("reversed");
    expect(ledger.ledger.transactions).toHaveLength(0);
    const list = await events.list();
    expect(list.items).toHaveLength(1);
    expect(list.items[0]?.name).toBe("payment.failed");
  });

  it("rejects a webhook amount mismatch without posting the ledger", async () => {
    const paystack = adapter("paystack", initializeSuccess("paystack"));
    const { checkout, ledger, events } = setup({ adapters: { paystack } });
    const { payment } = await createPayment(checkout, "PAY-MISMATCH", 50_000);
    await expect(
      checkout.confirmFromWebhook({
        provider: "paystack",
        eventId: "evt-mismatch",
        eventType: "charge.success",
        reference: payment.reference,
        amount: 40_000,
        currency: "NGN",
        status: "success",
      }),
    ).rejects.toMatchObject({ code: "amount_mismatch" });
    expect(ledger.ledger.transactions).toHaveLength(0);
    expect((await events.list()).items).toHaveLength(0);
  });

  it("uses the provider choice from config and falls back to bank transfer when enabled", async () => {
    const calls: string[] = [];
    const paystack = adapter("paystack", async (request) => {
      calls.push("paystack");
      return initializeSuccess("paystack")(request);
    });
    const monnify = adapter("monnify", async (request) => {
      calls.push("monnify");
      return initializeSuccess("monnify")(request);
    });
    const selected = setup({
      adapters: { paystack, monnify },
      config: loadServerConfig({
        payments: { defaultProvider: "monnify", currencies: ["NGN"] },
      }),
    });
    const result = await createPayment(selected.checkout, "PAY-MONNIFY");
    expect(result.payment.provider).toBe("monnify");
    expect(calls).toEqual(["monnify"]);

    const fallback = setup({
      adapters: { paystack: adapter("paystack", initializeSuccess("paystack"), false) },
    });
    const fallbackResult = await createPayment(fallback.checkout, "PAY-BANK");
    expect(fallbackResult.action).toEqual({ type: "bank_transfer", reference: "PAY-BANK" });
    expect(fallbackResult.payment.method).toBe("bank_transfer");
  });

  it("rejects checkout when fallback is disabled, currency is disabled, or input is invalid", async () => {
    const disabled = setup({
      config: loadServerConfig({
        payments: { bankTransferFallbackEnabled: false, currencies: ["NGN"] },
      }),
    });
    await expect(createPayment(disabled.checkout, "PAY-NO-PROVIDER")).rejects.toMatchObject({
      code: "provider_unavailable",
    });
    await expect(
      disabled.checkout.createCheckout({
        amountMinor: 10_000,
        currency: "USD",
        email: "sample@example.com",
        destination: { kind: "user_wallet", userId: "user-1" },
      }),
    ).rejects.toMatchObject({ code: "currency_not_enabled" });
    await expect(
      disabled.checkout.createCheckout({
        amountMinor: 0,
        currency: "NGN",
        email: "sample@example.com",
        destination: { kind: "user_wallet", userId: "user-1" },
      }),
    ).rejects.toBeInstanceOf(CheckoutError);
    await expect(
      disabled.checkout.createCheckout({
        amountMinor: 1_000,
        currency: "NGN",
        email: "sample@example.com",
        destination: { kind: "escrow_holding", escrowId: "" },
      }),
    ).rejects.toMatchObject({ code: "invalid_destination" });
  });
});

export type { LedgerServiceType };

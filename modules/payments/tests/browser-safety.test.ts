import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { randomUUID, sha256Hex } from "../src/browser-runtime.js";
import * as browser from "../src/browser.js";

const sha256Vectors: ReadonlyArray<readonly [string, string]> = [
  ["", "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"],
  ["abc", "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad"],
  [
    "The quick brown fox jumps over the lazy dog",
    "d7a8fbb307d7809469ca9abcb0082e4f8d5651e46d3cdb762d02d0bf37c9e592",
  ],
  ["a".repeat(1000), "41edece42d63e8d9bf515a9ba6932e1c20cbc9f5a5d134645adb5db1b9737ea3"],
  ['fake idempotency payload {"amount":"5000","currency":"NGN"}', ""],
];

describe("browser-safe payments runtime", () => {
  it("matches node:crypto SHA-256 known answers", () => {
    for (const [input, expected] of sha256Vectors) {
      const reference = createHash("sha256").update(input).digest("hex");
      expect(sha256Hex(input)).toBe(reference);
      if (expected.length > 0) {
        expect(sha256Hex(input)).toBe(expected);
      }
    }
  });

  it("creates a UUID v4", () => {
    const value = randomUUID();
    expect(value).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  });

  it("exports browser services, UI, and memory storage", () => {
    expect(browser.PAYMENTS_BROWSER_ENTRY).toBe(true);
    expect(typeof browser.createMemoryPaymentsStorage).toBe("function");
    expect(typeof browser.LedgerService).toBe("function");
    expect(typeof browser.EscrowService).toBe("function");
    expect(typeof browser.CheckoutService).toBe("function");
    expect(typeof browser.BankTransferService).toBe("function");
    expect(typeof browser.reconcilePayments).toBe("function");
    expect(typeof browser.formatMoney).toBe("function");
    expect(typeof browser.createMoney).toBe("function");
  });

  it("keeps node-only imports out of the browser entry and browser-facing services", () => {
    const files = [
      "src/browser.ts",
      "src/browser-runtime.ts",
      "src/ledger-service.ts",
      "src/escrow.ts",
      "src/checkout.ts",
      "src/bank-transfer.ts",
      "src/reconciliation.ts",
      "src/money.ts",
      "src/fees.ts",
      "src/domain.ts",
      "src/repositories.ts",
    ];
    for (const file of files) {
      const text = readFileSync(new URL(`../${file}`, import.meta.url), "utf8");
      expect(text, file).not.toMatch(/from\s+["']node:crypto["']/);
      expect(text, file).not.toMatch(/from\s+["']pg["']/);
      expect(text, file).not.toMatch(/from\s+["']node:buffer["']/);
      expect(text, file).not.toMatch(/from\s+["']node:assert["']/);
    }
    expect(browser).not.toHaveProperty("verifyPaystackSignature");
    expect(browser).not.toHaveProperty("verifyMonnifySignature");
    expect(browser).not.toHaveProperty("WebhookPipeline");
    expect(browser).not.toHaveProperty("PostgresPaymentsStorageAdapter");
  });
});

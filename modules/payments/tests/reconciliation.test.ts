import { describe, expect, it } from "vitest";
import { reconcilePayments, type ReconciliationMismatchType } from "../src/reconciliation.js";
import type { PaymentRecord, PaymentStatus } from "../src/repositories.js";

function payment(
  reference: string,
  amountMinor: number,
  currency: string,
  status: PaymentStatus,
): PaymentRecord {
  return {
    id: `pay_${reference}`,
    provider: "paystack",
    reference,
    amountMinor,
    currency,
    email: "sample@example.com",
    status,
    method: "provider",
    destination: { kind: "user_wallet", userId: "sample-user-1" },
    createdAt: "2026-12-26T10:00:00.000Z",
    updatedAt: "2026-12-26T10:00:00.000Z",
  };
}

describe("reconciliation job", () => {
  it("reports no mismatch when ledger and provider records match in minor units", () => {
    const ledgerRecords = [payment("PAY-1", 50_000, "NGN", "succeeded")];
    const result = reconcilePayments({
      provider: "paystack",
      ledgerRecords,
      providerRecords: [
        { reference: "PAY-1", amountMinor: 50_000, currency: "NGN", status: "success" },
      ],
      now: () => new Date("2026-12-26T11:00:00.000Z"),
    });
    expect(result.report.hasMismatch).toBe(false);
    expect(result.report.matchedCount).toBe(1);
    expect(result.report.ledgerTotalMinor).toBe(50_000);
    expect(result.report.providerTotalMinor).toBe(50_000);
    expect(result.report.differenceMinor).toBe(0);
    expect(result.report.mismatches).toEqual([]);
    expect(result.event).toBeNull();
  });

  it("reports missing, amount, currency, and status mismatches with an event", () => {
    const ledgerRecords = [
      payment("PAY-MATCH", 50_000, "NGN", "succeeded"),
      payment("PAY-AMOUNT", 20_000, "NGN", "succeeded"),
      payment("PAY-MISSING-PROVIDER", 10_000, "NGN", "succeeded"),
      payment("PAY-CURRENCY", 30_000, "USD", "succeeded"),
      payment("PAY-STATUS", 15_000, "NGN", "pending"),
    ];
    const snapshot = JSON.stringify(ledgerRecords);
    const result = reconcilePayments({
      provider: "paystack",
      ledgerRecords,
      providerRecords: [
        { reference: "PAY-MATCH", amountMinor: 50_000, currency: "NGN", status: "success" },
        { reference: "PAY-AMOUNT", amountMinor: 15_000, currency: "NGN", status: "success" },
        { reference: "PAY-CURRENCY", amountMinor: 30_000, currency: "NGN", status: "success" },
        { reference: "PAY-STATUS", amountMinor: 15_000, currency: "NGN", status: "success" },
        { reference: "PAY-MISSING-LEDGER", amountMinor: 7_000, currency: "NGN", status: "success" },
      ],
      now: () => new Date("2026-12-26T11:00:00.000Z"),
    });
    expect(result.report.hasMismatch).toBe(true);
    expect(result.report.matchedCount).toBe(1);
    expect(result.report.ledgerTotalMinor).toBe(125_000);
    expect(result.report.providerTotalMinor).toBe(117_000);
    expect(result.report.differenceMinor).toBe(-8_000);
    expect(result.report.totalsByCurrency).toEqual({
      NGN: { ledgerMinor: 95_000, providerMinor: 117_000 },
      USD: { ledgerMinor: 30_000, providerMinor: 0 },
    });
    const types = new Set<ReconciliationMismatchType>(
      result.report.mismatches.map((mismatch) => mismatch.type),
    );
    expect(types).toEqual(
      new Set([
        "missing_in_provider",
        "missing_in_ledger",
        "amount_mismatch",
        "currency_mismatch",
        "status_mismatch",
      ]),
    );
    expect(result.report.mismatches.find((item) => item.type === "amount_mismatch")).toMatchObject({
      reference: "PAY-AMOUNT",
      ledgerAmountMinor: 20_000,
      providerAmountMinor: 15_000,
    });
    expect(result.event).toMatchObject({
      name: "reconciliation.mismatch",
      version: 1,
      source: "payments",
      payload: {
        reportId: result.report.reportId,
        provider: "paystack",
        mismatchCount: 5,
        ledgerTotalMinor: 125_000,
        providerTotalMinor: 117_000,
        differenceMinor: -8_000,
      },
    });
    expect(result.event?.payload.references).toEqual(
      expect.arrayContaining([
        "PAY-MISSING-PROVIDER",
        "PAY-MISSING-LEDGER",
        "PAY-AMOUNT",
        "PAY-CURRENCY",
        "PAY-STATUS",
      ]),
    );
    expect(JSON.stringify(ledgerRecords)).toBe(snapshot);
  });

  it("rejects invalid minor-unit input without editing records", () => {
    const ledgerRecords = [payment("PAY-1", 50_000, "NGN", "succeeded")];
    expect(() =>
      reconcilePayments({
        provider: "paystack",
        ledgerRecords,
        providerRecords: [
          { reference: "PAY-1", amountMinor: -1, currency: "NGN", status: "success" },
        ],
      }),
    ).toThrow(/must not be negative/);
    expect(ledgerRecords[0]?.amountMinor).toBe(50_000);
  });
});

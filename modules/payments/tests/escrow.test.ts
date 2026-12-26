import { describe, expect, it } from "vitest";
import { loadConfig } from "@sd-supermodules/shared";
import { assertHoldTransition, EscrowError, EscrowService } from "../src/escrow.js";
import { applyBasisPoints, calculateFees, calculateRuleFee, FeeRuleError } from "../src/fees.js";
import { LedgerService } from "../src/ledger-service.js";
import { createMemoryPaymentsStorage } from "../src/repositories.js";

describe("fee rules", () => {
  it("calculates fixed, percentage, and commission fees in integer minor units", () => {
    expect(calculateRuleFee(10_000, { kind: "fixed", fixedMinor: 250 })).toBe(250);
    expect(calculateRuleFee(10_000, { kind: "percentage", bps: 150 })).toBe(150);
    expect(applyBasisPoints(333, 250)).toBe(8);
    const result = calculateFees(
      10_000,
      [
        { name: "processing", kind: "percentage", bps: 150 },
        { name: "fixed", kind: "fixed", fixedMinor: 100 },
      ],
      { commissionBps: 250 },
    );
    expect(result.feeTotalMinor).toBe(250);
    expect(result.commissionMinor).toBe(250);
    expect(result.totalMinor).toBe(500);
    expect(result.netMinor).toBe(9_500);
  });

  it("rejects invalid fee rules and fees above the amount", () => {
    expect(() => applyBasisPoints(1_000, 10_001)).toThrow(FeeRuleError);
    expect(() => applyBasisPoints(-1, 100)).toThrow(FeeRuleError);
    expect(() =>
      calculateFees(1_000, [{ kind: "fixed", fixedMinor: 1_001 }], { commissionBps: 1 }),
    ).toThrow(FeeRuleError);
    expect(() => calculateRuleFee(100, { kind: "other" as never })).toThrow(FeeRuleError);
  });
});

describe("holds and escrow", () => {
  function setup(config = loadConfig()) {
    const storage = createMemoryPaymentsStorage();
    const ledger = new LedgerService({ config, storage });
    const escrow = new EscrowService({ ledger, config, storage });
    return { storage, ledger, escrow };
  }

  it("holds, partially releases, and refunds funds", async () => {
    const { ledger, escrow } = setup();
    await ledger.topUp({ userId: "user-1", amountMinor: 100_000, idempotencyKey: "topup-1" });
    const created = await escrow.createHold({
      userId: "user-1",
      amountMinor: 30_000,
      idempotencyKey: "hold-1",
      reference: "order-1",
    });
    expect(created.hold.status).toBe("active");
    expect(created.hold.reference).toBe("order-1");
    expect(ledger.walletBalance("user-1")).toBe(70_000);
    expect(ledger.accountBalance(ledger.escrowAccountId(created.hold.id, "NGN"))).toBe(30_000);

    const retry = await escrow.createHold({
      userId: "user-1",
      amountMinor: 30_000,
      idempotencyKey: "hold-1",
      reference: "order-1",
    });
    expect(retry.hold.id).toBe(created.hold.id);
    expect(retry.transactionId).toBe(created.transactionId);
    expect(ledger.walletBalance("user-1")).toBe(70_000);

    const partial = await escrow.releaseHold({
      holdId: created.hold.id,
      amountMinor: 10_000,
      idempotencyKey: "release-1",
    });
    expect(partial.hold.status).toBe("partially_released");
    expect(partial.hold.releasedMinor).toBe(10_000);
    expect(ledger.walletBalance("user-1")).toBe(80_000);
    expect(ledger.accountBalance(ledger.escrowAccountId(created.hold.id, "NGN"))).toBe(20_000);

    const retryPartial = await escrow.releaseHold({
      holdId: created.hold.id,
      amountMinor: 10_000,
      idempotencyKey: "release-1",
    });
    expect(retryPartial.transactionId).toBe(partial.transactionId);
    expect(ledger.walletBalance("user-1")).toBe(80_000);

    const refunded = await escrow.refundHold(created.hold.id, "refund-1");
    expect(refunded.hold.status).toBe("released");
    expect(refunded.hold.releasedMinor).toBe(30_000);
    expect(ledger.walletBalance("user-1")).toBe(100_000);
    expect(ledger.accountBalance(ledger.escrowAccountId(created.hold.id, "NGN"))).toBe(0);
    await expect(escrow.refundHold(created.hold.id, "refund-2")).rejects.toMatchObject({
      code: "hold_closed",
    });
  });

  it("captures held funds and applies configured fees and commission", async () => {
    const config = loadConfig({
      payments: {
        feeRules: [
          { name: "processing", kind: "percentage", bps: 150 },
          { name: "fixed", kind: "fixed", fixedMinor: 100 },
        ],
        commissionBps: 250,
      },
    });
    const { ledger, escrow } = setup(config);
    await ledger.topUp({ userId: "user-1", amountMinor: 100_000, idempotencyKey: "topup-1" });
    const hold = await escrow.createHold({
      userId: "user-1",
      amountMinor: 50_000,
      idempotencyKey: "hold-1",
    });
    const firstCapture = await escrow.captureHold({
      holdId: hold.hold.id,
      merchantId: "merchant-1",
      amountMinor: 20_000,
      idempotencyKey: "capture-1",
    });
    expect(firstCapture.hold.status).toBe("partially_captured");
    expect(firstCapture.hold.capturedMinor).toBe(20_000);
    expect(firstCapture.feeMinor).toBe(900);
    expect(firstCapture.merchantMinor).toBe(19_100);
    expect(ledger.accountBalance(ledger.merchantAccountId("merchant-1", "NGN"))).toBe(19_100);
    expect(ledger.accountBalance(ledger.revenueAccountId("NGN"))).toBe(900);

    const retryCapture = await escrow.captureHold({
      holdId: hold.hold.id,
      merchantId: "merchant-1",
      amountMinor: 20_000,
      idempotencyKey: "capture-1",
    });
    expect(retryCapture.transactionId).toBe(firstCapture.transactionId);
    expect(ledger.accountBalance(ledger.merchantAccountId("merchant-1", "NGN"))).toBe(19_100);

    const finalCapture = await escrow.captureHold({
      holdId: hold.hold.id,
      merchantId: "merchant-1",
      amountMinor: 30_000,
      idempotencyKey: "capture-2",
    });
    expect(finalCapture.hold.status).toBe("captured");
    expect(finalCapture.feeMinor).toBe(1_300);
    expect(finalCapture.merchantMinor).toBe(28_700);
    expect(ledger.accountBalance(ledger.merchantAccountId("merchant-1", "NGN"))).toBe(47_800);
    expect(ledger.accountBalance(ledger.revenueAccountId("NGN"))).toBe(2_200);
    expect(ledger.accountBalance(ledger.escrowAccountId(hold.hold.id, "NGN"))).toBe(0);
    expect(ledger.walletBalance("user-1")).toBe(50_000);
    await expect(
      escrow.captureHold({
        holdId: hold.hold.id,
        merchantId: "merchant-1",
        amountMinor: 1,
        idempotencyKey: "capture-3",
      }),
    ).rejects.toBeInstanceOf(EscrowError);
  });

  it("denies overdraft by default and allows it with a configured limit", async () => {
    const defaultLedger = new LedgerService({ config: loadConfig() });
    await defaultLedger.topUp({
      userId: "user-1",
      amountMinor: 50_000,
      idempotencyKey: "topup-default",
    });
    await expect(
      defaultLedger.spend({ userId: "user-1", amountMinor: 60_000, idempotencyKey: "spend-1" }),
    ).rejects.toMatchObject({ code: "insufficient_funds" });

    const overdraftConfig = loadConfig({
      payments: { wallet: { allowOverdraft: true, maxOverdraftMinor: 20_000 } },
    });
    const overdraftLedger = new LedgerService({ config: overdraftConfig });
    await overdraftLedger.topUp({
      userId: "user-1",
      amountMinor: 50_000,
      idempotencyKey: "topup-overdraft",
    });
    const spent = await overdraftLedger.spend({
      userId: "user-1",
      amountMinor: 60_000,
      idempotencyKey: "spend-overdraft-1",
    });
    expect(spent.balanceMinor).toBe(-10_000);
    await expect(
      overdraftLedger.spend({
        userId: "user-1",
        amountMinor: 20_000,
        idempotencyKey: "spend-overdraft-2",
      }),
    ).rejects.toMatchObject({ code: "insufficient_funds" });
  });

  it("guards hold status transitions", () => {
    expect(() => assertHoldTransition("active", "partially_released")).not.toThrow();
    expect(() => assertHoldTransition("partially_captured", "captured")).not.toThrow();
    expect(() => assertHoldTransition("captured", "active")).toThrow(EscrowError);
    expect(() => assertHoldTransition("released", "partially_released")).toThrow(EscrowError);
  });
});

import { describe, expect, it } from "vitest";
import { computeBalance, type NormalBalance } from "@sd-supermodules/shared";
import { LedgerService } from "../src/ledger-service.js";

describe("ledger invariants", () => {
  it("keeps debits equal to credits on every transaction", async () => {
    const ledger = new LedgerService();
    await ledger.topUp({ userId: "u1", amountMinor: 100_000, idempotencyKey: "t1" });
    await ledger.topUp({ userId: "u2", amountMinor: 50_000, idempotencyKey: "t2" });
    await ledger.spend({ userId: "u1", amountMinor: 20_000, idempotencyKey: "s1" });
    await ledger.transfer({
      fromUserId: "u1",
      toUserId: "u2",
      amountMinor: 15_000,
      idempotencyKey: "tr1",
    });
    await ledger.spend({
      userId: "u1",
      amountMinor: 5_000,
      merchantId: "m1",
      idempotencyKey: "s2",
    });
    expect(ledger.ledger.transactions.length).toBe(5);
    for (const transaction of ledger.ledger.transactions) {
      let debits = 0;
      let credits = 0;
      for (const entry of transaction.entries) {
        expect(Number.isSafeInteger(entry.amount)).toBe(true);
        expect(entry.amount).toBeGreaterThan(0);
        if (entry.direction === "debit") debits += entry.amount;
        else credits += entry.amount;
      }
      expect(debits).toBe(credits);
    }
  });

  it("is append-only and returns frozen transactions and entries", async () => {
    const ledger = new LedgerService();
    const first = await ledger.topUp({
      userId: "u1",
      amountMinor: 10_000,
      idempotencyKey: "append-1",
    });
    const entriesBefore = [...ledger.ledger.entries];
    const transactionsBefore = [...ledger.ledger.transactions];
    expect(Object.isFrozen(first.transaction)).toBe(true);
    expect(Object.isFrozen(first.transaction.entries)).toBe(true);
    expect(Object.isFrozen(first.transaction.entries[0])).toBe(true);
    expect(Object.isFrozen(ledger.ledger.entries)).toBe(true);
    expect(typeof (ledger.ledger as unknown as Record<string, unknown>).delete).not.toBe(
      "function",
    );
    expect(typeof (ledger.ledger as unknown as Record<string, unknown>).update).not.toBe(
      "function",
    );

    await ledger.topUp({ userId: "u1", amountMinor: 5_000, idempotencyKey: "append-2" });
    expect(transactionsBefore).toHaveLength(1);
    expect(ledger.ledger.transactions).toHaveLength(2);
    expect(entriesBefore).toHaveLength(2);
    expect(ledger.ledger.entries).toHaveLength(4);
    expect(entriesBefore[0]).toEqual(ledger.ledger.entries[0]);
  });

  it("derives every balance from the sum of its entries", async () => {
    const ledger = new LedgerService();
    await ledger.topUp({ userId: "u1", amountMinor: 90_000, idempotencyKey: "b1" });
    await ledger.topUp({ userId: "u2", amountMinor: 40_000, idempotencyKey: "b2" });
    await ledger.spend({ userId: "u1", amountMinor: 25_000, idempotencyKey: "b3" });
    await ledger.transfer({
      fromUserId: "u1",
      toUserId: "u2",
      amountMinor: 12_000,
      idempotencyKey: "b4",
    });
    await ledger.settle({
      merchantId: "m1",
      amountMinor: 9_000,
      feeMinor: 500,
      idempotencyKey: "b5",
    });

    const accounts = new Set(ledger.ledger.entries.map((entry) => entry.accountId));
    for (const accountId of accounts) {
      const kind = accountId.split(":")[1];
      const normal: NormalBalance =
        kind === "provider_clearing" ? "debit" : kind === "platform_revenue" ? "credit" : "credit";
      const expected = computeBalance(ledger.ledger.entries, accountId, normal);
      expect(ledger.accountBalance(accountId)).toBe(expected);
    }
    expect(ledger.walletBalance("u1")).toBe(53_000);
    expect(ledger.walletBalance("u2")).toBe(52_000);
    expect(ledger.walletBalance("u1")).toBeGreaterThanOrEqual(0);
    expect(ledger.walletBalance("u2")).toBeGreaterThanOrEqual(0);
  });

  it("does not post twice when an operation is retried with the same idempotency key", async () => {
    const ledger = new LedgerService();
    const first = await ledger.topUp({
      userId: "u1",
      amountMinor: 20_000,
      idempotencyKey: "idem-1",
    });
    const entryCount = ledger.ledger.entries.length;
    const retry = await ledger.topUp({
      userId: "u1",
      amountMinor: 20_000,
      idempotencyKey: "idem-1",
    });
    expect(retry.transaction.id).toBe(first.transaction.id);
    expect(ledger.ledger.entries).toHaveLength(entryCount);
    expect(ledger.walletBalance("u1")).toBe(20_000);
  });

  it("allows only one of two concurrent spends when funds cover one", async () => {
    const ledger = new LedgerService();
    await ledger.topUp({ userId: "u1", amountMinor: 10_000, idempotencyKey: "concurrent-topup" });
    const results = await Promise.allSettled([
      ledger.spend({ userId: "u1", amountMinor: 8_000, idempotencyKey: "concurrent-1" }),
      ledger.spend({ userId: "u1", amountMinor: 8_000, idempotencyKey: "concurrent-2" }),
    ]);
    const fulfilled = results.filter((result) => result.status === "fulfilled");
    const rejected = results.filter((result) => result.status === "rejected");
    expect(fulfilled).toHaveLength(1);
    expect(rejected).toHaveLength(1);
    expect(rejected[0]).toMatchObject({
      reason: { code: "insufficient_funds" },
    });
    expect(ledger.walletBalance("u1")).toBe(2_000);
  });
});

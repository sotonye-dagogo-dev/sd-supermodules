import { describe, expect, it } from "vitest";
import {
  assertBalanced,
  computeBalance,
  Ledger,
  LedgerError,
  postLedgerTransaction,
} from "../src/index.js";

const baseInput = {
  id: "txn-1",
  postedAt: "2026-12-23T10:00:00.000Z",
  currency: "NGN",
  entries: [
    { id: "entry-1", accountId: "cash", direction: "debit" as const, amount: 25000 },
    { id: "entry-2", accountId: "revenue", direction: "credit" as const, amount: 25000 },
  ],
};

describe("ledger contract", () => {
  it("posts a balanced transaction and keeps money in minor units", () => {
    const transaction = postLedgerTransaction(baseInput);
    expect(transaction.entries).toHaveLength(2);
    expect(transaction.entries[0]?.amount).toBe(25000);
    expect(Number.isInteger(transaction.entries[0]?.amount)).toBe(true);
    expect(assertBalanced(transaction.entries)).toBeUndefined();
  });

  it("rejects unbalanced transactions", () => {
    expect(() =>
      postLedgerTransaction({
        ...baseInput,
        entries: [
          { id: "entry-1", accountId: "cash", direction: "debit", amount: 25000 },
          { id: "entry-2", accountId: "revenue", direction: "credit", amount: 20000 },
        ],
      }),
    ).toThrow(/debits \(25000\) must equal credits \(20000\)/);
  });

  it("rejects non-integer or non-positive money", () => {
    expect(() =>
      postLedgerTransaction({
        ...baseInput,
        entries: [
          { id: "entry-1", accountId: "cash", direction: "debit", amount: 10.5 },
          { id: "entry-2", accountId: "revenue", direction: "credit", amount: 10.5 },
        ],
      }),
    ).toThrow(LedgerError);
    expect(() =>
      postLedgerTransaction({
        ...baseInput,
        entries: [
          { id: "entry-1", accountId: "cash", direction: "debit", amount: 0 },
          { id: "entry-2", accountId: "revenue", direction: "credit", amount: 0 },
        ],
      }),
    ).toThrow(/greater than zero/);
  });

  it("is append-only and rejects duplicate transaction ids", () => {
    const ledger = new Ledger();
    const transaction = ledger.post(baseInput);
    expect(Object.isFrozen(transaction)).toBe(true);
    expect(Object.isFrozen(transaction.entries)).toBe(true);
    expect(() => ledger.post(baseInput)).toThrow(/duplicate transaction id/);
    expect(ledger.transactions).toHaveLength(1);
    expect("update" in ledger).toBe(false);
    expect("delete" in ledger).toBe(false);
  });

  it("derives balance from the sum of entries", () => {
    const ledger = new Ledger();
    ledger.post(baseInput);
    ledger.post({
      id: "txn-2",
      postedAt: "2026-12-23T11:00:00.000Z",
      currency: "NGN",
      entries: [
        { id: "entry-3", accountId: "cash", direction: "debit", amount: 5000 },
        { id: "entry-4", accountId: "revenue", direction: "credit", amount: 5000 },
      ],
    });

    expect(ledger.balance("cash", "debit")).toBe(30000);
    expect(ledger.balance("revenue", "credit")).toBe(30000);
    expect(computeBalance(ledger.entries, "cash", "debit")).toBe(
      ledger.entriesForAccount("cash").reduce((total, entry) => total + entry.amount, 0),
    );
  });
});

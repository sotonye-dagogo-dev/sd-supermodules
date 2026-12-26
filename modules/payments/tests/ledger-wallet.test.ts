import { describe, expect, it } from "vitest";
import { loadConfig } from "@sd-supermodules/shared";
import { CHART_OF_ACCOUNTS, LedgerService, LedgerServiceError } from "../src/ledger-service.js";
import { createMemoryPaymentsStorage } from "../src/repositories.js";

describe("ledger service and wallet operations", () => {
  it("defines the five chart accounts with balanced normal sides", () => {
    expect(CHART_OF_ACCOUNTS.map((account) => account.kind)).toEqual([
      "user_wallet",
      "merchant_wallet",
      "platform_revenue",
      "provider_clearing",
      "escrow_holding",
    ]);
    expect(CHART_OF_ACCOUNTS.find((item) => item.kind === "provider_clearing")).toMatchObject({
      type: "asset",
      normalBalance: "debit",
    });
    expect(CHART_OF_ACCOUNTS.find((item) => item.kind === "user_wallet")).toMatchObject({
      type: "liability",
      normalBalance: "credit",
    });
    expect(CHART_OF_ACCOUNTS.find((item) => item.kind === "platform_revenue")?.type).toBe(
      "revenue",
    );
  });

  it("supports top-up, spend, transfer, withdrawal request, and settlement with idempotency", async () => {
    const storage = createMemoryPaymentsStorage();
    const ledger = new LedgerService({ storage });

    const topUp = await ledger.topUp({
      userId: "user-1",
      amountMinor: 50_000,
      idempotencyKey: "topup-1",
    });
    expect(topUp.balanceMinor).toBe(50_000);
    expect(topUp.transaction.entries).toHaveLength(2);
    const retryTopUp = await ledger.topUp({
      userId: "user-1",
      amountMinor: 50_000,
      idempotencyKey: "topup-1",
    });
    expect(retryTopUp.transaction.id).toBe(topUp.transaction.id);
    expect(ledger.ledger.transactions).toHaveLength(1);
    expect(ledger.walletBalance("user-1")).toBe(50_000);
    expect(ledger.accountBalance(ledger.providerClearingAccountId("NGN"))).toBe(50_000);

    await expect(
      ledger.spend({
        userId: "user-1",
        amountMinor: 1_000,
        idempotencyKey: "topup-1",
      }),
    ).rejects.toMatchObject({ code: "idempotency_conflict" });

    const spend = await ledger.spend({
      userId: "user-1",
      amountMinor: 15_000,
      idempotencyKey: "spend-1",
    });
    expect(spend.balanceMinor).toBe(35_000);
    expect(ledger.accountBalance(ledger.revenueAccountId("NGN"))).toBe(15_000);

    const transfer = await ledger.transfer({
      fromUserId: "user-1",
      toUserId: "user-2",
      amountMinor: 10_000,
      idempotencyKey: "transfer-1",
    });
    expect(transfer.balanceMinor).toBe(25_000);
    expect(ledger.walletBalance("user-2")).toBe(10_000);

    const merchantSpend = await ledger.spend({
      userId: "user-1",
      amountMinor: 5_000,
      merchantId: "merchant-1",
      idempotencyKey: "spend-merchant-1",
    });
    expect(merchantSpend.balanceMinor).toBe(20_000);
    expect(ledger.accountBalance(ledger.merchantAccountId("merchant-1", "NGN"))).toBe(5_000);

    const withdrawal = await ledger.requestWithdrawal({
      userId: "user-1",
      amountMinor: 4_000,
      idempotencyKey: "withdraw-1",
      destination: "0123456789",
    });
    expect(withdrawal.balanceMinor).toBe(16_000);
    expect(withdrawal.withdrawal.status).toBe("pending");
    expect(withdrawal.withdrawal.amountMinor).toBe(4_000);
    expect(withdrawal.withdrawal.destination).toBe("0123456789");
    const storedWithdrawal = await storage.withdrawals.getWithdrawal(withdrawal.withdrawal.id);
    expect(storedWithdrawal?.idempotencyKey).toBe("withdraw-1");
    const retryWithdrawal = await ledger.requestWithdrawal({
      userId: "user-1",
      amountMinor: 4_000,
      idempotencyKey: "withdraw-1",
      destination: "0123456789",
    });
    expect(retryWithdrawal.withdrawal.id).toBe(withdrawal.withdrawal.id);
    expect((await storage.withdrawals.listWithdrawals()).items).toHaveLength(1);

    const settlement = await ledger.settle({
      merchantId: "merchant-1",
      amountMinor: 10_000,
      feeMinor: 500,
      idempotencyKey: "settle-1",
    });
    expect(settlement.balanceMinor).toBe(14_500);
    expect(ledger.accountBalance(ledger.revenueAccountId("NGN"))).toBe(15_500);
  });

  it("denies spending above the balance and leaves the ledger unchanged", async () => {
    const ledger = new LedgerService({ config: loadConfig() });
    await ledger.topUp({ userId: "user-1", amountMinor: 10_000, idempotencyKey: "t1" });
    const before = ledger.ledger.transactions.length;
    await expect(
      ledger.spend({ userId: "user-1", amountMinor: 10_001, idempotencyKey: "s1" }),
    ).rejects.toBeInstanceOf(LedgerServiceError);
    expect(ledger.ledger.transactions).toHaveLength(before);
    expect(ledger.walletBalance("user-1")).toBe(10_000);
  });

  it("keeps currencies in separate accounts", async () => {
    const ledger = new LedgerService();
    await ledger.topUp({
      userId: "user-1",
      amountMinor: 10_000,
      currency: "USD",
      idempotencyKey: "usd-1",
    });
    await ledger.topUp({
      userId: "user-1",
      amountMinor: 20_000,
      currency: "NGN",
      idempotencyKey: "ngn-1",
    });
    expect(ledger.walletBalance("user-1", "USD")).toBe(10_000);
    expect(ledger.walletBalance("user-1", "NGN")).toBe(20_000);
  });

  it("validates amounts, currencies, and idempotency keys", async () => {
    const ledger = new LedgerService();
    await expect(
      ledger.topUp({ userId: "user-1", amountMinor: 100.5, idempotencyKey: "k1" }),
    ).rejects.toMatchObject({ code: "invalid_amount" });
    await expect(
      ledger.topUp({ userId: "user-1", amountMinor: 0, idempotencyKey: "k2" }),
    ).rejects.toMatchObject({ code: "invalid_amount" });
    await expect(
      ledger.topUp({ userId: "user-1", amountMinor: 100, currency: "XXX", idempotencyKey: "k3" }),
    ).rejects.toThrow(/Unknown currency/);
    await expect(
      ledger.topUp({ userId: "user-1", amountMinor: 100, idempotencyKey: "" }),
    ).rejects.toMatchObject({ code: "missing_idempotency_key" });
  });
});

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  createMemoryPaymentsStorage,
  type PaymentRecord,
  type ProcessedWebhookRecord,
  type TransferProofRecord,
  type WithdrawalRequestRecord,
} from "../src/repositories.js";

const root = join(import.meta.dirname, "..");

const payment: PaymentRecord = {
  id: "pay_1",
  provider: "paystack",
  reference: "REF_1",
  amountMinor: 50_000,
  currency: "NGN",
  email: "sample@example.com",
  status: "requires_action",
  method: "provider",
  destination: { kind: "user_wallet", userId: "user-1" },
  createdAt: "2026-12-26T10:00:00.000Z",
  updatedAt: "2026-12-26T10:00:00.000Z",
};

describe("payments storage repositories", () => {
  it("stores payment records by id and provider reference and paginates lists", async () => {
    const storage = createMemoryPaymentsStorage();
    await storage.payments.savePayment(payment);
    await storage.payments.savePayment({
      ...payment,
      id: "pay_2",
      reference: "REF_2",
    });
    await storage.payments.savePayment({
      ...payment,
      id: "pay_3",
      reference: "REF_3",
    });
    const saved = await storage.payments.getPayment("pay_1");
    expect(saved).toEqual(payment);
    (saved as { amountMinor: number }).amountMinor = 1;
    expect((await storage.payments.getPayment("pay_1"))?.amountMinor).toBe(50_000);
    expect(await storage.payments.getPaymentByReference("paystack", "REF_2")).toMatchObject({
      id: "pay_2",
    });
    expect(await storage.payments.getPaymentByReference("monnify", "REF_2")).toBeNull();

    const first = await storage.payments.listPayments({ limit: 2 });
    expect(first.items.map((item) => item.id)).toEqual(["pay_1", "pay_2"]);
    expect(first.nextCursor).toBe("2");
    const second = await storage.payments.listPayments({
      limit: 2,
      cursor: first.nextCursor ?? "",
    });
    expect(second.items.map((item) => item.id)).toEqual(["pay_3"]);
    expect(second.nextCursor).toBeNull();
    await expect(storage.payments.listPayments({ limit: 0 })).rejects.toThrow(
      "limit must be an integer from 1 to 200",
    );
    await expect(storage.payments.listPayments({ cursor: "not-a-cursor" })).rejects.toThrow(
      "cursor must be a non-negative integer string",
    );
  });

  it("guards webhook replay keys with insertIfAbsent", async () => {
    const storage = createMemoryPaymentsStorage();
    const record: ProcessedWebhookRecord = {
      key: "paystack:100001",
      provider: "paystack",
      eventId: "100001",
      eventType: "charge.success",
      reference: "REF_1",
      status: "processing",
      attempts: 1,
      firstAttemptAt: "2026-12-26T10:00:00.000Z",
      lastAttemptAt: "2026-12-26T10:00:00.000Z",
    };
    expect(await storage.webhookLog.insertIfAbsent(record)).toBe(true);
    expect(await storage.webhookLog.insertIfAbsent(record)).toBe(false);
    await storage.webhookLog.save({ ...record, status: "processed" });
    expect((await storage.webhookLog.get(record.key))?.status).toBe("processed");
    expect((await storage.webhookLog.list()).items).toHaveLength(1);
  });

  it("stores wallets, holds, proofs, and withdrawal requests with filters", async () => {
    const storage = createMemoryPaymentsStorage();
    await storage.wallets.saveWallet({
      id: "wal_1",
      accountId: "acct:user_wallet:NGN:user-1",
      kind: "user_wallet",
      currency: "NGN",
      ownerId: "user-1",
      createdAt: "2026-12-26T10:00:00.000Z",
    });
    expect(await storage.wallets.getWallet("wal_1")).toMatchObject({ ownerId: "user-1" });
    expect(await storage.wallets.getWalletByAccount("acct:user_wallet:NGN:user-1")).toMatchObject({
      id: "wal_1",
    });
    expect((await storage.wallets.listWallets()).items).toHaveLength(1);

    await storage.holds.saveHold({
      id: "hold_1",
      userId: "user-1",
      currency: "NGN",
      amountMinor: 10_000,
      capturedMinor: 0,
      releasedMinor: 0,
      status: "active",
      createdAt: "2026-12-26T10:00:00.000Z",
      updatedAt: "2026-12-26T10:00:00.000Z",
    });
    expect((await storage.holds.listHolds("user-1")).items).toHaveLength(1);
    expect((await storage.holds.listHolds("user-2")).items).toHaveLength(0);

    const proof: TransferProofRecord = {
      id: "proof_1",
      orderId: "order-1",
      reference: "PAY-1",
      amountMinor: 250_000,
      currency: "NGN",
      proofReference: "BANK-REF-1",
      status: "PENDING",
      uploadedBy: "user-1",
      createdAt: "2026-12-26T10:00:00.000Z",
      updatedAt: "2026-12-26T10:00:00.000Z",
      history: [{ action: "submitted", at: "2026-12-26T10:00:00.000Z", actorId: "user-1" }],
    };
    await storage.proofs.saveProof(proof);
    expect((await storage.proofs.listProofs("order-1")).items).toHaveLength(1);
    expect((await storage.proofs.listProofs("order-2")).items).toHaveLength(0);

    const withdrawal: WithdrawalRequestRecord = {
      id: "wdr_1",
      userId: "user-1",
      amountMinor: 4_000,
      currency: "NGN",
      status: "pending",
      transactionId: "txn_1",
      idempotencyKey: "withdraw-1",
      createdAt: "2026-12-26T10:00:00.000Z",
      updatedAt: "2026-12-26T10:00:00.000Z",
    };
    await storage.withdrawals.saveWithdrawal(withdrawal);
    expect(await storage.withdrawals.getWithdrawalByIdempotencyKey("withdraw-1")).toEqual(
      withdrawal,
    );
    expect((await storage.withdrawals.listWithdrawals("user-1")).items).toHaveLength(1);
    expect((await storage.withdrawals.listWithdrawals("user-2")).items).toHaveLength(0);
  });

  it("ships SQL and Prisma reference migrations and a Drizzle note", () => {
    const sql = readFileSync(join(root, "migrations", "sql", "001_payments.sql"), "utf8");
    for (const table of [
      "payments",
      "wallets",
      "holds",
      "processed_webhook_events",
      "transfer_proofs",
      "withdrawal_requests",
    ]) {
      expect(sql).toContain(`CREATE TABLE IF NOT EXISTS ${table}`);
    }
    expect(sql).toContain("amount_minor BIGINT NOT NULL");
    expect(sql).toContain("UNIQUE (provider, reference)");
    expect(sql).toContain("idempotency_key TEXT NOT NULL UNIQUE");

    const prisma = readFileSync(join(root, "migrations", "prisma", "schema.prisma"), "utf8");
    for (const model of [
      "Payment",
      "Wallet",
      "Hold",
      "ProcessedWebhookEvent",
      "TransferProof",
      "WithdrawalRequest",
    ]) {
      expect(prisma).toContain(`model ${model}`);
    }
    const docs = readFileSync(join(root, "docs", "migrations.md"), "utf8");
    expect(docs).toContain("Drizzle");
    expect(docs).toContain("Crellab");
  });
});

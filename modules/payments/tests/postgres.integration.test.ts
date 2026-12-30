import { createHmac } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import pg from "pg";
import type { Pool as PgPool } from "pg";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import {
  createEvent,
  createServerConfig,
  loadConfig,
  postLedgerTransaction,
  type StorageAdapter,
} from "@sd-supermodules/shared";
import { runStorageContract } from "@sd-supermodules/shared/contracts";
import { createPostgresPaymentsStorage } from "../src/adapters/postgres/index.js";
import { createWebhookPipeline } from "../src/webhook-pipeline.js";
import { runPaymentsStorageContract } from "../src/contracts/payments-storage-contract.js";
import { EscrowService } from "../src/escrow.js";
import { LedgerService } from "../src/ledger-service.js";
import { reconcileStoredPayments } from "../src/reconciliation.js";
import type { PaymentRecord } from "../src/repositories.js";

const { Pool } = pg;

const databaseUrl = process.env.DATABASE_URL;
const describeDatabase = databaseUrl ? describe : describe.skip;

if (!databaseUrl) {
  console.warn(
    "Postgres integration tests skipped: set DATABASE_URL to run the H2d database tests.",
  );
}

const moduleRoot = join(import.meta.dirname, "..", "..");
const migrationFiles = [
  join(moduleRoot, "shared", "migrations", "sql", "001_init.sql"),
  join(moduleRoot, "payments", "migrations", "sql", "001_payments.sql"),
  join(moduleRoot, "ads", "migrations", "sql", "001_ads.sql"),
  join(moduleRoot, "shared", "migrations", "prisma", "001_ledger_triggers.sql"),
];

async function applyMigrations(pool: PgPool): Promise<void> {
  for (const file of migrationFiles) {
    await pool.query(readFileSync(file, "utf8"));
  }
}

const dataTables = [
  "ledger_accounts",
  "ledger_transactions",
  "ledger_entries",
  "idempotency_keys",
  "wallet_balances",
  "payments",
  "wallets",
  "holds",
  "processed_webhook_events",
  "transfer_proofs",
  "withdrawal_requests",
  "events",
  "ad_slots",
  "ads",
  "ad_events",
  "house_ads",
  "ad_daily_reports",
  "ad_admin_audit",
];

describeDatabase("Postgres reference storage adapter", () => {
  let pool: PgPool;
  let config: ReturnType<typeof createServerConfig>;

  beforeAll(async () => {
    pool = new Pool({ connectionString: databaseUrl, max: 30 });
    await pool.query("DROP SCHEMA IF EXISTS public CASCADE");
    await pool.query("CREATE SCHEMA public");
    await applyMigrations(pool);
    config = createServerConfig({
      database: { connectionString: databaseUrl },
    });
  });

  afterAll(async () => {
    await pool.end();
  });

  beforeEach(async () => {
    await pool.query(`TRUNCATE TABLE ${dataTables.join(", ")} RESTART IDENTITY CASCADE`);
  });

  function createStorage() {
    return createPostgresPaymentsStorage({ config, pool });
  }

  function createSharedView(storage: ReturnType<typeof createStorage>): StorageAdapter {
    return {
      ledger: storage.ledger,
      balances: storage.balances,
      idempotency: storage.idempotency,
      ads: storage.ads,
      events: storage.events,
      withTransaction: (work, options) => storage.withTransaction((tx) => work(tx), options),
    };
  }

  it("applies all migrations to an empty database and reapplies them safely", async () => {
    await applyMigrations(pool);
    const result = await pool.query<{ table_name: string }>(
      `SELECT table_name FROM information_schema.tables
       WHERE table_schema = 'public' ORDER BY table_name`,
    );
    const names = result.rows.map((row) => row.table_name);
    for (const table of dataTables) {
      expect(names).toContain(table);
    }
  });

  it("passes the shared storage contract and the payments storage contract", async () => {
    const storage = createStorage();
    await runStorageContract(createSharedView(storage));
    await runPaymentsStorageContract(storage);
  });

  it("allows exactly ten of fifty parallel spends and never goes below zero", async () => {
    const storage = createStorage();
    const ledger = new LedgerService({ storage });
    await ledger.topUp({
      userId: "spend-user",
      amountMinor: 10_000,
      idempotencyKey: "spend-topup",
    });
    const results = await Promise.allSettled(
      Array.from({ length: 50 }, (_, index) =>
        ledger.spend({
          userId: "spend-user",
          amountMinor: 1_000,
          idempotencyKey: `spend-key-${index}`,
        }),
      ),
    );
    const succeeded = results.filter((result) => result.status === "fulfilled");
    const failed = results.filter((result) => result.status === "rejected");
    expect(succeeded).toHaveLength(10);
    expect(failed).toHaveLength(40);
    const accountId = ledger.walletAccountId("spend-user", "NGN");
    const balance = await storage.balances.get(accountId);
    expect(balance?.balanceMinor).toBe(0);
    expect(balance?.balanceMinor ?? -1).toBeGreaterThanOrEqual(0);
    const entries = await storage.ledger.listEntries(accountId, { limit: 200 });
    let derived = 0;
    for (const entry of entries.items) {
      derived += entry.direction === "credit" ? entry.amount : -entry.amount;
    }
    expect(derived).toBe(0);
  }, 60_000);

  it("posts once for twenty parallel calls with one idempotency key", async () => {
    const storage = createStorage();
    const ledger = new LedgerService({ storage });
    const results = await Promise.all(
      Array.from({ length: 20 }, () =>
        ledger.topUp({
          userId: "idempotent-user",
          amountMinor: 5_000,
          idempotencyKey: "parallel-topup",
        }),
      ),
    );
    expect(new Set(results.map((result) => result.transaction.id)).size).toBe(1);
    const entries = await storage.ledger.listEntries(
      ledger.walletAccountId("idempotent-user", "NGN"),
    );
    expect(entries.items).toHaveLength(1);
    await expect(
      ledger.topUp({
        userId: "idempotent-user",
        amountMinor: 6_000,
        idempotencyKey: "parallel-topup",
      }),
    ).rejects.toMatchObject({ code: "idempotency_conflict" });
  }, 60_000);

  it("processes ten parallel webhook deliveries once", async () => {
    const storage = createStorage();
    const rawBody = readFileSync(
      join(import.meta.dirname, "fixtures", "paystack-charge-success.json"),
      "utf8",
    );
    const secret = "postgres-integration-secret";
    const signature = createHmac("sha512", secret).update(rawBody).digest("hex");
    let calls = 0;
    const pipeline = createWebhookPipeline({
      provider: "paystack",
      secret,
      storage,
      handler: () => {
        calls += 1;
        return { handled: true, result: { accepted: true }, transactionId: "txn_webhook_1" };
      },
    });
    const responses = await Promise.all(
      Array.from({ length: 10 }, () => pipeline.handle({ rawBody, signature })),
    );
    expect(calls).toBe(1);
    expect(responses.every((response) => response.statusCode === 200)).toBe(true);
    const logs = await storage.webhookLog.list();
    expect(logs.items).toHaveLength(1);
    expect(logs.items[0]?.status).toBe("processed");
  }, 60_000);

  it("rolls back a mid-transaction failure without partial entries or balance change", async () => {
    const storage = createStorage();
    const accountId = "acct:user_wallet:NGN:rollback-user";
    await storage.withTransaction(async (tx) => {
      await tx.ledger.ensureAccount?.({
        id: accountId,
        name: "Rollback wallet",
        type: "liability",
        currency: "NGN",
      });
      const locked = await tx.balances.lock(accountId, "NGN", "2026-06-01T00:00:00.000Z");
      await tx.balances.save({
        ...locked,
        balanceMinor: 5_000,
        updatedAt: "2026-06-01T00:00:01.000Z",
      });
    });
    const transaction = postLedgerTransaction({
      id: "rollback-txn",
      postedAt: "2026-06-01T00:00:02.000Z",
      currency: "NGN",
      entries: [
        { id: "rollback-entry-1", accountId, direction: "debit", amount: 1_000 },
        {
          id: "rollback-entry-2",
          accountId: "acct:platform_revenue:NGN:platform",
          direction: "credit",
          amount: 1_000,
        },
      ],
    });
    await expect(
      storage.withTransaction(async (tx) => {
        await tx.balances.save({
          accountId,
          currency: "NGN",
          balanceMinor: 4_000,
          updatedAt: "2026-06-01T00:00:03.000Z",
        });
        await tx.ledger.appendTransaction(transaction);
        await tx.idempotency.insertIfAbsent({
          scope: "rollback",
          key: "rollback-key",
          requestHash: "hash",
          resultReference: transaction.id,
          status: "completed",
          createdAt: "2026-06-01T00:00:03.000Z",
        });
        throw new Error("intentional rollback");
      }),
    ).rejects.toThrow(/intentional rollback/);
    expect((await storage.balances.get(accountId))?.balanceMinor).toBe(5_000);
    expect(await storage.ledger.getTransaction(transaction.id)).toBeNull();
    expect(await storage.idempotency.get("rollback", "rollback-key")).toBeNull();
    expect((await storage.ledger.listEntries(accountId)).items).toHaveLength(0);
  });

  it("blocks updates and deletes on ledger tables", async () => {
    const storage = createStorage();
    const ledger = new LedgerService({ storage });
    const topUp = await ledger.topUp({
      userId: "append-only-user",
      amountMinor: 2_000,
      idempotencyKey: "append-only-topup",
    });
    const entryId = topUp.transaction.entries[0]?.id;
    expect(entryId).toBeDefined();
    await expect(
      pool.query("UPDATE ledger_entries SET amount = amount + 1 WHERE id = $1", [entryId]),
    ).rejects.toThrow(/append-only/);
    await expect(pool.query("DELETE FROM ledger_entries WHERE id = $1", [entryId])).rejects.toThrow(
      /append-only/,
    );
    await expect(
      pool.query("UPDATE ledger_transactions SET memo = 'changed' WHERE id = $1", [
        topUp.transaction.id,
      ]),
    ).rejects.toThrow(/append-only/);
    await expect(
      pool.query("DELETE FROM ledger_transactions WHERE id = $1", [topUp.transaction.id]),
    ).rejects.toThrow(/append-only/);
    expect((await storage.ledger.listEntries()).items.length).toBeGreaterThan(0);
  });

  it("rejects an unbalanced transaction at commit", async () => {
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      await client.query(
        `INSERT INTO ledger_accounts (id, name, type, currency)
         VALUES ('unbalanced-account', 'Unbalanced', 'asset', 'NGN')`,
      );
      await client.query(
        `INSERT INTO ledger_transactions (id, currency, posted_at)
         VALUES ('unbalanced-txn', 'NGN', '2026-06-01T00:00:00.000Z')`,
      );
      await client.query(
        `INSERT INTO ledger_entries
           (id, transaction_id, account_id, direction, amount, currency, posted_at)
         VALUES ('unbalanced-entry', 'unbalanced-txn', 'unbalanced-account', 'debit', 100, 'NGN', '2026-06-01T00:00:00.000Z')`,
      );
      await expect(client.query("COMMIT")).rejects.toThrow(/unbalanced ledger transaction/);
    } finally {
      await client.query("ROLLBACK").catch(() => undefined);
      client.release();
    }
    const result = await pool.query(
      "SELECT id FROM ledger_transactions WHERE id = 'unbalanced-txn'",
    );
    expect(result.rows).toHaveLength(0);
  });

  it("keeps escrow hold, partial release, and refund invariants", async () => {
    const storage = createStorage();
    const config = loadConfig();
    const ledger = new LedgerService({ config, storage });
    const escrow = new EscrowService({ ledger, config, storage });
    await ledger.topUp({
      userId: "escrow-user",
      amountMinor: 100_000,
      idempotencyKey: "escrow-topup",
    });
    const created = await escrow.createHold({
      userId: "escrow-user",
      amountMinor: 30_000,
      idempotencyKey: "escrow-hold",
      reference: "order-1",
    });
    const walletAccount = ledger.walletAccountId("escrow-user", "NGN");
    const escrowAccount = ledger.escrowAccountId(created.hold.id, "NGN");
    expect((await storage.balances.get(walletAccount))?.balanceMinor).toBe(70_000);
    expect(await storage.ledger.getAccountBalance(escrowAccount, "credit")).toBe(30_000);

    const partial = await escrow.releaseHold({
      holdId: created.hold.id,
      amountMinor: 10_000,
      idempotencyKey: "escrow-release-1",
    });
    expect(partial.hold.status).toBe("partially_released");
    expect(partial.hold.releasedMinor).toBe(10_000);
    expect((await storage.balances.get(walletAccount))?.balanceMinor).toBe(80_000);
    expect(await storage.ledger.getAccountBalance(escrowAccount, "credit")).toBe(20_000);
    const retry = await escrow.releaseHold({
      holdId: created.hold.id,
      amountMinor: 10_000,
      idempotencyKey: "escrow-release-1",
    });
    expect(retry.transactionId).toBe(partial.transactionId);
    expect((await storage.balances.get(walletAccount))?.balanceMinor).toBe(80_000);

    const refunded = await escrow.refundHold(created.hold.id, "escrow-refund");
    expect(refunded.hold.status).toBe("released");
    expect(refunded.hold.releasedMinor).toBe(30_000);
    expect((await storage.balances.get(walletAccount))?.balanceMinor).toBe(100_000);
    expect(await storage.ledger.getAccountBalance(escrowAccount, "credit")).toBe(0);
    const hold = await storage.holds.getHold(created.hold.id);
    expect((hold?.capturedMinor ?? 0) + (hold?.releasedMinor ?? 0)).toBeLessThanOrEqual(
      hold?.amountMinor ?? 0,
    );
    await expect(escrow.refundHold(created.hold.id, "escrow-refund-2")).rejects.toMatchObject({
      code: "hold_closed",
    });
  });

  it("reads a consistent reconciliation snapshot", async () => {
    const storage = createStorage();
    const payment: PaymentRecord = {
      id: "recon-payment-1",
      provider: "paystack",
      reference: "RECON-1",
      amountMinor: 5_000,
      currency: "NGN",
      email: "recon@example.com",
      status: "succeeded",
      method: "provider",
      destination: { kind: "user_wallet", userId: "recon-user" },
      createdAt: "2026-06-01T00:00:00.000Z",
      updatedAt: "2026-06-01T00:00:00.000Z",
    };
    await storage.payments.savePayment(payment);

    const snapshot = await storage.withTransaction(
      async (tx) => {
        const first = await tx.payments.getPayment(payment.id);
        await pool.query("UPDATE payments SET amount_minor = 6000 WHERE id = $1", [payment.id]);
        const second = await tx.payments.getPayment(payment.id);
        return { first, second };
      },
      { isolation: "repeatable_read" },
    );
    expect(snapshot.first?.amountMinor).toBe(5_000);
    expect(snapshot.second?.amountMinor).toBe(5_000);

    await pool.query("UPDATE payments SET amount_minor = 5000 WHERE id = $1", [payment.id]);
    const matched = await reconcileStoredPayments(storage, {
      provider: "paystack",
      providerRecords: [
        { reference: "RECON-1", amountMinor: 5_000, currency: "NGN", status: "success" },
      ],
    });
    expect(matched.report.hasMismatch).toBe(false);
    expect(matched.report.matchedCount).toBe(1);

    const mismatched = await reconcileStoredPayments(storage, {
      provider: "paystack",
      providerRecords: [
        { reference: "RECON-1", amountMinor: 4_000, currency: "NGN", status: "success" },
      ],
    });
    expect(mismatched.report.hasMismatch).toBe(true);
    expect(mismatched.report.mismatches.map((item) => item.type)).toContain("amount_mismatch");
  });

  it("ignores duplicate ad event dedupe keys under parallel calls", async () => {
    const storage = createStorage();
    await storage.ads.saveAd({
      id: "dedupe-ad-1",
      slotId: "feed_post",
      provider: "house",
      status: "active",
      startsAt: "2026-01-01T00:00:00.000Z",
      endsAt: "2027-01-01T00:00:00.000Z",
    });
    const events = await Promise.all(
      Array.from({ length: 10 }, (_, index) =>
        storage.ads.appendEvent({
          id: `dedupe-event-${index}`,
          adId: "dedupe-ad-1",
          slotId: "feed_post",
          type: "impression",
          occurredAt: "2026-06-01T00:00:00.000Z",
          dedupeKey: "dedupe-key-1",
        }),
      ),
    );
    expect(new Set(events.map((event) => event.id)).size).toBe(1);
    const listed = await storage.ads.listEvents("dedupe-ad-1");
    expect(listed.items).toHaveLength(1);
  });

  it("stores events through the shared events repository", async () => {
    const storage = createStorage();
    const event = createEvent(
      "payment.succeeded",
      {
        paymentId: "event-payment-1",
        provider: "paystack",
        reference: "EVENT-1",
        amount: 5_000,
        currency: "NGN",
      },
      { id: "event-1", occurredAt: "2026-06-01T00:00:00.000Z" },
    );
    await storage.events.append(event);
    const page = await storage.events.list({ limit: 10 });
    expect(page.items).toHaveLength(1);
    expect(page.items[0]?.id).toBe("event-1");
  });
});

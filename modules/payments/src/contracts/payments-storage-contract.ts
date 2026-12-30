import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { LedgerService } from "../ledger-service.js";
import type { PaymentRecord, PaymentsStorageAdapter } from "../repositories.js";

/**
 * Contract suite for every payments storage adapter.
 * It checks transaction rollback, idempotency races, concurrent spend,
 * webhook replay keys, and ad event dedupe.
 */
export async function runPaymentsStorageContract(storage: PaymentsStorageAdapter): Promise<void> {
  const suffix = randomUUID();
  const payment: PaymentRecord = {
    id: `contract-payment-${suffix}`,
    provider: "paystack",
    reference: `contract-ref-${suffix}`,
    amountMinor: 5000,
    currency: "NGN",
    email: "contract@example.com",
    status: "requires_action",
    method: "provider",
    destination: { kind: "user_wallet", userId: `contract-user-${suffix}` },
    createdAt: "2026-06-01T00:00:00.000Z",
    updatedAt: "2026-06-01T00:00:00.000Z",
  };

  await assert.rejects(
    () =>
      storage.withTransaction(async (tx) => {
        await tx.payments.savePayment(payment);
        await tx.idempotency.insertIfAbsent({
          scope: "payments-contract",
          key: `rollback-${suffix}`,
          requestHash: "hash",
          resultReference: null,
          status: "pending",
          createdAt: "2026-06-01T00:00:00.000Z",
        });
        throw new Error("payments contract rollback");
      }),
    /payments contract rollback/,
  );
  assert.equal(
    await storage.payments.getPayment(payment.id),
    null,
    "rolled-back payment must not persist",
  );
  assert.equal(
    await storage.idempotency.get("payments-contract", `rollback-${suffix}`),
    null,
    "rolled-back idempotency key must not persist",
  );

  const raceResults = await Promise.all(
    Array.from({ length: 10 }, (_, index) =>
      storage.withTransaction((tx) =>
        tx.idempotency.insertIfAbsent({
          scope: "payments-contract-race",
          key: suffix,
          requestHash: `hash-${index}`,
          resultReference: null,
          status: "pending",
          createdAt: "2026-06-01T00:00:00.000Z",
        }),
      ),
    ),
  );
  assert.equal(
    raceResults.filter(Boolean).length,
    1,
    "one idempotency key must insert once under parallel calls",
  );

  const ledger = new LedgerService({ storage });
  const userId = `contract-wallet-${suffix}`;
  const topUp = await ledger.topUp({
    userId,
    amountMinor: 10_000,
    idempotencyKey: `topup-${suffix}`,
  });
  assert.equal(topUp.balanceMinor, 10_000, "top-up must credit the wallet");

  const concurrentSpends = await Promise.allSettled(
    Array.from({ length: 50 }, (_, index) =>
      ledger.spend({
        userId,
        amountMinor: 1_000,
        idempotencyKey: `spend-${suffix}-${index}`,
      }),
    ),
  );
  const succeeded = concurrentSpends.filter((result) => result.status === "fulfilled");
  const failed = concurrentSpends.filter((result) => result.status === "rejected");
  assert.equal(succeeded.length, 10, "exactly ten concurrent spends must succeed");
  assert.equal(failed.length, 40, "remaining concurrent spends must fail");
  for (const result of failed) {
    if (result.status === "rejected") {
      const reason = result.reason as { code?: string };
      assert.equal(reason.code, "insufficient_funds", "failed spend must report funds error");
    }
  }
  const walletAccount = ledger.walletAccountId(userId, "NGN");
  const walletEntries = await storage.ledger.listEntries(walletAccount, { limit: 200 });
  let walletBalance = 0;
  for (const entry of walletEntries.items) {
    walletBalance += entry.direction === "credit" ? entry.amount : -entry.amount;
  }
  assert.equal(walletBalance, 0, "wallet balance must never go below zero");

  const repeatKey = `repeat-${suffix}`;
  const repeatedTopUps = await Promise.all(
    Array.from({ length: 20 }, () =>
      ledger.topUp({
        userId: `contract-repeat-${suffix}`,
        amountMinor: 2_000,
        idempotencyKey: repeatKey,
      }),
    ),
  );
  assert.equal(
    new Set(repeatedTopUps.map((result) => result.transaction.id)).size,
    1,
    "parallel calls with one key must return one transaction",
  );
  const repeatEntries = await storage.ledger.listEntries(
    ledger.walletAccountId(`contract-repeat-${suffix}`, "NGN"),
  );
  assert.equal(repeatEntries.items.length, 1, "parallel calls with one key must post once");
  await assert.rejects(
    () =>
      ledger.topUp({
        userId: `contract-repeat-${suffix}`,
        amountMinor: 3_000,
        idempotencyKey: repeatKey,
      }),
    (error: unknown) =>
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      (error as { code?: string }).code === "idempotency_conflict",
    "same key with a different request must conflict",
  );

  const eventId = `contract-event-${suffix}`;
  const eventKey = `paystack:${eventId}`;
  const replayResults = await Promise.all(
    Array.from({ length: 10 }, () =>
      storage.withTransaction((tx) =>
        tx.webhookLog.insertIfAbsent({
          key: eventKey,
          provider: "paystack",
          eventId,
          eventType: "charge.success",
          reference: payment.reference,
          status: "processing",
          attempts: 1,
          firstAttemptAt: "2026-06-01T00:00:00.000Z",
          lastAttemptAt: "2026-06-01T00:00:00.000Z",
        }),
      ),
    ),
  );
  assert.equal(
    replayResults.filter(Boolean).length,
    1,
    "one webhook event must be inserted once under parallel deliveries",
  );

  const adId = `contract-ad-${suffix}`;
  await storage.ads.saveAd({
    id: adId,
    slotId: "feed_post",
    provider: "house",
    status: "active",
    startsAt: "2026-01-01T00:00:00.000Z",
    endsAt: "2027-01-01T00:00:00.000Z",
  });
  const dedupeKey = `contract-ad-dedupe-${suffix}`;
  const adsResults = await Promise.all(
    Array.from({ length: 10 }, (_, index) =>
      storage.ads.appendEvent({
        id: `contract-ad-event-${suffix}-${index}`,
        adId,
        slotId: "feed_post",
        type: "impression",
        occurredAt: "2026-06-01T00:00:00.000Z",
        dedupeKey,
      }),
    ),
  );
  assert.equal(
    new Set(adsResults.map((event) => event.id)).size,
    1,
    "parallel ad events with one dedupe key must store one event",
  );
}

import assert from "node:assert/strict";
import { createEvent } from "../events/events.js";
import { postLedgerTransaction } from "../ledger/ledger.js";
import type { StorageAdapter } from "../storage/interfaces.js";

/**
 * Contract suite every storage adapter must pass.
 * The memory adapter and the Postgres adapter must both pass this suite.
 */
export async function runStorageContract(storage: StorageAdapter): Promise<void> {
  const transaction = postLedgerTransaction({
    id: "contract-txn-1",
    postedAt: "2026-01-01T00:00:00.000Z",
    currency: "NGN",
    entries: [
      { id: "contract-entry-1", accountId: "cash", direction: "debit", amount: 5000 },
      { id: "contract-entry-2", accountId: "revenue", direction: "credit", amount: 5000 },
    ],
  });

  await storage.ledger.appendTransaction(transaction);
  const storedTransaction = await storage.ledger.getTransaction(transaction.id);
  assert.equal(storedTransaction?.id, transaction.id, "ledger transaction must round-trip");
  const entries = await storage.ledger.listEntries("cash");
  assert.equal(entries.items.length, 1, "ledger entries must be filterable by account");
  assert.equal(entries.items[0]?.amount, 5000, "ledger entry amount must round-trip");
  assert.equal(
    await storage.ledger.getAccountBalance("revenue", "credit"),
    5000,
    "ledger account balance must be derivable from entries",
  );

  await assert.rejects(
    () => storage.ledger.appendTransaction(transaction),
    /duplicate transaction id/,
    "ledger append must reject duplicate transactions",
  );

  const ad = await storage.ads.saveAd({
    id: "contract-ad-1",
    slotId: "feed_post",
    provider: "house",
    status: "active",
    startsAt: "2026-01-01T00:00:00.000Z",
    endsAt: "2027-01-01T00:00:00.000Z",
  });
  assert.equal((await storage.ads.getAd(ad.id))?.slotId, "feed_post", "ad must round-trip");
  const active = await storage.ads.listActiveAds("feed_post", "2026-06-01T00:00:00.000Z");
  assert.equal(active.items.length, 1, "active ad query must return matching ads");

  await storage.ads.appendEvent({
    id: "contract-ad-event-1",
    adId: ad.id,
    slotId: ad.slotId,
    type: "impression",
    occurredAt: "2026-06-01T00:00:00.000Z",
    dedupeKey: "contract-dedupe-1",
  });
  const duplicateAdEvent = await storage.ads.appendEvent({
    id: "contract-ad-event-2",
    adId: ad.id,
    slotId: ad.slotId,
    type: "impression",
    occurredAt: "2026-06-01T00:00:01.000Z",
    dedupeKey: "contract-dedupe-1",
  });
  assert.equal(
    duplicateAdEvent.id,
    "contract-ad-event-1",
    "duplicate ad dedupe keys must be ignored",
  );
  const adEvents = await storage.ads.listEvents(ad.id);
  assert.equal(adEvents.items.length, 1, "ad events must be listable by ad");

  const event = createEvent(
    "payment.succeeded",
    {
      paymentId: "contract-payment-1",
      provider: "fake",
      reference: "contract-ref-1",
      amount: 5000,
      currency: "NGN",
    },
    { id: "contract-event-1", occurredAt: "2026-06-01T00:00:00.000Z" },
  );
  await storage.events.append(event);
  const page = await storage.events.list({ limit: 1 });
  assert.equal(page.items.length, 1, "events must be listable with pagination");
  assert.equal(page.nextCursor, null, "single page must have no next cursor");

  const balance = await storage.withTransaction(async (tx) => {
    await tx.ledger.ensureAccount?.({
      id: "contract-wallet",
      name: "Contract wallet",
      type: "liability",
      currency: "NGN",
    });
    const locked = await tx.balances.lock("contract-wallet", "NGN", "2026-06-01T00:00:00.000Z");
    await tx.balances.save({
      ...locked,
      balanceMinor: 100,
      updatedAt: "2026-06-01T00:00:01.000Z",
    });
    const inserted = await tx.idempotency.insertIfAbsent({
      scope: "contract",
      key: "tx-key",
      requestHash: "hash-1",
      resultReference: null,
      status: "pending",
      createdAt: "2026-06-01T00:00:00.000Z",
    });
    assert.equal(inserted, true, "idempotency key must insert once");
    return 100;
  });
  assert.equal(balance, 100, "transaction callback result must resolve");
  assert.equal(
    (await storage.balances.get("contract-wallet"))?.balanceMinor,
    100,
    "committed balance must persist",
  );
  assert.equal(
    (await storage.idempotency.get("contract", "tx-key"))?.requestHash,
    "hash-1",
    "committed idempotency key must persist",
  );

  await assert.rejects(
    () =>
      storage.withTransaction(async (tx) => {
        await tx.balances.save({
          accountId: "contract-wallet",
          currency: "NGN",
          balanceMinor: 999,
          updatedAt: "2026-06-01T00:00:02.000Z",
        });
        await tx.idempotency.insertIfAbsent({
          scope: "contract",
          key: "rolled-back-key",
          requestHash: "hash-2",
          resultReference: null,
          status: "pending",
          createdAt: "2026-06-01T00:00:02.000Z",
        });
        throw new Error("contract rollback");
      }),
    /contract rollback/,
  );
  assert.equal(
    (await storage.balances.get("contract-wallet"))?.balanceMinor,
    100,
    "rolled-back balance change must not persist",
  );
  assert.equal(
    await storage.idempotency.get("contract", "rolled-back-key"),
    null,
    "rolled-back idempotency key must not persist",
  );

  const raceResults = await Promise.all(
    Array.from({ length: 10 }, (_, index) =>
      storage.withTransaction((tx) =>
        tx.idempotency.insertIfAbsent({
          scope: "contract-race",
          key: "same-key",
          requestHash: `hash-${index}`,
          resultReference: null,
          status: "pending",
          createdAt: "2026-06-01T00:00:03.000Z",
        }),
      ),
    ),
  );
  assert.equal(
    raceResults.filter(Boolean).length,
    1,
    "parallel idempotency inserts with one key must let one caller win",
  );
  const raceAdEvents = await Promise.all(
    Array.from({ length: 10 }, (_, index) =>
      storage.ads.appendEvent({
        id: `contract-race-ad-event-${index}`,
        adId: ad.id,
        slotId: ad.slotId,
        type: "click",
        occurredAt: "2026-06-01T00:00:02.000Z",
        dedupeKey: "contract-race-dedupe",
      }),
    ),
  );
  assert.equal(
    new Set(raceAdEvents.map((event) => event.id)).size,
    1,
    "parallel ad events with one dedupe key must store one event",
  );
}

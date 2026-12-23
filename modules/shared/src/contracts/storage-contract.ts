import assert from "node:assert/strict";
import { createEvent } from "../events/events.js";
import { postLedgerTransaction } from "../ledger/ledger.js";
import type { StorageAdapter } from "../storage/interfaces.js";

/**
 * Contract suite every storage adapter must pass.
 * The Node memory adapter is the first passing implementation.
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

  await assert.rejects(
    () => storage.ledger.appendTransaction(transaction),
    /duplicate transaction id/,
    "ledger append must reject duplicate transactions",
  );

  const ad = await storage.ads.saveAd({
    id: "contract-ad-1",
    slotId: "feed-top",
    provider: "house",
    status: "active",
    startsAt: "2026-01-01T00:00:00.000Z",
    endsAt: "2027-01-01T00:00:00.000Z",
  });
  assert.equal((await storage.ads.getAd(ad.id))?.slotId, "feed-top", "ad must round-trip");
  const active = await storage.ads.listActiveAds("feed-top", "2026-06-01T00:00:00.000Z");
  assert.equal(active.items.length, 1, "active ad query must return matching ads");

  await storage.ads.appendEvent({
    id: "contract-ad-event-1",
    adId: ad.id,
    slotId: ad.slotId,
    type: "impression",
    occurredAt: "2026-06-01T00:00:00.000Z",
  });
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
}

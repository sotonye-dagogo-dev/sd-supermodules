import { describe, expect, it } from "vitest";
import { createEvent, EVENT_NAMES, validateEvent } from "../src/index.js";

const createdAt = "2026-12-23T10:00:00.000Z";

describe("event contract", () => {
  it("defines all required event names", () => {
    expect([...EVENT_NAMES]).toEqual([
      "ad.impression",
      "ad.click",
      "payment.succeeded",
      "payment.failed",
      "ledger.entry.posted",
    ]);
  });

  it("creates and validates each event schema", () => {
    const events = [
      createEvent(
        "ad.impression",
        { adId: "ad-1", slotId: "slot-1", placement: "feed", provider: "house" },
        { id: "evt-1", occurredAt: createdAt, source: "ads" },
      ),
      createEvent(
        "ad.click",
        { adId: "ad-1", slotId: "slot-1", placement: "feed", provider: "house" },
        { id: "evt-2", occurredAt: createdAt, source: "ads" },
      ),
      createEvent(
        "payment.succeeded",
        {
          paymentId: "pay-1",
          provider: "paystack",
          reference: "ref-1",
          amount: 10000,
          currency: "NGN",
        },
        { id: "evt-3", occurredAt: createdAt, source: "payments" },
      ),
      createEvent(
        "payment.failed",
        {
          paymentId: "pay-2",
          provider: "paystack",
          reference: "ref-2",
          amount: 10000,
          currency: "NGN",
          reason: "declined",
        },
        { id: "evt-4", occurredAt: createdAt, source: "payments" },
      ),
      createEvent(
        "ledger.entry.posted",
        {
          transactionId: "txn-1",
          entryId: "entry-1",
          accountId: "cash",
          direction: "debit",
          amount: 10000,
          currency: "NGN",
        },
        { id: "evt-5", occurredAt: createdAt, source: "ledger" },
      ),
    ];
    for (const event of events) {
      expect(event.version).toBe(1);
      expect(validateEvent(event)).toEqual({ valid: true, errors: [] });
    }
  });

  it("rejects an unknown version, bad amount, and missing field", () => {
    const event = createEvent(
      "payment.succeeded",
      {
        paymentId: "pay-1",
        provider: "paystack",
        reference: "ref-1",
        amount: 10000,
        currency: "NGN",
      },
      { id: "evt-1", occurredAt: createdAt },
    );
    const wrongVersion = { ...event, version: 2 };
    const wrongAmount = { ...event, payload: { ...event.payload, amount: 10.5 } };
    const missingProvider = { ...event, payload: { ...event.payload, provider: undefined } };

    expect(validateEvent(wrongVersion).valid).toBe(false);
    expect(validateEvent(wrongAmount).errors).toContain(
      "payload.amount: expected non-negative integer",
    );
    expect(validateEvent(missingProvider).errors).toContain(
      "payload.provider: required field is missing",
    );
  });

  it("throws when createEvent gets an invalid payload", () => {
    expect(() =>
      createEvent("payment.failed", {
        paymentId: "",
        provider: "paystack",
        reference: "ref-1",
        amount: 10000,
        currency: "NGN",
      }),
    ).toThrow(/Invalid event payment.failed/);
  });
});

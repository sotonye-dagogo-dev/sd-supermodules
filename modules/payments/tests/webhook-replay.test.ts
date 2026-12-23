import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  assertSanitizedPayload,
  createWebhookReplayGuard,
  parseMonnifyWebhook,
  parsePaystackWebhook,
  replayWebhooks,
  WebhookPayloadError,
} from "../src/webhook.js";

function fixture(name: string): unknown {
  const path = join(import.meta.dirname, "fixtures", name);
  return JSON.parse(readFileSync(path, "utf8"));
}

describe("webhook replay fixtures", () => {
  it("normalizes a sanitized Paystack charge.success payload", () => {
    const event = parsePaystackWebhook(fixture("paystack-charge-success.json"));
    expect(event).toEqual({
      provider: "paystack",
      eventId: "100001",
      eventType: "charge.success",
      reference: "SAMPLE_REF_001",
      amount: 500000,
      currency: "NGN",
      status: "success",
    });
  });

  it("normalizes transfer and dedicated account payload shapes", () => {
    const transfer = parsePaystackWebhook(fixture("paystack-transfer-success.json"));
    expect(transfer?.eventType).toBe("transfer.success");
    expect(transfer?.reference).toBe("SAMPLE_TRANSFER_001");
    expect(transfer?.amount).toBe(250000);

    const account = parsePaystackWebhook(fixture("paystack-dedicated-account-assign.json"));
    expect(account?.eventType).toBe("dedicatedaccount.assign.success");
    expect(account?.reference).toBe("SAMPLE_ACCOUNT_REF_001");
  });

  it("normalizes a sanitized Monnify transaction payload and converts to minor units", () => {
    const event = parseMonnifyWebhook(fixture("monnify-successful-transaction.json"));
    expect(event?.provider).toBe("monnify");
    expect(event?.amount).toBe(500050);
    expect(event?.currency).toBe("NGN");
  });

  it("replays the same payload once and treats the second copy as a duplicate", () => {
    const payload = fixture("paystack-charge-success.json");
    const outcome = replayWebhooks("paystack", [payload, payload]);
    expect(outcome.events).toHaveLength(1);
    expect(outcome.duplicates).toBe(1);
    expect(outcome.ignored).toBe(0);
  });

  it("replays mixed valid, duplicate, and unknown events", () => {
    const charge = fixture("paystack-charge-success.json");
    const transfer = fixture("paystack-transfer-success.json");
    const outcome = replayWebhooks("paystack", [
      charge,
      transfer,
      transfer,
      { event: "subscription.create", data: {} },
    ]);
    expect(outcome.events.map((event) => event.eventType)).toEqual([
      "charge.success",
      "transfer.success",
    ]);
    expect(outcome.duplicates).toBe(1);
    expect(outcome.ignored).toBe(1);
  });

  it("rejects duplicate keys through the standalone guard", () => {
    const guard = createWebhookReplayGuard();
    expect(guard.accept({ provider: "paystack", eventId: "1" })).toBe("accepted");
    expect(guard.accept({ provider: "paystack", eventId: "1" })).toBe("duplicate");
    expect(guard.accept({ provider: "monnify", eventId: "1" })).toBe("accepted");
    expect(guard.seenCount).toBe(2);
  });

  it("rejects malformed payloads with a field path", () => {
    expect(() => parsePaystackWebhook({ event: "charge.success", data: {} })).toThrow(
      /payload\.data\.reference/,
    );
    expect(() => assertSanitizedPayload({ key: ["sk", "live", "example"].join("_") })).toThrow(
      WebhookPayloadError,
    );
  });
});

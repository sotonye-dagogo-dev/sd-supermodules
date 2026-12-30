import { createHmac } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  createWebhookPipeline,
  nextRetryDelayMs,
  readRawWebhookBody,
  verifyWebhookSignature,
  type WebhookPipelineResponse,
} from "../src/webhook-pipeline.js";
import { createMemoryPaymentsStorage } from "../src/repositories.js";

const secret = "example-webhook-secret";

function fixture(name: string): string {
  return readFileSync(join(import.meta.dirname, "fixtures", name), "utf8");
}

function signPaystack(rawBody: string, key = secret): string {
  return createHmac("sha512", key).update(rawBody).digest("hex");
}

function signMonnify(rawBody: string, key = secret): string {
  return createHmac("sha512", key).update(rawBody).digest("hex");
}

describe("webhook pipeline", () => {
  it("reads raw bodies from text, bytes, array buffers, and request-like objects", async () => {
    const text = '{"ok":true}';
    const bytes = new TextEncoder().encode(text);
    expect(await readRawWebhookBody(text)).toBe(text);
    expect(await readRawWebhookBody(bytes)).toBe(text);
    expect(await readRawWebhookBody(bytes.buffer)).toBe(text);
    const request = new Request("http://localhost/hook", { method: "POST", body: text });
    expect(await readRawWebhookBody(request)).toBe(text);
    await expect(readRawWebhookBody({} as never)).rejects.toThrow("Unsupported webhook body");
  });

  it("verifies both provider signatures on the raw body", () => {
    const raw = fixture("paystack-charge-success.json");
    expect(verifyWebhookSignature("paystack", raw, signPaystack(raw), secret)).toBe(true);
    expect(verifyWebhookSignature("paystack", raw, "bad", secret)).toBe(false);
    const monnifyRaw = fixture("monnify-successful-transaction.json");
    expect(verifyWebhookSignature("monnify", monnifyRaw, signMonnify(monnifyRaw), secret)).toBe(
      true,
    );
    expect(
      verifyWebhookSignature(
        "monnify",
        monnifyRaw,
        signMonnify(monnifyRaw, "wrong-secret"),
        secret,
      ),
    ).toBe(false);
  });

  it("rejects bad signatures before parsing and writes no log", async () => {
    const storage = createMemoryPaymentsStorage();
    let calls = 0;
    const pipeline = createWebhookPipeline({
      provider: "paystack",
      secret,
      storage,
      handler: () => {
        calls += 1;
        return { handled: true };
      },
    });
    const raw = fixture("paystack-charge-success.json");
    const response = await pipeline.handle({ rawBody: raw, signature: "bad-signature" });
    expect(response.statusCode).toBe(401);
    expect(response.body.status).toBe("invalid-signature");
    expect(calls).toBe(0);
    expect((await storage.webhookLog.list()).items).toHaveLength(0);
  });

  it("rejects malformed JSON and malformed payloads with 400", async () => {
    const storage = createMemoryPaymentsStorage();
    const pipeline = createWebhookPipeline({ provider: "paystack", secret, storage });
    const badJson = "{not json";
    const badJsonResponse = await pipeline.handle({
      rawBody: badJson,
      signature: signPaystack(badJson),
    });
    expect(badJsonResponse.statusCode).toBe(400);
    expect(badJsonResponse.body.status).toBe("invalid-payload");

    const badShape = JSON.stringify({ event: "charge.success", data: {} });
    const badShapeResponse = await pipeline.handle({
      rawBody: badShape,
      signature: signPaystack(badShape),
    });
    expect(badShapeResponse.statusCode).toBe(400);
    expect(badShapeResponse.body.error).toMatch(/payload\.data\.reference/);
  });

  it("verifies, parses, routes, runs the transaction, and records the result", async () => {
    const storage = createMemoryPaymentsStorage();
    const raw = fixture("paystack-charge-success.json");
    const seen: string[] = [];
    const pipeline = createWebhookPipeline({
      provider: "paystack",
      secret,
      storage,
      routes: {
        "charge.success": (event) => {
          seen.push(event.reference);
          return {
            handled: true,
            transactionId: "txn_1",
            result: { amountMinor: event.amount },
          };
        },
      },
    });
    const response = await pipeline.handle({
      rawBody: new TextEncoder().encode(raw),
      signature: signPaystack(raw),
    });
    expect(response.statusCode).toBe(200);
    expect(response.body.status).toBe("processed");
    expect(response.body.transactionId).toBe("txn_1");
    expect(seen).toEqual(["SAMPLE_REF_001"]);
    const log = await storage.webhookLog.get("paystack:100001");
    expect(log?.status).toBe("processed");
    expect(log?.attempts).toBe(1);
    expect(log?.result).toMatchObject({
      handled: true,
      transactionId: "txn_1",
      amountMinor: 500000,
    });
    expect(log?.completedAt).toBeDefined();
  });

  it("accepts Monnify webhook signatures and converts amounts to minor units", async () => {
    const storage = createMemoryPaymentsStorage();
    const raw = fixture("monnify-successful-transaction.json");
    const pipeline = createWebhookPipeline({
      provider: "monnify",
      secret,
      storage,
      handler: (event) => ({
        handled: true,
        result: { amountMinor: event.amount, currency: event.currency },
      }),
    });
    const response = await pipeline.handle({ rawBody: raw, signature: signMonnify(raw) });
    expect(response.statusCode).toBe(200);
    const log = await storage.webhookLog.get("monnify:SAMPLE_MONNIFY_REF_001");
    expect(log?.result).toMatchObject({ amountMinor: 500050, currency: "NGN" });
  });

  it("handles the failed charge fixture and ignores unknown events", async () => {
    const storage = createMemoryPaymentsStorage();
    const raw = fixture("paystack-charge-failed.json");
    const pipeline = createWebhookPipeline({
      provider: "paystack",
      secret,
      storage,
      handler: (event) => ({
        handled: true,
        result: { status: event.status, eventType: event.eventType },
      }),
    });
    const failed = await pipeline.handle({ rawBody: raw, signature: signPaystack(raw) });
    expect(failed.statusCode).toBe(200);
    const failedLog = await storage.webhookLog.get("paystack:100002");
    expect(failedLog?.eventType).toBe("charge.failed");
    expect(failedLog?.result).toMatchObject({ status: "failed" });

    const unknown = JSON.stringify({ event: "subscription.create", data: {} });
    const ignored = await pipeline.handle({ rawBody: unknown, signature: signPaystack(unknown) });
    expect(ignored.statusCode).toBe(200);
    expect(ignored.body.status).toBe("ignored");
    const logs = await storage.webhookLog.list();
    expect(logs.items.some((item) => item.status === "ignored")).toBe(true);
  });

  it("drops duplicate replays and runs the handler once", async () => {
    const storage = createMemoryPaymentsStorage();
    const raw = fixture("paystack-charge-success.json");
    let calls = 0;
    const pipeline = createWebhookPipeline({
      provider: "paystack",
      secret,
      storage,
      handler: () => {
        calls += 1;
        return { handled: true, transactionId: "txn_once" };
      },
    });
    const signature = signPaystack(raw);
    const first = await pipeline.handle({ rawBody: raw, signature });
    const second = await pipeline.handle({ rawBody: raw, signature });
    expect(first.statusCode).toBe(200);
    expect(first.body.status).toBe("processed");
    expect(second.statusCode).toBe(200);
    expect(second.body.status).toBe("duplicate");
    expect(second.body.transactionId).toBe("txn_once");
    expect(calls).toBe(1);
    const log = await storage.webhookLog.get("paystack:100001");
    expect(log?.attempts).toBe(1);
    expect((await storage.webhookLog.list()).items).toHaveLength(1);
  });

  it("uses retry backoff after a failed handler and succeeds on a due retry", async () => {
    let nowMs = Date.parse("2026-12-26T10:00:00.000Z");
    const storage = createMemoryPaymentsStorage();
    const raw = fixture("paystack-charge-success.json");
    let calls = 0;
    const pipeline = createWebhookPipeline({
      provider: "paystack",
      secret,
      storage,
      now: () => new Date(nowMs),
      baseDelayMs: 1_000,
      maxAttempts: 3,
      handler: () => {
        calls += 1;
        if (calls === 1) {
          const error = new Error("temporary ledger failure");
          (error as Error & { code?: string }).code = "temporary_error";
          throw error;
        }
        return { handled: true, transactionId: "txn_after_retry" };
      },
    });
    const signature = signPaystack(raw);
    const first = await pipeline.handle({ rawBody: raw, signature });
    expect(first.statusCode).toBe(503);
    expect(first.body.status).toBe("retry");
    expect(first.body.retryAfterMs).toBe(1_000);
    expect(first.body.attempts).toBe(1);
    const failedLog = await storage.webhookLog.get("paystack:100001");
    expect(failedLog?.status).toBe("failed");
    expect(failedLog?.nextRetryAt).toBe("2026-12-26T10:00:01.000Z");
    expect(failedLog?.lastErrorCode).toBe("temporary_error");

    const early = await pipeline.handle({ rawBody: raw, signature });
    expect(early.statusCode).toBe(503);
    expect(early.body.status).toBe("retry");
    expect(early.body.retryAfterMs).toBe(1_000);
    expect(calls).toBe(1);

    nowMs += 1_000;
    const retry = await pipeline.handle({ rawBody: raw, signature });
    expect(retry.statusCode).toBe(200);
    expect(retry.body.status).toBe("processed");
    expect(retry.body.attempts).toBeUndefined();
    expect(retry.body.transactionId).toBe("txn_after_retry");
    expect(calls).toBe(2);
    const finalLog = await storage.webhookLog.get("paystack:100001");
    expect(finalLog?.status).toBe("processed");
    expect(finalLog?.attempts).toBe(2);
    expect(finalLog?.nextRetryAt).toBeUndefined();
    expect(finalLog?.lastErrorCode).toBeUndefined();
  });

  it("returns failed after the configured max attempts", async () => {
    let nowMs = Date.parse("2026-12-26T10:00:00.000Z");
    const storage = createMemoryPaymentsStorage();
    const raw = fixture("paystack-charge-success.json");
    const signature = signPaystack(raw);
    const pipeline = createWebhookPipeline({
      provider: "paystack",
      secret,
      storage,
      now: () => new Date(nowMs),
      baseDelayMs: 1_000,
      maxAttempts: 2,
      handler: () => {
        throw new Error("still failing");
      },
    });
    await pipeline.handle({ rawBody: raw, signature });
    nowMs += 1_000;
    const second = await pipeline.handle({ rawBody: raw, signature });
    expect(second.statusCode).toBe(503);
    expect(second.body.attempts).toBe(2);
    nowMs += 2_000;
    const exhausted = await pipeline.handle({ rawBody: raw, signature });
    expect(exhausted.statusCode).toBe(500);
    expect(exhausted.body.status).toBe("failed");
  });

  it("computes capped exponential retry delays", () => {
    expect(nextRetryDelayMs(1)).toBe(1_000);
    expect(nextRetryDelayMs(2)).toBe(2_000);
    expect(nextRetryDelayMs(3)).toBe(4_000);
    expect(nextRetryDelayMs(20)).toBe(300_000);
    expect(nextRetryDelayMs(2, 500, 1_500)).toBe(1_000);
  });

  it("ignores known events when no route matches", async () => {
    const storage = createMemoryPaymentsStorage();
    const raw = fixture("paystack-charge-success.json");
    const pipeline = createWebhookPipeline({ provider: "paystack", secret, storage });
    const response = await pipeline.handle({ rawBody: raw, signature: signPaystack(raw) });
    expect(response.statusCode).toBe(200);
    expect((response as WebhookPipelineResponse).body.status).toBe("ignored");
  });
});

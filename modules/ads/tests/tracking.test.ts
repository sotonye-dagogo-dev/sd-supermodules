import { describe, expect, it } from "vitest";
import { createEvent, loadConfig } from "@sd-supermodules/shared";
import {
  clickDedupeKey,
  createAdEventBatcher,
  createClickEvent,
  createImpressionEvent,
  createTrackedClick,
  createViewabilityTracker,
  impressionDedupeKey,
} from "../src/index.js";
import { createCandidate } from "./helpers.js";

describe("ads tracking", () => {
  it("uses configured viewability and emits one impression per ad per page view", () => {
    const config = loadConfig({
      ads: { tracking: { viewabilityPercent: 50, viewabilityMs: 1000 } },
    }).ads;
    const ad = createCandidate();
    const tracker = createViewabilityTracker({ config: config.tracking });
    expect(impressionDedupeKey("page-1", ad.id)).toBe("impression:page-1:ad-1");

    expect(
      tracker.observe({ ad, ratio: 0.6, atMs: 0, pageViewId: "page-1", viewerId: "v-1" }),
    ).toBeNull();
    expect(tracker.observe({ ad, ratio: 0.6, atMs: 500, pageViewId: "page-1" })).toBeNull();
    const impression = tracker.observe({
      ad,
      ratio: 0.6,
      atMs: 1000,
      pageViewId: "page-1",
      viewerId: "v-1",
    });
    expect(impression).not.toBeNull();
    expect(impression?.name).toBe("ad.impression");
    expect(impression?.version).toBe(1);
    expect(impression?.source).toBe("ads");
    expect(impression?.payload).toMatchObject({
      adId: "ad-1",
      slotId: "feed-top",
      placement: "feed_post",
      provider: "house",
      viewerId: "v-1",
      pageViewId: "page-1",
      dedupeKey: "impression:page-1:ad-1",
    });
    expect(tracker.observe({ ad, ratio: 0.9, atMs: 2000, pageViewId: "page-1" })).toBeNull();

    expect(tracker.observe({ ad, ratio: 1, atMs: 2000, pageViewId: "page-2" })).toBeNull();
    const otherPage = tracker.observe({
      ad,
      ratio: 1,
      atMs: 3000,
      pageViewId: "page-2",
    });
    expect(otherPage?.payload.dedupeKey).toBe("impression:page-2:ad-1");

    tracker.reset();
    expect(tracker.observe({ ad, ratio: 0.9, atMs: 3000, pageViewId: "page-1" })).toBeNull();
  });

  it("resets the viewability timer when visibility drops below the threshold", () => {
    const tracker = createViewabilityTracker({ thresholdPercent: 70, durationMs: 1000 });
    const ad = createCandidate();
    expect(tracker.observe({ ad, ratio: 0.8, atMs: 0, pageViewId: "p" })).toBeNull();
    expect(tracker.observe({ ad, ratio: 0.2, atMs: 500, pageViewId: "p" })).toBeNull();
    expect(tracker.observe({ ad, ratio: 0.8, atMs: 800, pageViewId: "p" })).toBeNull();
    expect(tracker.observe({ ad, ratio: 0.8, atMs: 1700, pageViewId: "p" })).toBeNull();
    const fired = tracker.observe({ ad, ratio: 0.8, atMs: 1800, pageViewId: "p" });
    expect(fired?.payload.adId).toBe("ad-1");
  });

  it("emits an impression immediately when the duration is zero", () => {
    const tracker = createViewabilityTracker({
      thresholdPercent: 50,
      durationMs: 0,
      now: () => "2026-12-27T10:00:00.000Z",
    });
    const event = tracker.observe({
      ad: createCandidate(),
      ratio: 0.5,
      atMs: 10,
      pageViewId: "p",
    });
    expect(event?.occurredAt).toBe("2026-12-27T10:00:00.000Z");
  });

  it("creates click events with a dedupe key through helpers", () => {
    const ad = createCandidate();
    expect(clickDedupeKey("page-1", "feed-top", "ad-1")).toBe("click:page-1:feed-top:ad-1");
    const tracked = createTrackedClick({
      ad,
      pageViewId: "page-1",
      viewerId: "v-1",
      occurredAt: "2026-12-27T10:00:00.000Z",
    });
    expect(tracked.name).toBe("ad.click");
    expect(tracked.payload.dedupeKey).toBe("click:page-1:feed-top:ad-1");
    expect(tracked.payload.viewerId).toBe("v-1");

    const direct = createClickEvent(
      {
        adId: "ad-1",
        slotId: "feed-top",
        placement: "feed_post",
        provider: "house",
      },
      "2026-12-27T10:00:00.000Z",
    );
    expect(direct.name).toBe("ad.click");
    expect(direct.version).toBe(1);
    expect(
      createImpressionEvent({
        adId: "ad-1",
        slotId: "feed-top",
        placement: "feed_post",
        provider: "house",
      }).name,
    ).toBe("ad.impression");
  });

  it("batches events and retries failed sends with bounded backoff", async () => {
    const events = Array.from({ length: 3 }, (_, index) =>
      createEvent(
        "ad.impression",
        {
          adId: `ad-${index}`,
          slotId: "feed-top",
          placement: "feed_post",
          provider: "house",
        },
        { id: `evt-${index}`, occurredAt: "2026-12-27T10:00:00.000Z" },
      ),
    );
    const batches: number[] = [];
    const delays: number[] = [];
    let failFirst = true;
    const batcher = createAdEventBatcher({
      batchSize: 2,
      maxRetries: 2,
      retryDelayMs: 10,
      send: async (batch) => {
        batches.push(batch.length);
        if (failFirst) {
          failFirst = false;
          throw new Error("temporary");
        }
      },
      sleep: async (ms) => {
        delays.push(ms);
      },
    });
    for (const event of events) batcher.enqueue(event);
    expect(batcher.pending()).toHaveLength(3);
    const result = await batcher.flush();
    expect(result).toEqual({ sent: 3, failed: 0, remaining: 0, attempts: 3 });
    expect(batches).toEqual([2, 2, 1]);
    expect(delays).toEqual([10]);
    expect(batcher.pending()).toHaveLength(0);
  });

  it("keeps failed events queued after retries are exhausted", async () => {
    const event = createEvent("ad.click", {
      adId: "ad-1",
      slotId: "feed-top",
      placement: "feed_post",
      provider: "house",
    });
    const batcher = createAdEventBatcher({
      batchSize: 5,
      maxRetries: 1,
      retryDelayMs: 5,
      send: async () => {
        throw new Error("offline");
      },
      sleep: async () => undefined,
    });
    batcher.enqueue(event);
    const result = await batcher.flush();
    expect(result.sent).toBe(0);
    expect(result.failed).toBe(1);
    expect(result.remaining).toBe(1);
    expect(result.attempts).toBe(2);
    expect(batcher.pending()).toHaveLength(1);
  });

  it("uses a real timer by default when no sleep is injected", async () => {
    const batcher = createAdEventBatcher({
      batchSize: 1,
      maxRetries: 0,
      retryDelayMs: 1,
      send: async () => undefined,
    });
    expect(await batcher.flush()).toEqual({ sent: 0, failed: 0, remaining: 0, attempts: 0 });
  });
});

import { describe, expect, it } from "vitest";
import { createEvent, loadConfig } from "@sd-supermodules/shared";
import {
  createAdSlot,
  createAdsHttpHandlers,
  createFillEngine,
  createHouseAdsProvider,
  createImpressionEvent,
  createMemoryAdsStorage,
  createNextAdsHandler,
  createNextServerFill,
} from "../src/index.js";

async function setup() {
  const storage = createMemoryAdsStorage();
  await storage.ads.saveAd({
    id: "house-1",
    slotId: "feed-top",
    provider: "house",
    status: "active",
    startsAt: "2026-01-01T00:00:00.000Z",
    endsAt: "2027-01-01T00:00:00.000Z",
    headline: "House headline",
    targetUrl: "https://example.test/house",
  });
  const config = loadConfig({
    ads: {
      sourceOrder: ["house"],
      fallback: { houseOnNoFill: false, houseOnAdBlock: true },
    },
  });
  const fillEngine = createFillEngine({
    providers: [createHouseAdsProvider({ storage: storage.ads })],
    adsConfig: config.ads,
    now: () => "2026-12-27T10:00:00.000Z",
  });
  const handlers = createAdsHttpHandlers({ fillEngine, storage });
  return { storage, config, fillEngine, handlers };
}

const slot = createAdSlot("feed-top", "feed_post", {
  label: "Sponsored",
  sizeHints: { width: 300, height: 250 },
  targetingContext: { page: "/feed", categories: ["news"], locale: "en-NG" },
});

describe("ads HTTP handlers", () => {
  it("fills a slot and returns a typed fill result", async () => {
    const { handlers } = await setup();
    const response = await handlers.handle({
      method: "POST",
      path: "/api/ads/fill",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ slot, context: { page: "/feed" } }),
    });
    expect(response.statusCode).toBe(200);
    expect(response.headers["content-type"]).toBe("application/json");
    const body = JSON.parse(response.body) as {
      state: string;
      source: string;
      ad: { id: string; label: string; reservedSize: { width: number; height: number } };
    };
    expect(body.state).toBe("filled");
    expect(body.source).toBe("house");
    expect(body.ad.id).toBe("house-1");
    expect(body.ad.label).toBe("Sponsored");
    expect(body.ad.reservedSize).toEqual({ width: 300, height: 250 });

    const direct = await handlers.handleFill({
      method: "post",
      path: "/api/ads/fill",
      body: JSON.stringify({ slot }),
    });
    expect(direct.statusCode).toBe(200);
  });

  it("validates fill requests and methods", async () => {
    const { handlers } = await setup();
    const wrongMethod = await handlers.handle({
      method: "GET",
      path: "/api/ads/fill",
    });
    expect(wrongMethod.statusCode).toBe(405);
    expect(wrongMethod.headers.allow).toBe("POST");

    const badJson = await handlers.handle({
      method: "POST",
      path: "/api/ads/fill",
      body: "{",
    });
    expect(badJson.statusCode).toBe(400);
    expect(JSON.parse(badJson.body)).toMatchObject({ error: { code: "invalid_json" } });

    const missingSlot = await handlers.handle({
      method: "POST",
      path: "/api/ads/fill",
      body: "{}",
    });
    expect(missingSlot.statusCode).toBe(400);
    expect(JSON.parse(missingSlot.body)).toMatchObject({ error: { code: "invalid_input" } });

    const invalidSlot = await handlers.handle({
      method: "POST",
      path: "/api/ads/fill",
      body: JSON.stringify({ slot: { id: "", placement: "feed_post" } }),
    });
    expect(invalidSlot.statusCode).toBe(400);
    const invalidBody = JSON.parse(invalidSlot.body) as {
      error: { code: string; issues: unknown[] };
    };
    expect(invalidBody.error.code).toBe("invalid_slot");
    expect(invalidBody.error.issues.length).toBeGreaterThan(0);

    const emptyBody = await handlers.handle({
      method: "POST",
      path: "/api/ads/fill",
      body: "",
    });
    expect(emptyBody.statusCode).toBe(400);

    const noEngine = createAdsHttpHandlers({});
    const unavailable = await noEngine.handle({
      method: "POST",
      path: "/api/ads/fill",
      body: JSON.stringify({ slot }),
    });
    expect(unavailable.statusCode).toBe(501);
    const noFill = await noEngine.handleFill({
      method: "POST",
      path: "/api/ads/fill",
      body: { text: async () => JSON.stringify({ slot }) },
    });
    expect(noFill.statusCode).toBe(501);
  });

  it("returns a 500 when fill engine throws", async () => {
    const handlers = createAdsHttpHandlers({
      fillEngine: {
        fill: async () => {
          throw new Error("fill exploded");
        },
      },
    });
    const response = await handlers.handle({
      method: "POST",
      path: "/api/ads/fill",
      body: JSON.stringify({ slot }),
    });
    expect(response.statusCode).toBe(500);
    expect(JSON.parse(response.body)).toMatchObject({
      error: { code: "fill_failed", message: "fill exploded" },
    });
  });

  it("intakes events, dedupes, records reports, and rejects bad events", async () => {
    const { handlers, storage } = await setup();
    const event = createImpressionEvent(
      {
        adId: "house-1",
        slotId: "feed-top",
        placement: "feed_post",
        provider: "house",
        dedupeKey: "impression:page-1:house-1",
        pageViewId: "page-1",
      },
      "2026-12-27T10:00:00.000Z",
    );
    const duplicate = createEvent(
      "ad.impression",
      {
        adId: "house-1",
        slotId: "feed-top",
        placement: "feed_post",
        provider: "house",
        dedupeKey: "impression:page-1:house-1",
        pageViewId: "page-1",
      },
      { id: "evt-duplicate", occurredAt: "2026-12-27T10:00:01.000Z" },
    );
    const click = createEvent(
      "ad.click",
      {
        adId: "house-1",
        slotId: "feed-top",
        placement: "feed_post",
        provider: "house",
        dedupeKey: "click:page-1:feed-top:house-1",
      },
      { id: "evt-click", occurredAt: "2026-12-27T10:00:02.000Z" },
    );
    const invalid = { id: "bad", name: "ad.impression", version: 1, payload: {} };
    const otherEvent = createEvent("payment.succeeded", {
      paymentId: "payment-1",
      provider: "fake",
      reference: "ref-1",
      amount: 100,
      currency: "NGN",
    });

    const response = await handlers.handle({
      method: "POST",
      path: "/api/ads/events",
      body: JSON.stringify({ events: [event, duplicate, click, invalid, otherEvent] }),
    });
    expect(response.statusCode).toBe(200);
    const body = JSON.parse(response.body) as {
      accepted: number;
      duplicates: number;
      rejected: { index: number; errors: string[] }[];
    };
    expect(body.accepted).toBe(2);
    expect(body.duplicates).toBe(1);
    expect(body.rejected.map((item) => item.index)).toEqual([3, 4]);
    expect(body.rejected[1]?.errors).toContain("name: expected ad.impression or ad.click");

    const events = await storage.events.listEvents();
    expect(events.items).toHaveLength(2);
    const report = await storage.reports.getReport("feed-top", "2026-12-27");
    expect(report).toMatchObject({ impressions: 1, clicks: 1, clickRate: 1 });
  });

  it("validates event batches and methods", async () => {
    const { handlers } = await setup();
    const getEvents = await handlers.handle({
      method: "GET",
      path: "/api/ads/events",
    });
    expect(getEvents.statusCode).toBe(405);
    expect(getEvents.headers.allow).toBe("POST");

    const badJson = await handlers.handle({
      method: "POST",
      path: "/api/ads/events",
      body: "nope",
    });
    expect(badJson.statusCode).toBe(400);
    expect(JSON.parse(badJson.body)).toMatchObject({ error: { code: "invalid_json" } });

    const missing = await handlers.handle({
      method: "POST",
      path: "/api/ads/events",
      body: "{}",
    });
    expect(missing.statusCode).toBe(400);
    expect(JSON.parse(missing.body)).toMatchObject({ error: { code: "invalid_input" } });

    const tooMany = await handlers.handle({
      method: "POST",
      path: "/api/ads/events",
      body: JSON.stringify({ events: Array.from({ length: 101 }, () => ({})) }),
    });
    expect(tooMany.statusCode).toBe(400);
    expect(JSON.parse(tooMany.body)).toMatchObject({ error: { code: "batch_too_large" } });

    const nonRecordEvent = await handlers.handle({
      method: "POST",
      path: "/api/ads/events",
      body: JSON.stringify({ events: ["bad"] }),
    });
    expect(nonRecordEvent.statusCode).toBe(200);
    expect(JSON.parse(nonRecordEvent.body)).toMatchObject({
      accepted: 0,
      rejected: [{ index: 0 }],
    });

    const noStorage = createAdsHttpHandlers({});
    const unavailable = await noStorage.handle({
      method: "POST",
      path: "/api/ads/events",
      body: JSON.stringify({ events: [] }),
    });
    expect(unavailable.statusCode).toBe(501);
  });

  it("lists house ads with pagination and rejects bad query or method", async () => {
    const { handlers } = await setup();
    const response = await handlers.handle({
      method: "GET",
      path: "/api/ads/house-ads",
      query: { limit: "1" },
    });
    expect(response.statusCode).toBe(200);
    const page = JSON.parse(response.body) as {
      items: { id: string }[];
      nextCursor: string | null;
    };
    expect(page.items.map((ad) => ad.id)).toEqual(["house-1"]);
    expect(page.nextCursor).toBeNull();

    const badLimit = await handlers.handle({
      method: "GET",
      path: "/api/ads/house-ads",
      query: { limit: "0" },
    });
    expect(badLimit.statusCode).toBe(400);
    expect(JSON.parse(badLimit.body)).toMatchObject({ error: { code: "invalid_query" } });

    const wrongMethod = await handlers.handle({
      method: "POST",
      path: "/api/ads/house-ads",
    });
    expect(wrongMethod.statusCode).toBe(405);

    const noStorage = createAdsHttpHandlers({});
    const unavailable = await noStorage.handle({
      method: "GET",
      path: "/api/ads/house-ads",
    });
    expect(unavailable.statusCode).toBe(501);
    const listUnavailable = await noStorage.handleListHouseAds({
      method: "GET",
      path: "/api/ads/house-ads",
    });
    expect(listUnavailable.statusCode).toBe(501);
    const listBad = await handlers.handleListHouseAds({
      method: "GET",
      path: "/api/ads/house-ads",
      query: { cursor: "-1" },
    });
    expect(listBad.statusCode).toBe(400);
  });

  it("returns 404 for unknown routes", async () => {
    const { handlers } = await setup();
    const response = await handlers.handle({ method: "GET", path: "/api/ads/unknown" });
    expect(response.statusCode).toBe(404);
    const root = await handlers.handle({ method: "GET", path: "/" });
    expect(root.statusCode).toBe(404);
  });
});

describe("Next.js ads adapter", () => {
  it("adapts fill, event, and list routes to Request and Response", async () => {
    const { fillEngine, storage } = await setup();
    const handler = createNextAdsHandler({ fillEngine, storage });
    const fillResponse = await handler(
      new Request("http://localhost/api/ads/fill?source=test", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ slot }),
      }),
    );
    expect(fillResponse.status).toBe(200);
    expect(fillResponse.headers.get("content-type")).toBe("application/json");
    const fillBody = (await fillResponse.json()) as { state: string; ad: { id: string } };
    expect(fillBody.state).toBe("filled");
    expect(fillBody.ad.id).toBe("house-1");

    const listResponse = await handler(new Request("http://localhost/api/ads/house-ads?limit=1"));
    expect(listResponse.status).toBe(200);
    const listBody = (await listResponse.json()) as { items: { id: string }[] };
    expect(listBody.items[0]?.id).toBe("house-1");

    const notFound = await handler(new Request("http://localhost/api/ads/missing"));
    expect(notFound.status).toBe(404);
  });

  it("exposes a server fill helper with the same result", async () => {
    const { fillEngine } = await setup();
    const fill = createNextServerFill(fillEngine);
    const result = await fill(slot, { page: "/feed" });
    expect(result.state).toBe("filled");
    expect(result.ad?.id).toBe("house-1");
  });
});

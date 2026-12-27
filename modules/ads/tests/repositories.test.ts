import { describe, expect, it } from "vitest";
import { createMemoryAdsStorage } from "../src/index.js";
import type { AdEventRecord } from "@sd-supermodules/shared";

function impression(id: string, overrides: Partial<AdEventRecord> = {}): AdEventRecord {
  return {
    id,
    adId: "ad-1",
    slotId: "feed-top",
    type: "impression",
    occurredAt: "2026-12-27T10:00:00.000Z",
    ...overrides,
  };
}

describe("ads storage repositories", () => {
  it("stores ads with priority ordering and wildcard slots", async () => {
    const storage = createMemoryAdsStorage();
    await storage.ads.saveAd({
      id: "ad-low",
      slotId: "feed-top",
      provider: "house",
      status: "active",
      startsAt: "2026-01-01T00:00:00.000Z",
      priority: 1,
    });
    await storage.ads.saveAd({
      id: "ad-high",
      slotId: "feed-top",
      provider: "house",
      status: "active",
      startsAt: "2026-01-01T00:00:00.000Z",
      priority: 5,
    });
    await storage.ads.saveAd({
      id: "ad-any",
      slotId: "*",
      provider: "house",
      status: "active",
      startsAt: "2026-01-01T00:00:00.000Z",
      priority: 2,
    });
    const page = await storage.ads.listAds();
    expect(page.items.map((ad) => ad.id)).toEqual(["ad-any", "ad-high", "ad-low"]);
    const active = await storage.ads.listActiveAds("feed-top", "2026-12-27T10:00:00.000Z");
    expect(active.items.map((ad) => ad.id)).toEqual(["ad-high", "ad-any", "ad-low"]);
    expect(await storage.ads.getAd("ad-high")).toMatchObject({ priority: 5 });
    expect(await storage.ads.getAd("missing")).toBeNull();
  });

  it("saves, gets, and lists slots with pagination", async () => {
    const storage = createMemoryAdsStorage();
    await storage.slots.saveSlot({
      id: "slot-1",
      placement: "feed_post",
      sizeHints: { minHeight: 180 },
      state: "empty",
      createdAt: "2026-12-27T10:00:00.000Z",
      updatedAt: "2026-12-27T10:00:00.000Z",
    });
    await storage.slots.saveSlot({
      id: "slot-2",
      placement: "comment_item",
      sizeHints: {},
      createdAt: "2026-12-27T10:00:00.000Z",
      updatedAt: "2026-12-27T10:00:00.000Z",
    });
    expect(await storage.slots.getSlot("slot-1")).toMatchObject({
      id: "slot-1",
      placement: "feed_post",
    });
    expect(await storage.slots.getSlot("missing")).toBeNull();
    const page = await storage.slots.listSlots({ limit: 1 });
    expect(page.items).toHaveLength(1);
    expect(page.nextCursor).toBe("1");
    const second = await storage.slots.listSlots({
      limit: 1,
      ...(page.nextCursor === null ? {} : { cursor: page.nextCursor }),
    });
    expect(second.items).toHaveLength(1);
    expect(second.nextCursor).toBeNull();
  });

  it("appends events and deduplicates by dedupe key or id", async () => {
    const storage = createMemoryAdsStorage();
    const event = impression("evt-1", { dedupeKey: "impression:p:ad-1", provider: "house" });
    const appended = await storage.events.appendEvent(event);
    expect(appended.id).toBe("evt-1");
    const first = await storage.events.insertIfAbsent(event);
    expect(first.inserted).toBe(false);
    expect(first.record.id).toBe("evt-1");

    const dedupe = await storage.events.insertIfAbsent(
      impression("evt-other", { dedupeKey: "impression:p:ad-1" }),
    );
    expect(dedupe.inserted).toBe(false);
    expect(dedupe.record.id).toBe("evt-1");

    const noDedupe = await storage.events.insertIfAbsent(impression("evt-2"));
    expect(noDedupe.inserted).toBe(true);
    const duplicateId = await storage.events.insertIfAbsent(impression("evt-2"));
    expect(duplicateId.inserted).toBe(false);

    const click = await storage.events.insertIfAbsent(
      impression("evt-click", {
        type: "click",
        adId: "ad-2",
        slotId: "banner-top",
        provider: "adsense",
        occurredAt: "2026-12-28T10:00:00.000Z",
      }),
    );
    expect(click.inserted).toBe(true);
  });

  it("filters events by ad, slot, provider, type, and time range", async () => {
    const storage = createMemoryAdsStorage();
    const seed: AdEventRecord[] = [
      impression("e1", { adId: "ad-1", slotId: "s1", provider: "house" }),
      impression("e2", {
        adId: "ad-2",
        slotId: "s2",
        provider: "adsense",
        type: "click",
        occurredAt: "2026-12-28T10:00:00.000Z",
      }),
      impression("e3", {
        adId: "ad-1",
        slotId: "s2",
        provider: "adsense",
        occurredAt: "2026-12-29T10:00:00.000Z",
      }),
    ];
    for (const item of seed) await storage.events.insertIfAbsent(item);

    expect((await storage.events.listEvents({ adId: "ad-1" })).items).toHaveLength(2);
    expect((await storage.events.listEvents({ slotId: "s2" })).items).toHaveLength(2);
    expect((await storage.events.listEvents({ provider: "adsense" })).items).toHaveLength(2);
    expect((await storage.events.listEvents({ type: "click" })).items.map((e) => e.id)).toEqual([
      "e2",
    ]);
    expect(
      (
        await storage.events.listEvents({
          from: "2026-12-28T00:00:00.000Z",
          to: "2026-12-28T23:59:59.000Z",
        })
      ).items.map((e) => e.id),
    ).toEqual(["e2"]);
  });

  it("rolls up daily reports by slot and day", async () => {
    const storage = createMemoryAdsStorage();
    const first = await storage.reports.recordEvent(impression("e1"));
    expect(first).toEqual({
      slotId: "feed-top",
      day: "2026-12-27",
      impressions: 1,
      clicks: 0,
      clickRate: 0,
      updatedAt: "2026-12-27T10:00:00.000Z",
    });
    await storage.reports.recordEvent(impression("e2", { occurredAt: "2026-12-27T11:00:00.000Z" }));
    const click = await storage.reports.recordEvent(
      impression("e3", { type: "click", occurredAt: "2026-12-27T12:00:00.000Z" }),
    );
    expect(click).toMatchObject({ impressions: 2, clicks: 1, clickRate: 0.5 });
    await storage.reports.recordEvent(
      impression("e4", {
        slotId: "banner-1",
        occurredAt: "2026-12-28T10:00:00.000Z",
      }),
    );
    const report = await storage.reports.getReport("feed-top", "2026-12-27");
    expect(report?.impressions).toBe(2);
    expect(await storage.reports.getReport("feed-top", "2026-12-28")).toBeNull();

    const saved = await storage.reports.saveReport({
      slotId: "manual",
      day: "2026-12-20",
      impressions: 10,
      clicks: 2,
      clickRate: 0.2,
      updatedAt: "2026-12-20T00:00:00.000Z",
    });
    expect(saved.slotId).toBe("manual");
    expect((await storage.reports.listReports({ slotId: "feed-top" })).items).toHaveLength(1);
    expect((await storage.reports.listReports({ day: "2026-12-28" })).items).toHaveLength(1);
    expect((await storage.reports.listReports({ fromDay: "2026-12-28" })).items).toHaveLength(1);
    expect((await storage.reports.listReports({ toDay: "2026-12-20" })).items).toHaveLength(1);
    await expect(
      storage.reports.recordEvent(impression("bad", { occurredAt: "not-a-date" })),
    ).rejects.toThrow(/Invalid event timestamp/);
  });

  it("appends and lists admin audit records", async () => {
    const storage = createMemoryAdsStorage();
    const record = {
      id: "audit-1",
      actorId: "admin-1",
      at: "2026-12-27T10:00:00.000Z",
      action: "create" as const,
      adId: "ad-1",
      before: null,
      after: {
        id: "ad-1",
        slotId: "feed-top",
        provider: "house",
        status: "active" as const,
        startsAt: "2026-12-27T00:00:00.000Z",
      },
    };
    expect(await storage.audit.append(record)).toEqual(record);
    const page = await storage.audit.list();
    expect(page.items).toEqual([record]);
  });

  it("rejects bad pagination input", async () => {
    const storage = createMemoryAdsStorage();
    await expect(storage.ads.listAds({ limit: 0 })).rejects.toThrow(/limit must be an integer/);
    await expect(storage.ads.listAds({ cursor: "abc" })).rejects.toThrow(
      /cursor must be a non-negative integer/,
    );
  });
});

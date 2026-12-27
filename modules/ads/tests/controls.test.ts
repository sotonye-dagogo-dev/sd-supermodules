import { describe, expect, it } from "vitest";
import {
  createAdBlockDetector,
  createFrequencyCapService,
  createMemoryClientStorage,
  matchesTargeting,
} from "../src/index.js";

describe("frequency caps", () => {
  const config = {
    viewer: { maxImpressions: 2, windowMs: 1000 },
    session: { maxImpressions: 1 },
  };

  it("caps per viewer and per session using client storage", async () => {
    let now = 0;
    const storage = createMemoryClientStorage();
    const service = createFrequencyCapService({ config, storage, now: () => now });

    expect(await service.check({ viewerId: "viewer-1", sessionId: "session-1" })).toEqual({
      allowed: true,
    });
    await service.recordImpression({ viewerId: "viewer-1", sessionId: "session-1" });
    expect(await service.check({ viewerId: "viewer-1", sessionId: "session-1" })).toEqual({
      allowed: false,
      reason: "session_cap",
    });
    expect(await service.check({ viewerId: "viewer-1", sessionId: "session-2" })).toEqual({
      allowed: true,
    });
    await service.recordImpression({ viewerId: "viewer-1", sessionId: "session-2" });
    expect(await service.check({ viewerId: "viewer-1" })).toEqual({
      allowed: false,
      reason: "viewer_cap",
    });
    expect(await service.check({ viewerId: "viewer-2" })).toEqual({ allowed: true });

    now = 1001;
    expect(await service.check({ viewerId: "viewer-1" })).toEqual({ allowed: true });
    await service.recordImpression({ viewerId: "viewer-1" });
    const stored = JSON.parse(storage.getItem("sd-ads:viewer:viewer-1") ?? "{}") as {
      count: number;
      windowStart: number;
    };
    expect(stored).toEqual({ count: 1, windowStart: 1001 });
  });

  it("allows all when caps are zero and tolerates bad storage", async () => {
    const storage = createMemoryClientStorage({ "sd-ads:viewer:v": "not json" });
    const service = createFrequencyCapService({
      config: { viewer: { maxImpressions: 0, windowMs: 1000 }, session: { maxImpressions: 0 } },
      storage,
    });
    await service.recordImpression({ viewerId: "v", sessionId: "s" });
    expect(await service.check({ viewerId: "v", sessionId: "s" })).toEqual({ allowed: true });
    expect(storage.getItem("sd-ads:viewer:v")).toBe("not json");
  });

  it("supports an optional server check and denies on error", async () => {
    const storage = createMemoryClientStorage();
    const denied = createFrequencyCapService({
      config,
      storage,
      serverCheck: async () => false,
    });
    expect(await denied.check({ viewerId: "v" })).toEqual({
      allowed: false,
      reason: "server_denied",
    });
    const failing = createFrequencyCapService({
      config,
      storage,
      serverCheck: async () => {
        throw new Error("offline");
      },
    });
    expect(await failing.check({ viewerId: "v" })).toEqual({
      allowed: false,
      reason: "server_denied",
    });
    const allowed = createFrequencyCapService({
      config,
      storage,
      serverCheck: () => true,
    });
    expect(await allowed.check({ viewerId: "v" })).toEqual({ allowed: true });
  });

  it("writes counters through removeItem-capable storage", async () => {
    const storage = createMemoryClientStorage();
    const service = createFrequencyCapService({
      config: { viewer: { maxImpressions: 1, windowMs: 1000 }, session: { maxImpressions: 1 } },
      storage,
      now: () => 50,
    });
    await service.recordImpression({ viewerId: "v" });
    expect(storage.getItem("sd-ads:viewer:v")).toBe(JSON.stringify({ count: 1, windowStart: 50 }));
    storage.removeItem?.("sd-ads:viewer:v");
    expect(storage.getItem("sd-ads:viewer:v")).toBeNull();
  });
});

describe("targeting", () => {
  it("matches page, category, and locale rules", () => {
    expect(matchesTargeting(undefined, {})).toBe(true);
    const context = { page: "/Feed", categories: ["News", "Tech"], locale: "en-NG" };
    expect(matchesTargeting({ pages: ["/feed"] }, context)).toBe(true);
    expect(matchesTargeting({ pages: ["/other"] }, context)).toBe(false);
    expect(matchesTargeting({ pages: ["/feed"] }, {})).toBe(false);
    expect(matchesTargeting({ categories: ["tech"] }, context)).toBe(true);
    expect(matchesTargeting({ categories: ["sport"] }, context)).toBe(false);
    expect(matchesTargeting({ categories: ["sport"] }, {})).toBe(false);
    expect(matchesTargeting({ locales: ["EN-ng"] }, context)).toBe(true);
    expect(matchesTargeting({ locales: ["fr-FR"] }, context)).toBe(false);
    expect(matchesTargeting({ locales: ["en-NG"] }, {})).toBe(false);
  });
});

describe("ad block detection", () => {
  it("returns true when blocked, false when clear, and false on probe errors", async () => {
    expect(await createAdBlockDetector(() => true)()).toBe(true);
    expect(await createAdBlockDetector(async () => false)()).toBe(false);
    expect(
      await createAdBlockDetector(() => {
        throw new Error("blocked probe");
      })(),
    ).toBe(false);
  });
});

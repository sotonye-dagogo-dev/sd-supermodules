import { describe, expect, it } from "vitest";
import { loadConfig } from "@sd-supermodules/shared";
import { createFillEngine, createFakeAdsProvider } from "../src/index.js";
import type { AdsConfig } from "@sd-supermodules/shared";
import { createBaseSlot, createCandidate } from "./helpers.js";

function adsConfig(overrides: Partial<AdsConfig> = {}): AdsConfig {
  const base = loadConfig({
    ads: {
      sourceOrder: ["a"],
      fillTimeoutMs: 25,
      fallback: { houseOnNoFill: false, houseOnAdBlock: true },
    },
  }).ads;
  return { ...base, ...overrides };
}

describe("fill engine", () => {
  it("walks sources in waterfall order and returns the first fill", async () => {
    const calls: string[] = [];
    const providers = [
      createFakeAdsProvider({
        id: "a",
        result: null,
        onExecute: () => calls.push("a"),
      }),
      createFakeAdsProvider({
        id: "b",
        result: createCandidate({ id: "ad-b", provider: "b" }),
        onExecute: () => calls.push("b"),
      }),
      createFakeAdsProvider({
        id: "c",
        result: createCandidate({ id: "ad-c", provider: "c" }),
        onExecute: () => calls.push("c"),
      }),
    ];
    const engine = createFillEngine({
      providers,
      adsConfig: adsConfig({ sourceOrder: ["a", "b", "c"] }),
    });
    const result = await engine.fill(createBaseSlot());
    expect(result.state).toBe("filled");
    expect(result.ad?.id).toBe("ad-b");
    expect(result.source).toBe("b");
    expect(result.reason).toBe("filled");
    expect(calls).toEqual(["a", "b"]);
    expect(result.attempts.map((attempt) => attempt.status)).toEqual(["empty", "filled"]);
  });

  it("falls back to the next source on provider failure", async () => {
    const engine = createFillEngine({
      providers: [
        createFakeAdsProvider({
          id: "a",
          failWith: { code: "upstream_error", message: "Network failed", retryable: true },
        }),
        createFakeAdsProvider({ id: "b" }),
      ],
      adsConfig: adsConfig({ sourceOrder: ["a", "b"] }),
    });
    const result = await engine.fill(createBaseSlot());
    expect(result.state).toBe("filled");
    expect(result.source).toBe("b");
    expect(result.attempts[0]).toMatchObject({
      source: "a",
      status: "failed",
      errorCode: "upstream_error",
    });
  });

  it("times out a slow source and moves to the next source", async () => {
    const engine = createFillEngine({
      providers: [
        createFakeAdsProvider({ id: "slow", delayMs: 80 }),
        createFakeAdsProvider({ id: "fast" }),
      ],
      adsConfig: adsConfig({ sourceOrder: ["slow", "fast"] }),
      timeoutMs: 10,
    });
    const result = await engine.fill(createBaseSlot());
    expect(result.state).toBe("filled");
    expect(result.source).toBe("fast");
    expect(result.attempts[0]?.status).toBe("timeout");
    expect(result.attempts[0]?.errorCode).toBe("timeout");
  });

  it("returns an empty result when no source fills", async () => {
    const engine = createFillEngine({
      providers: [createFakeAdsProvider({ id: "a", result: null })],
      adsConfig: adsConfig({ sourceOrder: ["a"] }),
    });
    const result = await engine.fill(createBaseSlot());
    expect(result.state).toBe("empty");
    expect(result.ad).toBeNull();
    expect(result.source).toBeNull();
    expect(result.reason).toBe("no_fill");
  });

  it("returns a failed result when every source fails", async () => {
    const engine = createFillEngine({
      providers: [
        createFakeAdsProvider({
          id: "a",
          failWith: { code: "boom", message: "Boom" },
        }),
      ],
      adsConfig: adsConfig({ sourceOrder: ["a"] }),
    });
    const result = await engine.fill(createBaseSlot());
    expect(result.state).toBe("failed");
    expect(result.reason).toBe("all_failed");
    expect(result.attempts[0]?.errorCode).toBe("boom");
  });

  it("returns no_sources when the order is empty", async () => {
    const engine = createFillEngine({
      providers: [],
      adsConfig: adsConfig({ sourceOrder: [] }),
    });
    const result = await engine.fill(createBaseSlot());
    expect(result.state).toBe("empty");
    expect(result.reason).toBe("no_sources");
    expect(result.attempts).toEqual([]);
  });

  it("skips unavailable providers and reports missing ones", async () => {
    const engine = createFillEngine({
      providers: [createFakeAdsProvider({ id: "off", available: false })],
      adsConfig: adsConfig({ sourceOrder: ["off", "missing"] }),
    });
    const result = await engine.fill(createBaseSlot());
    expect(result.state).toBe("failed");
    expect(result.attempts[0]).toMatchObject({ source: "off", status: "skipped" });
    expect(result.attempts[1]).toMatchObject({
      source: "missing",
      status: "failed",
      errorCode: "provider_not_configured",
    });
  });

  it("adds house fallback for no fill when configured", async () => {
    const engine = createFillEngine({
      providers: [
        createFakeAdsProvider({ id: "network", result: null }),
        createFakeAdsProvider({ id: "house" }),
      ],
      adsConfig: adsConfig({
        sourceOrder: ["network"],
        fallback: { houseOnNoFill: true, houseOnAdBlock: true },
      }),
    });
    const result = await engine.fill(createBaseSlot());
    expect(result.state).toBe("filled");
    expect(result.source).toBe("house");
    expect(result.attempts.map((attempt) => attempt.source)).toEqual(["network", "house"]);
  });

  it("falls back to house ads when ad blocking is detected", async () => {
    const engine = createFillEngine({
      providers: [
        createFakeAdsProvider({
          id: "network",
          result: createCandidate({ id: "network-ad", provider: "network" }),
        }),
        createFakeAdsProvider({
          id: "house",
          result: createCandidate({ id: "house-ad", provider: "house" }),
        }),
      ],
      adsConfig: adsConfig({
        sourceOrder: ["network", "house"],
        fallback: { houseOnNoFill: false, houseOnAdBlock: true },
      }),
      adBlockDetector: () => true,
    });
    const result = await engine.fill(createBaseSlot());
    expect(result.state).toBe("filled");
    expect(result.ad?.id).toBe("house-ad");
    expect(result.reason).toBe("ad_block_house_fallback");
    expect(result.attempts.map((attempt) => attempt.source)).toEqual(["house"]);
  });

  it("uses config label when a provider returns an empty label and merges context", async () => {
    let seenContext: unknown;
    const engine = createFillEngine({
      providers: [
        createFakeAdsProvider({
          id: "a",
          result: createCandidate({ label: "" }),
          onExecute: (payload) => {
            seenContext = payload.context;
          },
        }),
      ],
      adsConfig: adsConfig({ sourceOrder: ["a"] }),
    });
    const slot = createBaseSlot();
    const result = await engine.fill(slot, { page: "/override", locale: "fr-FR" });
    expect(result.ad?.label).toBe("Sponsored");
    expect(seenContext).toMatchObject({
      page: "/override",
      locale: "fr-FR",
      viewerId: "viewer-1",
    });
  });

  it("rejects invalid slots before calling providers", async () => {
    const engine = createFillEngine({
      providers: [createFakeAdsProvider({ id: "a" })],
      adsConfig: adsConfig({ sourceOrder: ["a"] }),
    });
    await expect(engine.fill({ id: "", placement: "feed_post" } as never)).rejects.toThrow(
      /Invalid ad slot/,
    );
  });
});

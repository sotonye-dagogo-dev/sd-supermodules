import { describe, expect, it } from "vitest";
import {
  ConfigValidationError,
  loadConfig,
  loadServerConfig,
  toPublicConfig,
} from "../src/index.js";

describe("ads config section", () => {
  it("applies safe ads defaults", () => {
    const config = loadConfig();
    expect(config.ads.sourceOrder).toEqual(["house"]);
    expect(config.ads.fillTimeoutMs).toBe(1500);
    expect(config.ads.label).toBe("Sponsored");
    expect(config.ads.consent).toEqual({
      category: "advertising",
      cookieName: "cookieConsent",
    });
    expect(config.ads.tracking).toEqual({
      viewabilityPercent: 50,
      viewabilityMs: 1000,
      batchSize: 10,
      maxRetries: 2,
      retryDelayMs: 500,
    });
    expect(config.ads.frequencyCaps.viewer.maxImpressions).toBe(20);
    expect(config.ads.frequencyCaps.session.maxImpressions).toBe(10);
    expect(config.ads.fallback).toEqual({ houseOnNoFill: true, houseOnAdBlock: true });
    expect(config.ads.networkPolicy).toEqual({ maxAdsPerPage: 4, reserveSpace: true });
    expect(config.ads.slotMappings).toEqual({});
  });

  it("loads ads sources, label, tracking, caps, fallback, and slot mapping", () => {
    const config = loadConfig({
      ads: {
        sourceOrder: ["adsense", "house"],
        label: "Sponsored content",
        consent: { category: "marketing", cookieName: "consent" },
        tracking: {
          viewabilityPercent: 70,
          viewabilityMs: 1500,
          batchSize: 5,
          maxRetries: 3,
          retryDelayMs: 100,
        },
        frequencyCaps: {
          viewer: { maxImpressions: 8, windowMs: 3600000 },
          session: { maxImpressions: 3 },
        },
        fallback: { houseOnNoFill: false, houseOnAdBlock: true },
        networkPolicy: { maxAdsPerPage: 2, reserveSpace: true },
        slotMappings: { "feed-top": "1234567890" },
      },
    });
    expect(config.ads.sourceOrder).toEqual(["adsense", "house"]);
    expect(config.ads.label).toBe("Sponsored content");
    expect(config.ads.tracking.viewabilityPercent).toBe(70);
    expect(config.ads.frequencyCaps.session.maxImpressions).toBe(3);
    expect(config.ads.slotMappings["feed-top"]).toBe("1234567890");
  });

  it("rejects bad ads config values with full paths", () => {
    try {
      loadConfig({
        ads: {
          label: "",
          tracking: { viewabilityPercent: 120, batchSize: 0 },
          frequencyCaps: { viewer: { maxImpressions: -1, windowMs: 1 } },
          slotMappings: { "feed-top": "" },
        },
      });
      throw new Error("expected failure");
    } catch (error) {
      expect(error).toBeInstanceOf(ConfigValidationError);
      const configError = error as ConfigValidationError;
      expect(configError.issues.map((issue) => issue.path)).toEqual(
        expect.arrayContaining([
          "ads.label",
          "ads.tracking.viewabilityPercent",
          "ads.tracking.batchSize",
          "ads.frequencyCaps.viewer.maxImpressions",
          "ads.frequencyCaps.viewer.windowMs",
          "ads.slotMappings.feed-top",
        ]),
      );
    }
  });

  it("keeps provider settings out of public config while exposing ads settings", () => {
    const server = loadServerConfig({
      providers: {
        adsense: { metadata: { clientId: "example-client" } },
      },
      ads: { label: "Promoted" },
    });
    const publicConfig = toPublicConfig(server);
    expect(publicConfig.ads.label).toBe("Promoted");
    expect(JSON.stringify(publicConfig)).not.toContain("example-client");
    expect("providers" in publicConfig).toBe(false);
  });
});

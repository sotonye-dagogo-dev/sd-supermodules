import { describe, expect, it } from "vitest";
import { ADS_MODULE_VERSION, createAdSlot, createImpressionEvent } from "../src/index.js";

describe("ads module skeleton", () => {
  it("exports a version and creates a labelled ad slot", () => {
    expect(ADS_MODULE_VERSION).toBe("0.1.0");
    const slot = createAdSlot("feed-top", "feed");
    expect(slot.label).toBe("Sponsored");
    expect(Object.isFrozen(slot)).toBe(true);
  });

  it("rejects an empty slot descriptor", () => {
    expect(() => createAdSlot("", "feed")).toThrow(/must not be empty/);
  });

  it("emits a versioned ad impression event", () => {
    const event = createImpressionEvent(
      { adId: "ad-1", slotId: "feed-top", placement: "feed", provider: "house" },
      "2026-12-23T10:00:00.000Z",
    );
    expect(event.name).toBe("ad.impression");
    expect(event.version).toBe(1);
    expect(event.source).toBe("ads");
  });
});

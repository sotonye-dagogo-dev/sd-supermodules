import { describe, expect, it } from "vitest";
import { ADS_MODULE_VERSION, createAdSlot, createImpressionEvent } from "../src/index.js";

describe("ads module", () => {
  it("exports a version and creates a labelled ad slot", () => {
    expect(ADS_MODULE_VERSION).toBe("0.1.0");
    const slot = createAdSlot("feed-top", "feed_post", {
      label: "Sponsored",
      sizeHints: { minHeight: 180 },
    });
    expect(slot.label).toBe("Sponsored");
    expect(slot.placement).toBe("feed_post");
    expect(slot.state).toBe("empty");
    expect(slot.sizeHints.minHeight).toBe(180);
    expect(Object.isFrozen(slot)).toBe(true);
    expect(Object.isFrozen(slot.sizeHints)).toBe(true);
  });

  it("rejects an empty slot descriptor", () => {
    expect(() => createAdSlot("", "feed_post")).toThrow(/Invalid ad slot/);
  });

  it("emits a versioned ad impression event", () => {
    const event = createImpressionEvent(
      { adId: "ad-1", slotId: "feed-top", placement: "feed_post", provider: "house" },
      "2026-12-23T10:00:00.000Z",
    );
    expect(event.name).toBe("ad.impression");
    expect(event.version).toBe(1);
    expect(event.source).toBe("ads");
  });
});

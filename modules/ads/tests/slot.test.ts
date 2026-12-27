import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  AD_PLACEMENT_TYPES,
  AD_SLOT_STATES,
  adSlotSchema,
  createAdSlot,
  validateAdSlot,
} from "../src/index.js";

const schemaFile = join(import.meta.dirname, "..", "schemas", "ad-slot.schema.json");

describe("ad slot contract", () => {
  it("ships a JSON Schema file with all five placement types and four states", () => {
    const raw = JSON.parse(readFileSync(schemaFile, "utf8")) as {
      required: string[];
      properties: {
        placement: { enum: string[] };
        state: { enum: string[] };
      };
    };
    expect(raw.required).toEqual([
      "id",
      "placement",
      "label",
      "sizeHints",
      "targetingContext",
      "state",
    ]);
    expect(raw.properties.placement.enum).toEqual([
      "feed_post",
      "comment_item",
      "gallery_card",
      "banner",
      "sidebar",
    ]);
    expect(raw.properties.state.enum).toEqual(["empty", "loading", "filled", "failed"]);
    expect(AD_PLACEMENT_TYPES).toHaveLength(5);
    expect(AD_SLOT_STATES).toHaveLength(4);
    expect(adSlotSchema.$id).toBe("https://sd-supermodules.dev/schemas/ads-slot.v1.json");
  });

  it("creates slots for every placement and state", () => {
    for (const placement of AD_PLACEMENT_TYPES) {
      for (const state of AD_SLOT_STATES) {
        const slot = createAdSlot(`slot-${placement}-${state}`, placement, {
          label: "Promoted",
          sizeHints: { width: 320, height: 100, aspectRatio: "16:9" },
          targetingContext: { page: "/news", categories: ["news"], locale: "en-NG" },
          state,
        });
        expect(slot.placement).toBe(placement);
        expect(slot.state).toBe(state);
        expect(slot.label).toBe("Promoted");
      }
    }
  });

  it("validates unknown input and reports full issue paths", () => {
    const invalid = validateAdSlot({
      id: "",
      placement: "toast",
      label: "Sponsored",
      sizeHints: { width: 0, aspectRatio: "wide" },
      targetingContext: { locale: "not a locale" },
      state: "broken",
    });
    expect(invalid.valid).toBe(false);
    expect(invalid.issues.map((issue) => issue.path)).toEqual(
      expect.arrayContaining([
        "id",
        "placement",
        "sizeHints.width",
        "sizeHints.aspectRatio",
        "targetingContext.locale",
        "state",
      ]),
    );
  });

  it("rejects missing fields and unknown fields", () => {
    const missing = validateAdSlot({});
    expect(missing.valid).toBe(false);
    expect(missing.issues.some((issue) => issue.message === "required field is missing")).toBe(
      true,
    );
    const extra = validateAdSlot({ ...createAdSlot("slot-1", "banner"), hidden: true });
    expect(extra.valid).toBe(false);
    expect(extra.issues.some((issue) => issue.path === "hidden")).toBe(true);
  });
});

import type { JsonSchema } from "@sd-supermodules/shared";
import { AD_PLACEMENT_TYPES, AD_SLOT_STATES } from "./types.js";

/**
 * JSON Schema for the ad slot contract. The slot id, placement, size hints,
 * targeting context, label, and state are validated before any fill runs.
 */
export const adSlotSchema: JsonSchema = {
  $schema: "https://json-schema.org/draft/2020-12/schema",
  $id: "https://sd-supermodules.dev/schemas/ads-slot.v1.json",
  title: "AdSlot",
  type: "object",
  additionalProperties: false,
  required: ["id", "placement", "label", "sizeHints", "targetingContext", "state"],
  properties: {
    id: { type: "string", minLength: 1 },
    placement: { type: "string", enum: AD_PLACEMENT_TYPES },
    label: { type: "string", minLength: 1, default: "Sponsored" },
    sizeHints: {
      type: "object",
      additionalProperties: false,
      default: {},
      properties: {
        width: { type: "integer", minimum: 1 },
        height: { type: "integer", minimum: 1 },
        minHeight: { type: "integer", minimum: 1 },
        aspectRatio: { type: "string", pattern: "^[0-9]+:[0-9]+$" },
      },
    },
    targetingContext: {
      type: "object",
      additionalProperties: false,
      default: {},
      properties: {
        page: { type: "string", minLength: 1 },
        categories: { type: "array", items: { type: "string", minLength: 1 }, default: [] },
        locale: { type: "string", pattern: "^[a-zA-Z]{2}(-[a-zA-Z0-9]{2,8})*$" },
        viewerId: { type: "string", minLength: 1 },
      },
    },
    state: { type: "string", enum: AD_SLOT_STATES, default: "empty" },
  },
};

/**
 * JSON Schema for one fill result. It covers the filled and empty states.
 */
export const adFillResultSchema: JsonSchema = {
  $schema: "https://json-schema.org/draft/2020-12/schema",
  $id: "https://sd-supermodules.dev/schemas/ads-fill-result.v1.json",
  title: "AdFillResult",
  type: "object",
  additionalProperties: false,
  required: ["slotId", "placement", "state", "ad", "source", "reason", "attempts"],
  properties: {
    slotId: { type: "string", minLength: 1 },
    placement: { type: "string", enum: AD_PLACEMENT_TYPES },
    state: { type: "string", enum: ["filled", "empty", "failed"] },
    ad: {},
    source: {},
    reason: { type: "string", minLength: 1 },
    attempts: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["source", "status", "durationMs"],
        properties: {
          source: { type: "string", minLength: 1 },
          status: { type: "string", enum: ["filled", "empty", "failed", "timeout", "skipped"] },
          durationMs: { type: "number", minimum: 0 },
          errorCode: { type: "string" },
          message: { type: "string" },
        },
      },
    },
  },
};

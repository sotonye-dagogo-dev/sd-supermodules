import { validateConfig, type JsonSchema } from "@sd-supermodules/shared";
import { adSlotSchema } from "./slot-schema.js";
import type {
  AdPlacementType,
  AdSizeHints,
  AdSlotDescriptor,
  AdSlotState,
  AdTargetingContext,
} from "./types.js";

export const ADS_MODULE_VERSION = "0.1.0";

export interface CreateAdSlotOptions {
  readonly label?: string;
  readonly sizeHints?: AdSizeHints;
  readonly targetingContext?: AdTargetingContext;
  readonly state?: AdSlotState;
}

export interface AdSlotValidationResult {
  readonly valid: boolean;
  readonly issues: readonly { readonly path: string; readonly message: string }[];
}

function deepFreeze<T>(value: T): T {
  if (value && typeof value === "object" && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const item of Object.values(value as Record<string, unknown>)) {
      deepFreeze(item);
    }
  }
  return value;
}

function cloneSizeHints(hints: AdSizeHints = {}): AdSizeHints {
  const result: Record<string, unknown> = {};
  if (hints.width !== undefined) result.width = hints.width;
  if (hints.height !== undefined) result.height = hints.height;
  if (hints.minHeight !== undefined) result.minHeight = hints.minHeight;
  if (hints.aspectRatio !== undefined) result.aspectRatio = hints.aspectRatio;
  return result as AdSizeHints;
}

function cloneTargetingContext(context: AdTargetingContext = {}): AdTargetingContext {
  const result: Record<string, unknown> = {};
  if (context.page !== undefined) result.page = context.page;
  if (context.categories !== undefined) result.categories = [...context.categories];
  if (context.locale !== undefined) result.locale = context.locale;
  if (context.viewerId !== undefined) result.viewerId = context.viewerId;
  return result as AdTargetingContext;
}

/**
 * Create and validate an immutable ad slot descriptor.
 */
export function createAdSlot(
  id: string,
  placement: AdPlacementType,
  options: CreateAdSlotOptions = {},
): AdSlotDescriptor {
  const slot: AdSlotDescriptor = {
    id,
    placement,
    label: options.label ?? "Sponsored",
    sizeHints: cloneSizeHints(options.sizeHints),
    targetingContext: cloneTargetingContext(options.targetingContext),
    state: options.state ?? "empty",
  };
  const validation = validateConfig<AdSlotDescriptor>(adSlotSchema, slot);
  if (!validation.ok) {
    const first = validation.issues[0];
    const detail = first ? `${first.path}: ${first.message}` : "unknown slot error";
    throw new Error(`Invalid ad slot: ${detail}`);
  }
  return deepFreeze(validation.value);
}

/**
 * Validate unknown input against the slot JSON Schema.
 */
export function validateAdSlot(
  value: unknown,
  schema: JsonSchema = adSlotSchema,
): AdSlotValidationResult {
  const validation = validateConfig<AdSlotDescriptor>(schema, value);
  if (validation.ok) {
    return { valid: true, issues: [] };
  }
  return {
    valid: false,
    issues: validation.issues.map((issue) => ({ path: issue.path, message: issue.message })),
  };
}

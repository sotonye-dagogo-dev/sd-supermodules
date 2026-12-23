import { createEvent, type AdImpressionPayload, type EventEnvelope } from "@sd-supermodules/shared";

export const ADS_MODULE_VERSION = "0.1.0";

export interface AdSlotDescriptor {
  readonly id: string;
  readonly placement: string;
  readonly label: "Sponsored";
}

export function createAdSlot(id: string, placement: string): AdSlotDescriptor {
  if (id.length === 0 || placement.length === 0) {
    throw new Error("Ad slot id and placement must not be empty");
  }
  return Object.freeze({ id, placement, label: "Sponsored" });
}

export function createImpressionEvent(
  payload: AdImpressionPayload,
  occurredAt?: string,
): EventEnvelope<"ad.impression", AdImpressionPayload> {
  return createEvent(
    "ad.impression",
    payload,
    occurredAt === undefined ? { source: "ads" } : { source: "ads", occurredAt },
  );
}

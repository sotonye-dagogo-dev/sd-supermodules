/**
 * Shared ads types for slot contracts, fill results, providers, and tracking.
 */

export const AD_PLACEMENT_TYPES = [
  "feed_post",
  "comment_item",
  "gallery_card",
  "banner",
  "sidebar",
] as const;

export type AdPlacementType = (typeof AD_PLACEMENT_TYPES)[number];

export const AD_SLOT_STATES = ["empty", "loading", "filled", "failed"] as const;

export type AdSlotState = (typeof AD_SLOT_STATES)[number];

export interface AdSizeHints {
  readonly width?: number;
  readonly height?: number;
  readonly minHeight?: number;
  readonly aspectRatio?: string;
}

export interface AdTargetingContext {
  readonly page?: string;
  readonly categories?: readonly string[];
  readonly locale?: string;
  readonly viewerId?: string;
}

export interface AdSlotDescriptor {
  readonly id: string;
  readonly placement: AdPlacementType;
  readonly label: string;
  readonly sizeHints: AdSizeHints;
  readonly targetingContext: AdTargetingContext;
  readonly state: AdSlotState;
}

export interface AdCreative {
  readonly type: "image" | "text";
  readonly url?: string;
  readonly headline?: string;
  readonly body?: string;
  readonly altText?: string;
}

export interface AdNetworkScript {
  readonly src: string;
  readonly async?: boolean;
  readonly crossOrigin?: "anonymous" | "use-credentials";
  readonly id?: string;
  readonly inline?: string;
}

export interface AdNetworkUnit {
  readonly kind: "adsense" | "ad-manager";
  readonly clientId?: string;
  readonly adUnit?: string;
  readonly networkCode?: string;
  readonly format?: string;
  readonly responsive?: boolean;
}

export interface AdCandidate {
  readonly id: string;
  readonly provider: string;
  readonly slotId: string;
  readonly placement: AdPlacementType;
  readonly label: string;
  readonly sponsored: boolean;
  readonly reservedSize: AdSizeHints;
  readonly creative?: AdCreative;
  readonly targetUrl?: string;
  readonly markup?: string;
  readonly script?: AdNetworkScript;
  readonly network?: AdNetworkUnit;
  readonly metadata?: Readonly<Record<string, unknown>>;
}

export type AdFillReason =
  | "filled"
  | "no_fill"
  | "no_sources"
  | "all_failed"
  | "consent_required"
  | "ad_block_house_fallback";

export interface AdFillAttempt {
  readonly source: string;
  readonly status: "filled" | "empty" | "failed" | "timeout" | "skipped";
  readonly durationMs: number;
  readonly errorCode?: string;
  readonly message?: string;
}

export interface AdFillResult {
  readonly slotId: string;
  readonly placement: AdPlacementType;
  readonly state: "filled" | "empty" | "failed";
  readonly ad: AdCandidate | null;
  readonly source: string | null;
  readonly reason: AdFillReason;
  readonly attempts: readonly AdFillAttempt[];
}

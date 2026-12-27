import { loadConfig, loadServerConfig, type ServerConfig } from "@sd-supermodules/shared";
import { createAdSlot } from "../src/slot.js";
import type { AdFillProviderPayload } from "../src/fill.js";
import type {
  AdCandidate,
  AdSizeHints,
  AdSlotDescriptor,
  AdTargetingContext,
} from "../src/types.js";
import type { ConsentSnapshot } from "../src/consent.js";
import type { ScriptFetch, ScriptFetchResponse } from "../src/providers/network-script.js";

export const baseAdsConfig = loadConfig().ads;

export function createBaseSlot(
  id = "feed-top",
  placement: AdSlotDescriptor["placement"] = "feed_post",
  sizeHints: AdSizeHints = { width: 300, height: 250 },
  targetingContext: AdTargetingContext = {
    page: "/feed",
    categories: ["news"],
    locale: "en-NG",
    viewerId: "viewer-1",
  },
): AdSlotDescriptor {
  return createAdSlot(id, placement, { sizeHints, targetingContext });
}

export function basePayload(overrides: Partial<AdFillProviderPayload> = {}): AdFillProviderPayload {
  const slot = createBaseSlot();
  return {
    slot,
    context: slot.targetingContext,
    adsConfig: baseAdsConfig,
    now: "2026-12-27T10:00:00.000Z",
    ...overrides,
  };
}

const baseCandidate: AdCandidate = {
  id: "ad-1",
  provider: "house",
  slotId: "feed-top",
  placement: "feed_post",
  label: "Sponsored",
  sponsored: true,
  reservedSize: { width: 300, height: 250 },
  creative: {
    type: "text",
    headline: "Sample headline",
    body: "Sample body",
  },
  targetUrl: "https://example.test/landing",
};

export function createCandidate(overrides: Partial<AdCandidate> = {}): AdCandidate {
  return { ...baseCandidate, ...overrides };
}

export function allowedConsent(category = "advertising"): ConsentSnapshot {
  return { categories: { [category]: true } };
}

export function emptyConsent(category = "advertising"): ConsentSnapshot {
  return { categories: { [category]: false } };
}

export function createAdsServerConfig(
  providers: Record<string, { metadata?: Record<string, unknown> }>,
  slotMappings: Record<string, string> = {},
): Pick<ServerConfig, "ads" | "providers"> {
  return loadServerConfig({
    providers,
    ads: { slotMappings },
  });
}

export type ScriptInit = {
  readonly method?: string;
  readonly headers?: Record<string, string>;
  readonly signal?: AbortSignal;
};

export interface RecordedScriptCall {
  readonly url: string;
  readonly init?: ScriptInit;
}

export function createFakeScriptFetch(
  handler: (
    url: string,
    init?: ScriptInit,
  ) =>
    | { readonly status?: number; readonly body?: string }
    | Promise<{ readonly status?: number; readonly body?: string }>,
): { readonly fetch: ScriptFetch; readonly calls: readonly RecordedScriptCall[] } {
  const calls: RecordedScriptCall[] = [];
  const fetchImpl: ScriptFetch = async (url, init) => {
    calls.push(init === undefined ? { url } : { url, init });
    const result = await handler(url, init);
    const status = result.status ?? 200;
    const response: ScriptFetchResponse = {
      ok: status >= 200 && status < 300,
      status,
      text: async () => result.body ?? "",
    };
    return response;
  };
  return { fetch: fetchImpl, calls };
}

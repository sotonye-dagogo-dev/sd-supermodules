import {
  createAdSlot,
  createCategoryConsentAdapter,
  createFillEngine,
  createFrequencyCapService,
  createHouseAdsProvider,
  createMemoryClientStorage,
  createImpressionEvent,
  createTrackedClick,
  impressionDedupeKey,
  type AdCandidate,
  type AdFillProviderPayload,
  type AdFillResult,
  type AdPlacementType,
  type FrequencyCapService,
} from "@sd-supermodules/ads";
import {
  createMemoryAdsRepository,
  defineProvider,
  type AdsRepository,
} from "@sd-supermodules/shared";
import { FAKE_HOUSE_ADS } from "@sd-supermodules/playground-shared";

export const ADS_PLACEMENT_LIST: readonly AdPlacementType[] = Object.freeze([
  "banner",
  "sidebar",
  "feed_post",
  "comment_item",
  "gallery_card",
]);

export type AdsConsentMode = "off" | "analytics" | "all";

export interface AdsControls {
  readonly consentMode: AdsConsentMode;
  readonly adBlock: boolean;
  readonly slowSource: boolean;
  readonly networkMode: "fill" | "no-fill" | "fail";
  readonly houseMode: "fill" | "empty";
  readonly frequencyCap: number;
}

export const DEFAULT_ADS_CONTROLS: AdsControls = Object.freeze({
  consentMode: "off",
  adBlock: false,
  slowSource: false,
  networkMode: "fill",
  houseMode: "fill",
  frequencyCap: 10,
});

export interface AdsSlotView {
  readonly placement: AdPlacementType;
  readonly state: "empty" | "loading" | "filled" | "failed";
  readonly ad: AdCandidate | null;
  readonly reason: string;
  readonly source: string | null;
}

export interface AdsLogEvent {
  readonly name: string;
  readonly source: string;
  readonly detail: string;
  readonly dedupeKey?: string;
  readonly pageViewId?: string;
}

export interface AdsRepositorySession {
  readonly repo: AdsRepository;
  readonly ready: Promise<void>;
}

export function createAdsRepositorySession(): AdsRepositorySession {
  const repo = createMemoryAdsRepository();
  const ready = (async () => {
    for (const ad of FAKE_HOUSE_ADS) {
      await repo.saveAd({ ...ad, slotId: "*" });
    }
  })();
  return { repo, ready };
}

function fakeNetworkCandidate(
  slot: ReturnType<typeof createAdSlot>,
  provider: string,
): AdCandidate {
  return {
    id: `fake-network-${slot.placement}`,
    provider,
    slotId: slot.id,
    placement: slot.placement,
    label: "Sponsored",
    sponsored: true,
    reservedSize: slot.sizeHints,
    network: {
      kind: "adsense",
      clientId: "ca-test-fake",
      adUnit: "playground-fake-unit",
      format: "responsive",
      responsive: true,
    },
    metadata: { label: "Fake network ad (stand-in for AdSense)" },
  };
}

function createEmptyHouseProvider() {
  return defineProvider<AdFillProviderPayload, AdCandidate | null>({
    id: "house",
    kind: "ad-network",
    capabilities: ["fill"],
    isAvailable: () => true,
    async execute(request) {
      return { ok: true, providerId: "house", operation: request.operation, result: null };
    },
  });
}

function createNetworkProvider(
  id: string,
  controls: AdsControls,
  delayMs = 0,
  checkConsent = true,
) {
  return defineProvider<AdFillProviderPayload, AdCandidate | null>({
    id,
    kind: "ad-network",
    capabilities: ["fill"],
    isAvailable: () => true,
    async execute(request) {
      if (checkConsent && request.payload.consent?.categories.advertising !== true) {
        return { ok: true, providerId: id, operation: request.operation, result: null };
      }
      if (delayMs > 0) {
        await new Promise((resolve) => setTimeout(resolve, delayMs));
      }
      if (controls.networkMode === "fail") {
        return {
          ok: false,
          providerId: id,
          operation: request.operation,
          error: { code: "fake_network_error", message: "Fake network failure", retryable: false },
        };
      }
      if (controls.networkMode === "no-fill") {
        return { ok: true, providerId: id, operation: request.operation, result: null };
      }
      return {
        ok: true,
        providerId: id,
        operation: request.operation,
        result: fakeNetworkCandidate(request.payload.slot, id),
      };
    },
  });
}

export interface RunAdFillOptions {
  readonly repo: AdsRepository;
  readonly controls: AdsControls;
  readonly pageViewId: string;
  readonly frequencyService: FrequencyCapService;
  readonly impressionsSeen: Set<string>;
  readonly onLog: (event: AdsLogEvent) => void;
}

export interface RunAdFillResult {
  readonly slots: readonly AdsSlotView[];
  readonly firstResult: AdFillResult | null;
}

const PLACEMENT_SIZES: Record<AdPlacementType, number> = {
  banner: 180,
  sidebar: 260,
  feed_post: 200,
  comment_item: 140,
  gallery_card: 220,
};

export async function runAdFill(options: RunAdFillOptions): Promise<RunAdFillResult> {
  const { controls, repo } = options;
  const house =
    controls.houseMode === "empty"
      ? createEmptyHouseProvider()
      : createHouseAdsProvider({ storage: repo });
  const network = createNetworkProvider("fake-network", controls);
  const slow = createNetworkProvider("slow-network", controls, 120, false);
  const sourceOrder = controls.slowSource ? ["slow-network", "house"] : ["fake-network", "house"];
  const adsConfig = {
    sourceOrder,
    fillTimeoutMs: controls.slowSource ? 35 : 200,
    label: "Sponsored",
    consent: { category: "advertising", cookieName: "cookieConsent" },
    tracking: {
      viewabilityPercent: 50,
      viewabilityMs: 50,
      batchSize: 10,
      maxRetries: 2,
      retryDelayMs: 500,
    },
    frequencyCaps: {
      viewer: { maxImpressions: controls.frequencyCap, windowMs: 86_400_000 },
      session: { maxImpressions: controls.frequencyCap },
    },
    fallback: { houseOnNoFill: true, houseOnAdBlock: true },
    networkPolicy: { maxAdsPerPage: 5, reserveSpace: true },
    slotMappings: {},
  };
  const consentAdapter = createCategoryConsentAdapter({
    categories: {
      advertising: controls.consentMode === "all",
      analytics: controls.consentMode !== "off",
    },
  });
  const engine = createFillEngine({
    providers: [network, slow, house],
    adsConfig,
    timeoutMs: adsConfig.fillTimeoutMs,
    adBlockDetector: () => controls.adBlock,
    consent: consentAdapter.getSnapshot(),
  });

  const slots: AdsSlotView[] = [];
  let firstResult: AdFillResult | null = null;
  for (const placement of ADS_PLACEMENT_LIST) {
    const slot = createAdSlot(`playground-${placement}`, placement, {
      label: "Sponsored",
      sizeHints: { minHeight: PLACEMENT_SIZES[placement] },
      targetingContext: { page: "/playground", locale: "en-NG", viewerId: "viewer-fake" },
    });
    const result = await engine.fill(slot);
    if (firstResult === null) {
      firstResult = result;
    }
    const view: AdsSlotView = {
      placement,
      state: result.state,
      ad: result.ad,
      reason: result.reason,
      source: result.source,
    };
    slots.push(view);
    options.onLog({
      name: "ad.fill",
      source: "ads",
      detail: `${placement}: ${result.state} from ${result.source ?? "none"} (${result.reason})`,
      ...(result.ad === null
        ? {}
        : { dedupeKey: impressionDedupeKey(options.pageViewId, result.ad.id) }),
      pageViewId: options.pageViewId,
    });
    if (result.ad) {
      const dedupeKey = impressionDedupeKey(options.pageViewId, result.ad.id);
      if (options.impressionsSeen.has(dedupeKey)) {
        options.onLog({
          name: "ad.impression.skipped",
          source: "ads",
          detail: `Duplicate impression skipped for ${result.ad.id}`,
          dedupeKey,
          pageViewId: options.pageViewId,
        });
      } else {
        const decision = await options.frequencyService.check({
          viewerId: "viewer-fake",
          sessionId: "session-fake",
          slotId: slot.id,
          adId: result.ad.id,
        });
        if (!decision.allowed) {
          options.onLog({
            name: "ad.impression.skipped",
            source: "ads",
            detail: `Frequency cap ${decision.reason} stopped impression for ${result.ad.id}`,
            dedupeKey,
            pageViewId: options.pageViewId,
          });
        } else {
          await options.frequencyService.recordImpression({
            viewerId: "viewer-fake",
            sessionId: "session-fake",
            slotId: slot.id,
            adId: result.ad.id,
          });
          options.impressionsSeen.add(dedupeKey);
          const event = createImpressionEvent({
            adId: result.ad.id,
            slotId: result.ad.slotId,
            placement: result.ad.placement,
            provider: result.ad.provider,
            dedupeKey,
            pageViewId: options.pageViewId,
            viewerId: "viewer-fake",
          });
          options.onLog({
            name: event.name,
            source: event.source,
            detail: `Impression recorded for ${result.ad.id} after 50% viewability for ${adsConfig.tracking.viewabilityMs} ms`,
            dedupeKey,
            pageViewId: options.pageViewId,
          });
        }
      }
    }
  }
  return { slots: Object.freeze(slots), firstResult };
}

export function createClickEventForAd(
  ad: AdCandidate,
  pageViewId: string,
): {
  readonly name: string;
  readonly source: string;
  readonly dedupeKey: string;
  readonly pageViewId: string;
} {
  const event = createTrackedClick({ ad, pageViewId, viewerId: "viewer-fake" });
  const dedupeKey = event.payload.dedupeKey ?? "";
  return {
    name: event.name,
    source: event.source,
    dedupeKey,
    pageViewId: event.payload.pageViewId ?? pageViewId,
  };
}

export function createPlaygroundFrequencyService(config: AdsControls): FrequencyCapService {
  return createFrequencyCapService({
    config: {
      viewer: { maxImpressions: config.frequencyCap, windowMs: 86_400_000 },
      session: { maxImpressions: config.frequencyCap },
    },
    storage: createMemoryClientStorage(),
  });
}

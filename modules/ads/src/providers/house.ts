import {
  defineProvider,
  type AdRecord,
  type AdsRepository,
  type ProviderResponse,
} from "@sd-supermodules/shared";
import type { AdFillProviderAdapter, AdFillProviderPayload } from "../fill.js";
import { matchesTargeting } from "../targeting.js";
import type { AdCandidate, AdCreative } from "../types.js";

export interface HouseAdsProviderOptions {
  readonly storage: AdsRepository;
  readonly id?: string;
}

function toCreative(ad: AdRecord): AdCreative {
  const type = ad.creativeType ?? (ad.creativeUrl ? "image" : "text");
  return {
    type,
    ...(ad.creativeUrl === undefined ? {} : { url: ad.creativeUrl }),
    ...(ad.headline === undefined ? {} : { headline: ad.headline }),
    ...(ad.body === undefined ? {} : { body: ad.body }),
    ...(ad.altText === undefined ? {} : { altText: ad.altText }),
  };
}

function toCandidate(
  ad: AdRecord,
  payload: AdFillProviderPayload,
  providerId: string,
): AdCandidate {
  const hasCreative =
    ad.creativeUrl !== undefined || ad.headline !== undefined || ad.body !== undefined;
  return {
    id: ad.id,
    provider: providerId,
    slotId: payload.slot.id,
    placement: payload.slot.placement,
    label: payload.adsConfig.label,
    sponsored: true,
    reservedSize: payload.slot.sizeHints,
    ...(hasCreative ? { creative: toCreative(ad) } : {}),
    ...(ad.targetUrl === undefined ? {} : { targetUrl: ad.targetUrl }),
    metadata: {
      priority: ad.priority ?? 0,
      placements: ad.placements ?? [payload.slot.placement],
      provider: "house",
    },
  };
}

function sortAds(ads: readonly AdRecord[]): AdRecord[] {
  return [...ads].sort(
    (left, right) =>
      (right.priority ?? 0) - (left.priority ?? 0) || left.id.localeCompare(right.id),
  );
}

/**
 * House ads provider. Reads active ads through the host storage interface.
 */
export function createHouseAdsProvider(options: HouseAdsProviderOptions): AdFillProviderAdapter {
  const providerId = options.id ?? "house";
  return defineProvider<AdFillProviderPayload, AdCandidate | null>({
    id: providerId,
    kind: "ad-network",
    capabilities: ["fill"],
    isAvailable() {
      return true;
    },
    async execute(request): Promise<ProviderResponse<AdCandidate | null>> {
      if (request.operation !== "fill") {
        return {
          ok: false,
          providerId,
          operation: request.operation,
          error: {
            code: "unsupported_capability",
            message: `Provider ${providerId} does not support ${request.operation}`,
            retryable: false,
          },
        };
      }
      const payload = request.payload;
      const at = payload.now ?? new Date().toISOString();
      const page = await options.storage.listActiveAds(payload.slot.id, at, { limit: 200 });
      const matching = sortAds(
        page.items.filter((ad) => {
          if (ad.placements && ad.placements.length > 0) {
            if (!ad.placements.includes(payload.slot.placement)) return false;
          }
          return matchesTargeting(ad.targeting, payload.context);
        }),
      );
      const best = matching[0];
      return {
        ok: true,
        providerId,
        operation: request.operation,
        result: best ? toCandidate(best, payload, providerId) : null,
      };
    },
  });
}

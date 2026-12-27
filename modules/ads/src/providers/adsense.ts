import { defineProvider, type ProviderResponse, type ServerConfig } from "@sd-supermodules/shared";
import type { AdFillProviderAdapter, AdFillProviderPayload } from "../fill.js";
import type { AdCandidate } from "../types.js";
import {
  loadNetworkScript,
  type NetworkScriptLoadResult,
  type ScriptFetch,
} from "./network-script.js";

type AdsServerConfig = Pick<ServerConfig, "ads" | "providers">;

export interface AdSenseProviderOptions {
  readonly config: AdsServerConfig;
  readonly id?: string;
  readonly fetch?: ScriptFetch;
  readonly timeoutMs?: number;
}

function metadataString(
  config: AdsServerConfig,
  provider: string,
  key: string,
): string | undefined {
  const value = config.providers[provider]?.metadata?.[key];
  return typeof value === "string" && value.length > 0 ? value : undefined;
}

export function adSenseScriptUrl(clientId: string): string {
  return `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${encodeURIComponent(clientId)}`;
}

/**
 * Fetch the AdSense loader script after consent. The response text is not edited.
 */
export function loadAdSenseScript(options: {
  readonly config: AdsServerConfig;
  readonly consent: AdFillProviderPayload["consent"];
  readonly fetch?: ScriptFetch;
  readonly timeoutMs?: number;
}): Promise<NetworkScriptLoadResult> {
  const clientId = metadataString(options.config, "adsense", "clientId");
  if (!clientId) {
    return Promise.resolve({
      loaded: false,
      code: "network_error",
      message: "AdSense client id is not configured.",
    });
  }
  return loadNetworkScript({
    url: adSenseScriptUrl(clientId),
    consent: options.consent,
    category: options.config.ads.consent.category,
    ...(options.fetch === undefined ? {} : { fetch: options.fetch }),
    ...(options.timeoutMs === undefined ? {} : { timeoutMs: options.timeoutMs }),
  });
}

/**
 * AdSense display provider. Scripts load only after consent. Space is reserved
 * from the slot size hints so the page does not shift.
 */
export function createAdSenseProvider(options: AdSenseProviderOptions): AdFillProviderAdapter {
  const providerId = options.id ?? "adsense";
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
      const category = payload.adsConfig.consent.category;
      if (payload.consent?.categories[category] !== true) {
        return {
          ok: false,
          providerId,
          operation: request.operation,
          error: {
            code: "consent_required",
            message: `Consent for ${category} is required before AdSense can load.`,
            retryable: false,
          },
        };
      }
      const clientId = metadataString(options.config, "adsense", "clientId");
      if (!clientId) {
        return {
          ok: false,
          providerId,
          operation: request.operation,
          error: {
            code: "provider_not_configured",
            message: "AdSense client id is not configured.",
            retryable: false,
          },
        };
      }
      const adUnit = options.config.ads.slotMappings[payload.slot.id];
      if (!adUnit) {
        return {
          ok: false,
          providerId,
          operation: request.operation,
          error: {
            code: "slot_not_mapped",
            message: `Slot ${payload.slot.id} has no AdSense ad unit mapping.`,
            retryable: false,
          },
        };
      }
      const candidate: AdCandidate = {
        id: `adsense-${payload.slot.id}-${adUnit}`,
        provider: providerId,
        slotId: payload.slot.id,
        placement: payload.slot.placement,
        label: payload.adsConfig.label,
        sponsored: true,
        reservedSize: payload.slot.sizeHints,
        script: {
          src: adSenseScriptUrl(clientId),
          async: true,
          crossOrigin: "anonymous",
        },
        network: {
          kind: "adsense",
          clientId,
          adUnit,
          format: "auto",
          responsive: true,
        },
        metadata: { network: "adsense" },
      };
      return { ok: true, providerId, operation: request.operation, result: candidate };
    },
  });
}

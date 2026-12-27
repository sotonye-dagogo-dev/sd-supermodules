import { defineProvider, type ProviderResponse, type ServerConfig } from "@sd-supermodules/shared";
import type { AdFillProviderAdapter, AdFillProviderPayload } from "../fill.js";
import type { AdCandidate } from "../types.js";
import {
  loadNetworkScript,
  type NetworkScriptLoadResult,
  type ScriptFetch,
} from "./network-script.js";

type AdsServerConfig = Pick<ServerConfig, "ads" | "providers">;

export interface AdManagerProviderOptions {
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

export const AD_MANAGER_SCRIPT_URL = "https://securepubads.g.doubleclick.net/tag/js/gpt.js";

function resolveAdUnitPath(mapping: string, networkCode: string): string {
  if (mapping.startsWith("/")) return mapping;
  return `/${networkCode}/${mapping}`;
}

/**
 * Fetch the Google Publisher Tag script after consent. The response text is not edited.
 */
export function loadAdManagerScript(options: {
  readonly config: AdsServerConfig;
  readonly consent: AdFillProviderPayload["consent"];
  readonly fetch?: ScriptFetch;
  readonly timeoutMs?: number;
}): Promise<NetworkScriptLoadResult> {
  return loadNetworkScript({
    url: AD_MANAGER_SCRIPT_URL,
    consent: options.consent,
    category: options.config.ads.consent.category,
    ...(options.fetch === undefined ? {} : { fetch: options.fetch }),
    ...(options.timeoutMs === undefined ? {} : { timeoutMs: options.timeoutMs }),
  });
}

/**
 * Ad Manager free tier provider. Slot mapping comes from ads config.
 * Scripts load only after consent and space is reserved.
 */
export function createAdManagerProvider(options: AdManagerProviderOptions): AdFillProviderAdapter {
  const providerId = options.id ?? "ad-manager";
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
            message: `Consent for ${category} is required before Ad Manager can load.`,
            retryable: false,
          },
        };
      }
      const networkCode =
        metadataString(options.config, "ad-manager", "networkCode") ??
        metadataString(options.config, "adManager", "networkCode");
      if (!networkCode) {
        return {
          ok: false,
          providerId,
          operation: request.operation,
          error: {
            code: "provider_not_configured",
            message: "Ad Manager network code is not configured.",
            retryable: false,
          },
        };
      }
      const mapping = options.config.ads.slotMappings[payload.slot.id];
      if (!mapping) {
        return {
          ok: false,
          providerId,
          operation: request.operation,
          error: {
            code: "slot_not_mapped",
            message: `Slot ${payload.slot.id} has no Ad Manager ad unit mapping.`,
            retryable: false,
          },
        };
      }
      const adUnit = resolveAdUnitPath(mapping, networkCode);
      const sizes =
        payload.slot.sizeHints.width && payload.slot.sizeHints.height
          ? [payload.slot.sizeHints.width, payload.slot.sizeHints.height]
          : [300, 250];
      const candidate: AdCandidate = {
        id: `ad-manager-${payload.slot.id}-${adUnit}`,
        provider: providerId,
        slotId: payload.slot.id,
        placement: payload.slot.placement,
        label: payload.adsConfig.label,
        sponsored: true,
        reservedSize: payload.slot.sizeHints,
        script: {
          src: AD_MANAGER_SCRIPT_URL,
          async: true,
          inline: `window.googletag = window.googletag || {cmd: []}; googletag.cmd.push(function(){ googletag.defineSlot(${JSON.stringify(adUnit)}, ${JSON.stringify(sizes)}, ${JSON.stringify(payload.slot.id)}).addService(googletag.pubads()); googletag.enableServices(); });`,
        },
        network: {
          kind: "ad-manager",
          adUnit,
          networkCode,
          format: "fixed",
          responsive: false,
        },
        metadata: { network: "ad-manager" },
      };
      return { ok: true, providerId, operation: request.operation, result: candidate };
    },
  });
}

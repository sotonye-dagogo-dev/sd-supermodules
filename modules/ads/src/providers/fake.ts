import { defineProvider, type ProviderResponse } from "@sd-supermodules/shared";
import type { AdFillProviderAdapter, AdFillProviderPayload } from "../fill.js";
import type { AdCandidate } from "../types.js";

export interface FakeAdsProviderOptions {
  readonly id?: string;
  readonly available?: boolean;
  readonly failWith?: {
    readonly code: string;
    readonly message: string;
    readonly retryable?: boolean;
  };
  readonly delayMs?: number;
  readonly result?: AdCandidate | null;
  readonly onExecute?: (payload: AdFillProviderPayload) => void;
}

/**
 * Deterministic fake ads provider for tests. It never calls the network.
 */
export function createFakeAdsProvider(options: FakeAdsProviderOptions = {}): AdFillProviderAdapter {
  const providerId = options.id ?? "fake";
  const available = options.available ?? true;
  return defineProvider<AdFillProviderPayload, AdCandidate | null>({
    id: providerId,
    kind: "ad-network",
    capabilities: ["fill"],
    isAvailable() {
      return available;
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
      if (options.delayMs !== undefined) {
        await new Promise((resolve) => setTimeout(resolve, options.delayMs));
      }
      options.onExecute?.(request.payload);
      if (options.failWith) {
        return {
          ok: false,
          providerId,
          operation: request.operation,
          error: {
            code: options.failWith.code,
            message: options.failWith.message,
            retryable: options.failWith.retryable ?? false,
          },
        };
      }
      if (options.result !== undefined) {
        return {
          ok: true,
          providerId,
          operation: request.operation,
          result: options.result,
        };
      }
      return {
        ok: true,
        providerId,
        operation: request.operation,
        result: {
          id: `fake-${providerId}-${request.payload.slot.id}`,
          provider: providerId,
          slotId: request.payload.slot.id,
          placement: request.payload.slot.placement,
          label: request.payload.adsConfig.label,
          sponsored: true,
          reservedSize: request.payload.slot.sizeHints,
          creative: {
            type: "text",
            headline: "Fake ad headline",
            body: "Fake ad body",
          },
          targetUrl: "https://example.test/fake-ad",
        },
      };
    },
  });
}

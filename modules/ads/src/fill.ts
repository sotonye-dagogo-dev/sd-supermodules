/**
 * Fill engine. Walks a configured waterfall of ad providers. Each source gets
 * a timeout. Failures and timeouts move to the next source.
 */

import type { AdsConfig, ProviderAdapter, ProviderResponse } from "@sd-supermodules/shared";
import type { ConsentSnapshot } from "./consent.js";
import { validateAdSlot } from "./slot.js";
import type {
  AdCandidate,
  AdFillAttempt,
  AdFillReason,
  AdFillResult,
  AdSlotDescriptor,
  AdTargetingContext,
} from "./types.js";

export interface AdFillProviderPayload {
  readonly slot: AdSlotDescriptor;
  readonly context: AdTargetingContext;
  readonly adsConfig: AdsConfig;
  readonly consent?: ConsentSnapshot;
  readonly now?: string;
}

export type AdFillProviderAdapter = ProviderAdapter<AdFillProviderPayload, AdCandidate | null>;

export interface FillEngineOptions {
  readonly providers: readonly AdFillProviderAdapter[];
  readonly adsConfig: AdsConfig;
  readonly timeoutMs?: number;
  readonly adBlockDetector?: () => boolean | Promise<boolean>;
  readonly consent?: ConsentSnapshot;
  readonly now?: () => string;
}

export interface FillEngine {
  fill(slot: AdSlotDescriptor, context?: AdTargetingContext): Promise<AdFillResult>;
}

type ExecuteOutcome =
  | {
      readonly kind: "response";
      readonly response: ProviderResponse<AdCandidate | null>;
      readonly durationMs: number;
    }
  | { readonly kind: "error"; readonly message: string; readonly durationMs: number }
  | { readonly kind: "timeout"; readonly durationMs: number };

async function executeWithTimeout(
  adapter: AdFillProviderAdapter,
  payload: AdFillProviderPayload,
  timeoutMs: number,
): Promise<ExecuteOutcome> {
  const controller = new AbortController();
  const startedAt = Date.now();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeoutPromise = new Promise<ExecuteOutcome>((resolve) => {
    timer = setTimeout(() => {
      controller.abort();
      resolve({ kind: "timeout", durationMs: Date.now() - startedAt });
    }, timeoutMs);
  });
  const requestPromise = Promise.resolve()
    .then(() =>
      adapter.execute({
        operation: "fill",
        payload,
        signal: controller.signal,
      }),
    )
    .then(
      (response): ExecuteOutcome => ({
        kind: "response",
        response,
        durationMs: Date.now() - startedAt,
      }),
      (error: unknown): ExecuteOutcome => ({
        kind: "error",
        message: error instanceof Error ? error.message : "Provider call failed",
        durationMs: Date.now() - startedAt,
      }),
    );
  const outcome = await Promise.race([requestPromise, timeoutPromise]);
  if (timer !== undefined) clearTimeout(timer);
  return outcome;
}

function mergeContext(
  slot: AdSlotDescriptor,
  context: AdTargetingContext | undefined,
): AdTargetingContext {
  return {
    ...slot.targetingContext,
    ...(context ?? {}),
  };
}

function attemptWith(
  base: Omit<AdFillAttempt, "status" | "durationMs"> & {
    readonly status: AdFillAttempt["status"];
    readonly durationMs: number;
    readonly errorCode?: string;
    readonly message?: string;
  },
): AdFillAttempt {
  return {
    source: base.source,
    status: base.status,
    durationMs: base.durationMs,
    ...(base.errorCode === undefined ? {} : { errorCode: base.errorCode }),
    ...(base.message === undefined ? {} : { message: base.message }),
  };
}

function buildSourceOrder(config: AdsConfig, adBlocked: boolean): string[] {
  const order = [...config.sourceOrder];
  if (adBlocked && config.fallback.houseOnAdBlock) {
    return order.includes("house") ? ["house"] : ["house"];
  }
  if (config.fallback.houseOnNoFill && !order.includes("house")) {
    order.push("house");
  }
  return order;
}

export function createFillEngine(options: FillEngineOptions): FillEngine {
  const providerMap = new Map(options.providers.map((provider) => [provider.id, provider]));
  const timeoutMs = options.timeoutMs ?? options.adsConfig.fillTimeoutMs;
  const now = options.now ?? (() => new Date().toISOString());

  return {
    async fill(slot, contextOverride) {
      const validation = validateAdSlot(slot);
      if (!validation.valid) {
        const first = validation.issues[0];
        throw new Error(
          `Invalid ad slot: ${first?.path ?? "slot"}: ${first?.message ?? "invalid"}`,
        );
      }
      const context = mergeContext(slot, contextOverride);
      const adBlocked = options.adBlockDetector ? await options.adBlockDetector() : false;
      const order = buildSourceOrder(options.adsConfig, adBlocked);
      const attempts: AdFillAttempt[] = [];

      if (order.length === 0) {
        return {
          slotId: slot.id,
          placement: slot.placement,
          state: "empty",
          ad: null,
          source: null,
          reason: "no_sources",
          attempts: Object.freeze([]),
        };
      }

      for (const sourceId of order) {
        const provider = providerMap.get(sourceId);
        if (!provider) {
          attempts.push(
            attemptWith({
              source: sourceId,
              status: "failed",
              durationMs: 0,
              errorCode: "provider_not_configured",
              message: `No ad provider is configured for ${sourceId}`,
            }),
          );
          continue;
        }
        const available = await Promise.resolve(provider.isAvailable()).catch(() => false);
        if (!available) {
          attempts.push(
            attemptWith({
              source: sourceId,
              status: "skipped",
              durationMs: 0,
              errorCode: "provider_unavailable",
              message: `Provider ${sourceId} is not available`,
            }),
          );
          continue;
        }
        const payload: AdFillProviderPayload = {
          slot,
          context,
          adsConfig: options.adsConfig,
          ...(options.consent === undefined ? {} : { consent: options.consent }),
          now: now(),
        };
        const outcome = await executeWithTimeout(provider, payload, timeoutMs);
        if (outcome.kind === "timeout") {
          attempts.push(
            attemptWith({
              source: sourceId,
              status: "timeout",
              durationMs: outcome.durationMs,
              errorCode: "timeout",
              message: `Provider ${sourceId} timed out after ${timeoutMs} ms`,
            }),
          );
          continue;
        }
        if (outcome.kind === "error") {
          attempts.push(
            attemptWith({
              source: sourceId,
              status: "failed",
              durationMs: outcome.durationMs,
              errorCode: "provider_error",
              message: outcome.message,
            }),
          );
          continue;
        }
        const response = outcome.response;
        if (!response.ok || response.result === null || response.result === undefined) {
          const errorCode = response.error?.code ?? "no_fill";
          attempts.push(
            attemptWith({
              source: sourceId,
              status: response.error ? "failed" : "empty",
              durationMs: outcome.durationMs,
              errorCode,
              message: response.error?.message ?? "Provider returned no ad",
            }),
          );
          continue;
        }
        const ad = response.result;
        attempts.push(
          attemptWith({
            source: sourceId,
            status: "filled",
            durationMs: outcome.durationMs,
          }),
        );
        const reason: AdFillReason =
          adBlocked && configHouseFallback(options.adsConfig)
            ? "ad_block_house_fallback"
            : "filled";
        return {
          slotId: slot.id,
          placement: slot.placement,
          state: "filled",
          ad: Object.freeze({
            ...ad,
            label: ad.label.length > 0 ? ad.label : options.adsConfig.label,
            sponsored: true,
          }),
          source: sourceId,
          reason,
          attempts: Object.freeze(attempts),
        };
      }

      const allFailed =
        attempts.length > 0 &&
        attempts.every(
          (attempt) =>
            attempt.status === "failed" ||
            attempt.status === "timeout" ||
            attempt.status === "skipped",
        );
      return {
        slotId: slot.id,
        placement: slot.placement,
        state: allFailed ? "failed" : "empty",
        ad: null,
        source: null,
        reason: allFailed ? "all_failed" : "no_fill",
        attempts: Object.freeze(attempts),
      };
    },
  };
}

function configHouseFallback(config: AdsConfig): boolean {
  return config.fallback.houseOnAdBlock;
}

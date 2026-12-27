import {
  createEvent,
  type AdClickPayload,
  type AdImpressionPayload,
  type AnyEvent,
  type EventEnvelope,
} from "@sd-supermodules/shared";
import type { AdCandidate } from "./types.js";

export interface TrackingConfig {
  readonly viewabilityPercent: number;
  readonly viewabilityMs: number;
  readonly batchSize: number;
  readonly maxRetries: number;
  readonly retryDelayMs: number;
}

export function impressionDedupeKey(pageViewId: string, adId: string): string {
  return `impression:${pageViewId}:${adId}`;
}

export function clickDedupeKey(pageViewId: string, slotId: string, adId: string): string {
  return `click:${pageViewId}:${slotId}:${adId}`;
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

export function createClickEvent(
  payload: AdClickPayload,
  occurredAt?: string,
): EventEnvelope<"ad.click", AdClickPayload> {
  return createEvent(
    "ad.click",
    payload,
    occurredAt === undefined ? { source: "ads" } : { source: "ads", occurredAt },
  );
}

export interface ViewabilityObservation {
  readonly ad: AdCandidate;
  readonly ratio: number;
  readonly atMs: number;
  readonly pageViewId: string;
  readonly viewerId?: string;
}

export interface ViewabilityTrackerOptions {
  readonly thresholdPercent?: number;
  readonly durationMs?: number;
  readonly config?: Pick<TrackingConfig, "viewabilityPercent" | "viewabilityMs">;
  readonly now?: (observation: ViewabilityObservation) => string;
}

export interface ViewabilityTracker {
  observe(
    observation: ViewabilityObservation,
  ): EventEnvelope<"ad.impression", AdImpressionPayload> | null;
  reset(): void;
}

/**
 * A slot reports visible ratio samples. An impression fires after the ratio
 * stays at or above the configured percent for the configured duration.
 * One impression per ad per page view is enforced with a dedupe key.
 */
export function createViewabilityTracker(
  options: ViewabilityTrackerOptions = {},
): ViewabilityTracker {
  const thresholdPercent = options.thresholdPercent ?? options.config?.viewabilityPercent ?? 50;
  const durationMs = options.durationMs ?? options.config?.viewabilityMs ?? 1000;
  const visibleSince = new Map<string, number>();
  const fired = new Set<string>();

  return {
    observe(observation) {
      const adKey = `${observation.pageViewId}:${observation.ad.id}`;
      if (observation.ratio * 100 < thresholdPercent) {
        visibleSince.delete(adKey);
        return null;
      }
      const start = visibleSince.get(adKey);
      if (start === undefined) {
        visibleSince.set(adKey, observation.atMs);
        if (durationMs > 0) return null;
      }
      const visibleFor = start === undefined ? 0 : observation.atMs - start;
      if (visibleFor < durationMs) return null;
      const dedupeKey = impressionDedupeKey(observation.pageViewId, observation.ad.id);
      if (fired.has(dedupeKey)) return null;
      fired.add(dedupeKey);
      const payload: AdImpressionPayload = {
        adId: observation.ad.id,
        slotId: observation.ad.slotId,
        placement: observation.ad.placement,
        provider: observation.ad.provider,
        dedupeKey,
        pageViewId: observation.pageViewId,
        ...(observation.viewerId === undefined ? {} : { viewerId: observation.viewerId }),
      };
      return createImpressionEvent(payload, options.now?.(observation));
    },
    reset() {
      visibleSince.clear();
      fired.clear();
    },
  };
}

export interface CreateTrackedClickOptions {
  readonly ad: AdCandidate;
  readonly pageViewId: string;
  readonly viewerId?: string;
  readonly occurredAt?: string;
}

export function createTrackedClick(
  options: CreateTrackedClickOptions,
): EventEnvelope<"ad.click", AdClickPayload> {
  const payload: AdClickPayload = {
    adId: options.ad.id,
    slotId: options.ad.slotId,
    placement: options.ad.placement,
    provider: options.ad.provider,
    dedupeKey: clickDedupeKey(options.pageViewId, options.ad.slotId, options.ad.id),
    pageViewId: options.pageViewId,
    ...(options.viewerId === undefined ? {} : { viewerId: options.viewerId }),
  };
  return createClickEvent(payload, options.occurredAt);
}

export interface AdEventBatcherOptions {
  readonly batchSize: number;
  readonly maxRetries: number;
  readonly retryDelayMs: number;
  readonly send: (events: readonly AnyEvent[]) => Promise<void> | void;
  readonly sleep?: (ms: number) => Promise<void>;
}

export interface BatchFlushResult {
  readonly sent: number;
  readonly failed: number;
  readonly remaining: number;
  readonly attempts: number;
}

export interface AdEventBatcher {
  enqueue(event: AnyEvent): void;
  pending(): readonly AnyEvent[];
  flush(): Promise<BatchFlushResult>;
}

const defaultSleep = (ms: number): Promise<void> =>
  new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Batch ad events. A failed batch retries with bounded backoff and stays
 * queued when all retries fail.
 */
export function createAdEventBatcher(options: AdEventBatcherOptions): AdEventBatcher {
  const queue: AnyEvent[] = [];
  const sleep = options.sleep ?? defaultSleep;
  return {
    enqueue(event) {
      queue.push(event);
    },
    pending() {
      return Object.freeze([...queue]);
    },
    async flush() {
      let sent = 0;
      let attemptsTotal = 0;
      while (queue.length > 0) {
        const batch = queue.slice(0, options.batchSize);
        let attempts = 0;
        let success = false;
        let lastError: unknown;
        while (attempts <= options.maxRetries && !success) {
          attempts += 1;
          attemptsTotal += 1;
          try {
            await options.send(batch);
            success = true;
          } catch (error) {
            lastError = error;
            if (attempts <= options.maxRetries) {
              await sleep(options.retryDelayMs * attempts);
            }
          }
        }
        if (!success) {
          void lastError;
          return {
            sent,
            failed: batch.length,
            remaining: queue.length,
            attempts: attemptsTotal,
          };
        }
        queue.splice(0, batch.length);
        sent += batch.length;
      }
      return { sent, failed: 0, remaining: 0, attempts: attemptsTotal };
    },
  };
}

/**
 * Controls for ad frequency caps, targeting, and ad-block fallback.
 */

import type { AdsConfig } from "@sd-supermodules/shared";
export { matchesTargeting } from "./targeting.js";

export interface ClientStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem?(key: string): void;
}

export function createMemoryClientStorage(initial: Record<string, string> = {}): ClientStorage {
  const values = new Map(Object.entries(initial));
  return {
    getItem(key) {
      return values.get(key) ?? null;
    },
    setItem(key, value) {
      values.set(key, value);
    },
    removeItem(key) {
      values.delete(key);
    },
  };
}

export type FrequencyCapConfig = AdsConfig["frequencyCaps"];

export interface FrequencyCheckInput {
  readonly viewerId?: string;
  readonly sessionId?: string;
  readonly slotId?: string;
  readonly adId?: string;
}

export type FrequencyCapDecision =
  | { readonly allowed: true }
  | { readonly allowed: false; readonly reason: "viewer_cap" | "session_cap" | "server_denied" };

export interface FrequencyCapServiceOptions {
  readonly config: FrequencyCapConfig;
  readonly storage: ClientStorage;
  readonly now?: () => number;
  readonly serverCheck?: (input: FrequencyCheckInput) => boolean | Promise<boolean>;
}

export interface FrequencyCapService {
  check(input: FrequencyCheckInput): Promise<FrequencyCapDecision>;
  recordImpression(input: FrequencyCheckInput): Promise<void>;
}

interface CounterRecord {
  count: number;
  windowStart: number;
}

function readCounter(storage: ClientStorage, key: string): CounterRecord | null {
  try {
    const raw = storage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<CounterRecord>;
    if (
      typeof parsed.count === "number" &&
      Number.isSafeInteger(parsed.count) &&
      parsed.count >= 0 &&
      typeof parsed.windowStart === "number"
    ) {
      return { count: parsed.count, windowStart: parsed.windowStart };
    }
  } catch {
    return null;
  }
  return null;
}

function writeCounter(storage: ClientStorage, key: string, record: CounterRecord): void {
  try {
    storage.setItem(key, JSON.stringify(record));
  } catch {
    // Client storage may be full or blocked. Do not break ad rendering.
  }
}

const VIEWER_PREFIX = "sd-ads:viewer:";
const SESSION_PREFIX = "sd-ads:session:";

/**
 * Frequency caps per viewer and per session. Client storage is the primary
 * store. A host can add an optional server check.
 */
export function createFrequencyCapService(
  options: FrequencyCapServiceOptions,
): FrequencyCapService {
  const now = options.now ?? (() => Date.now());
  const { viewer, session } = options.config;

  const viewerCount = (viewerId: string, at: number): number => {
    if (viewer.maxImpressions <= 0) return 0;
    const record = readCounter(options.storage, `${VIEWER_PREFIX}${viewerId}`);
    if (!record) return 0;
    if (at - record.windowStart >= viewer.windowMs) return 0;
    return record.count;
  };

  const sessionCount = (sessionId: string): number => {
    if (session.maxImpressions <= 0) return 0;
    const record = readCounter(options.storage, `${SESSION_PREFIX}${sessionId}`);
    return record?.count ?? 0;
  };

  return {
    async check(input) {
      if (input.viewerId !== undefined) {
        if (
          viewerCount(input.viewerId, now()) >= viewer.maxImpressions &&
          viewer.maxImpressions > 0
        ) {
          return { allowed: false, reason: "viewer_cap" };
        }
      }
      if (input.sessionId !== undefined) {
        if (sessionCount(input.sessionId) >= session.maxImpressions && session.maxImpressions > 0) {
          return { allowed: false, reason: "session_cap" };
        }
      }
      if (options.serverCheck) {
        try {
          const allowed = await options.serverCheck(input);
          if (!allowed) {
            return { allowed: false, reason: "server_denied" };
          }
        } catch {
          return { allowed: false, reason: "server_denied" };
        }
      }
      return { allowed: true };
    },
    async recordImpression(input) {
      const at = now();
      if (input.viewerId !== undefined && viewer.maxImpressions > 0) {
        const key = `${VIEWER_PREFIX}${input.viewerId}`;
        const previous = readCounter(options.storage, key);
        const current =
          previous && at - previous.windowStart < viewer.windowMs
            ? { count: previous.count + 1, windowStart: previous.windowStart }
            : { count: 1, windowStart: at };
        writeCounter(options.storage, key, current);
      }
      if (input.sessionId !== undefined && session.maxImpressions > 0) {
        const key = `${SESSION_PREFIX}${input.sessionId}`;
        const previous = readCounter(options.storage, key);
        writeCounter(options.storage, key, { count: (previous?.count ?? 0) + 1, windowStart: at });
      }
    },
  };
}

export type AdBlockProbe = () => boolean | Promise<boolean>;

/**
 * Convert a host probe or detector into an ad-block check. Errors count as
 * not blocked so the page still renders.
 */
export function createAdBlockDetector(probe: AdBlockProbe): () => Promise<boolean> {
  return async () => {
    try {
      return (await probe()) === true;
    } catch {
      return false;
    }
  };
}

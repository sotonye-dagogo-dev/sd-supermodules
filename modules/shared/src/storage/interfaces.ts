import type { AnyEvent } from "../events/events.js";
import type { LedgerEntry, LedgerTransaction } from "../ledger/ledger.js";

export interface ListOptions {
  readonly limit?: number;
  readonly cursor?: string;
}

export interface Page<T> {
  readonly items: readonly T[];
  readonly nextCursor: string | null;
}

export interface EntityRepository<T> {
  get(id: string): Promise<T | null>;
  list(options?: ListOptions): Promise<Page<T>>;
  save(entity: T): Promise<T>;
  delete(id: string): Promise<void>;
}

export interface LedgerRepository {
  appendTransaction(transaction: LedgerTransaction): Promise<void>;
  getTransaction(id: string): Promise<LedgerTransaction | null>;
  listEntries(accountId?: string, options?: ListOptions): Promise<Page<LedgerEntry>>;
}

export type AdStatus = "draft" | "active" | "paused" | "ended";

export interface AdTargeting {
  readonly pages?: readonly string[];
  readonly categories?: readonly string[];
  readonly locales?: readonly string[];
}

export interface AdRecord {
  readonly id: string;
  readonly slotId: string;
  readonly provider: string;
  readonly status: AdStatus;
  readonly startsAt: string;
  readonly endsAt?: string;
  readonly creativeUrl?: string;
  readonly targetUrl?: string;
  readonly creativeType?: "image" | "text";
  readonly headline?: string;
  readonly body?: string;
  readonly altText?: string;
  readonly placements?: readonly string[];
  readonly priority?: number;
  readonly targeting?: AdTargeting;
  readonly createdAt?: string;
  readonly updatedAt?: string;
}

export interface AdEventRecord {
  readonly id: string;
  readonly adId: string;
  readonly slotId: string;
  readonly type: "impression" | "click";
  readonly occurredAt: string;
  readonly dedupeKey?: string;
  readonly placement?: string;
  readonly provider?: string;
  readonly viewerId?: string;
  readonly pageViewId?: string;
}

export interface AdsRepository {
  saveAd(ad: AdRecord): Promise<AdRecord>;
  getAd(id: string): Promise<AdRecord | null>;
  listAds(options?: ListOptions): Promise<Page<AdRecord>>;
  listActiveAds(slotId: string, at: string, options?: ListOptions): Promise<Page<AdRecord>>;
  appendEvent(event: AdEventRecord): Promise<AdEventRecord>;
  listEvents(adId: string, options?: ListOptions): Promise<Page<AdEventRecord>>;
}

export interface EventsRepository {
  append(event: AnyEvent): Promise<AnyEvent>;
  list(options?: ListOptions): Promise<Page<AnyEvent>>;
}

export interface StorageAdapter {
  readonly ledger: LedgerRepository;
  readonly ads: AdsRepository;
  readonly events: EventsRepository;
}

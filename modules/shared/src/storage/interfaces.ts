import type { AnyEvent } from "../events/events.js";
import type { LedgerAccount, LedgerEntry, LedgerTransaction } from "../ledger/ledger.js";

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
  ensureAccount?(account: LedgerAccount): Promise<void>;
  appendTransaction(transaction: LedgerTransaction): Promise<void>;
  getTransaction(id: string): Promise<LedgerTransaction | null>;
  listEntries(accountId?: string, options?: ListOptions): Promise<Page<LedgerEntry>>;
  getAccountBalance(accountId: string, normal?: "debit" | "credit"): Promise<number>;
}

export type IdempotencyStatus = "pending" | "completed" | "failed";

export interface IdempotencyRecord {
  readonly scope: string;
  readonly key: string;
  readonly requestHash: string;
  readonly resultReference: string | null;
  readonly status: IdempotencyStatus;
  readonly createdAt: string;
}

export interface IdempotencyRepository {
  get(scope: string, key: string): Promise<IdempotencyRecord | null>;
  insertIfAbsent(record: IdempotencyRecord): Promise<boolean>;
  save(record: IdempotencyRecord): Promise<IdempotencyRecord>;
}

export interface WalletBalanceRecord {
  readonly accountId: string;
  readonly currency: string;
  readonly balanceMinor: number;
  readonly updatedAt: string;
}

export interface WalletBalancesRepository {
  lock(accountId: string, currency: string, updatedAt: string): Promise<WalletBalanceRecord>;
  get(accountId: string): Promise<WalletBalanceRecord | null>;
  save(balance: WalletBalanceRecord): Promise<WalletBalanceRecord>;
  list(options?: ListOptions): Promise<Page<WalletBalanceRecord>>;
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

export interface TransactionOptions {
  /**
   * Use repeatable_read for multi-statement read snapshots such as reconciliation.
   * The default read_committed keeps row-lock transactions simple.
   */
  readonly isolation?: "read_committed" | "repeatable_read";
}

export interface StorageAdapter {
  readonly ledger: LedgerRepository;
  readonly balances: WalletBalancesRepository;
  readonly idempotency: IdempotencyRepository;
  readonly ads: AdsRepository;
  readonly events: EventsRepository;
  withTransaction<T>(
    work: (storage: StorageAdapter) => Promise<T>,
    options?: TransactionOptions,
  ): Promise<T>;
}

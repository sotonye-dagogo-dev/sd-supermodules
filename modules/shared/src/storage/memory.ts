import type {
  AdEventRecord,
  AdRecord,
  AdsRepository,
  EventsRepository,
  IdempotencyRecord,
  IdempotencyRepository,
  LedgerRepository,
  ListOptions,
  Page,
  StorageAdapter,
  TransactionOptions,
  WalletBalanceRecord,
  WalletBalancesRepository,
} from "./interfaces.js";
import type { AnyEvent } from "../events/events.js";
import type { LedgerAccount, LedgerEntry, LedgerTransaction } from "../ledger/ledger.js";

function paginate<T>(items: readonly T[], options: ListOptions = {}): Page<T> {
  const limit = options.limit ?? 25;
  if (!Number.isSafeInteger(limit) || limit < 1 || limit > 200) {
    throw new Error("limit must be an integer from 1 to 200");
  }
  const start = options.cursor ? Number.parseInt(options.cursor, 10) : 0;
  if (!Number.isInteger(start) || start < 0) {
    throw new Error("cursor must be a non-negative integer string");
  }
  const slice = items.slice(start, start + limit);
  const next = start + slice.length;
  return {
    items: Object.freeze(slice.map((item) => structuredClone(item))),
    nextCursor: next < items.length ? String(next) : null,
  };
}

function cloneRecord<T>(value: T): T {
  return structuredClone(value);
}

function freezeCopy<T>(value: T): T {
  return Object.freeze(structuredClone(value));
}

function idempotencyMapKey(scope: string, key: string): string {
  return `${scope}\u0000${key}`;
}

function assertBalancedTransaction(transaction: LedgerTransaction): void {
  let debits = 0;
  let credits = 0;
  for (const entry of transaction.entries) {
    if (entry.direction === "debit") {
      debits += entry.amount;
    } else {
      credits += entry.amount;
    }
  }
  if (debits !== credits) {
    throw new Error(`ledger transaction ${transaction.id} is not balanced`);
  }
}

interface SharedMemoryState {
  readonly transactions: Map<string, LedgerTransaction>;
  readonly entries: LedgerEntry[];
  readonly accounts: Map<string, LedgerAccount>;
  readonly balances: Map<string, WalletBalanceRecord>;
  readonly idempotency: Map<string, IdempotencyRecord>;
  readonly ads: Map<string, AdRecord>;
  readonly adEvents: AdEventRecord[];
  readonly events: AnyEvent[];
}

function createSharedState(): SharedMemoryState {
  return {
    transactions: new Map(),
    entries: [],
    accounts: new Map(),
    balances: new Map(),
    idempotency: new Map(),
    ads: new Map(),
    adEvents: [],
    events: [],
  };
}

function snapshotState(state: SharedMemoryState): SharedMemoryState {
  return {
    transactions: new Map(state.transactions),
    entries: [...state.entries],
    accounts: new Map(state.accounts),
    balances: new Map(state.balances),
    idempotency: new Map(state.idempotency),
    ads: new Map(state.ads),
    adEvents: [...state.adEvents],
    events: [...state.events],
  };
}

function restoreState(target: SharedMemoryState, snapshot: SharedMemoryState): void {
  target.transactions.clear();
  for (const [key, value] of snapshot.transactions) target.transactions.set(key, value);
  target.entries.length = 0;
  target.entries.push(...snapshot.entries);
  target.accounts.clear();
  for (const [key, value] of snapshot.accounts) target.accounts.set(key, value);
  target.balances.clear();
  for (const [key, value] of snapshot.balances) target.balances.set(key, value);
  target.idempotency.clear();
  for (const [key, value] of snapshot.idempotency) target.idempotency.set(key, value);
  target.ads.clear();
  for (const [key, value] of snapshot.ads) target.ads.set(key, value);
  target.adEvents.length = 0;
  target.adEvents.push(...snapshot.adEvents);
  target.events.length = 0;
  target.events.push(...snapshot.events);
}

function createLedgerRepository(state: SharedMemoryState): LedgerRepository {
  return {
    async ensureAccount(account) {
      if (!state.accounts.has(account.id)) {
        state.accounts.set(account.id, freezeCopy(account));
      }
    },
    async appendTransaction(transaction) {
      if (state.transactions.has(transaction.id)) {
        throw new Error(`duplicate transaction id ${transaction.id}`);
      }
      assertBalancedTransaction(transaction);
      for (const entry of transaction.entries) {
        if (!state.accounts.has(entry.accountId)) {
          state.accounts.set(
            entry.accountId,
            Object.freeze({
              id: entry.accountId,
              name: entry.accountId,
              type: "asset",
              currency: entry.currency,
            }),
          );
        }
      }
      const copy = freezeCopy(transaction);
      state.transactions.set(copy.id, copy);
      state.entries.push(...copy.entries.map((entry) => freezeCopy(entry)));
    },
    async getTransaction(id) {
      const value = state.transactions.get(id);
      return value ? cloneRecord(value) : null;
    },
    async listEntries(accountId, options) {
      const filtered = accountId
        ? state.entries.filter((entry) => entry.accountId === accountId)
        : state.entries;
      return paginate(filtered, options);
    },
    async getAccountBalance(accountId, normal = "debit") {
      let debits = 0;
      let credits = 0;
      for (const entry of state.entries) {
        if (entry.accountId !== accountId) continue;
        if (entry.direction === "debit") debits += entry.amount;
        else credits += entry.amount;
      }
      return normal === "debit" ? debits - credits : credits - debits;
    },
  };
}

function createBalancesRepository(state: SharedMemoryState): WalletBalancesRepository {
  return {
    async lock(accountId, currency, updatedAt) {
      const existing = state.balances.get(accountId);
      if (existing) {
        return cloneRecord(existing);
      }
      const created = Object.freeze({
        accountId,
        currency,
        balanceMinor: 0,
        updatedAt,
      });
      state.balances.set(accountId, created);
      return cloneRecord(created);
    },
    async get(accountId) {
      const value = state.balances.get(accountId);
      return value ? cloneRecord(value) : null;
    },
    async save(balance) {
      const copy = freezeCopy(balance);
      state.balances.set(balance.accountId, copy);
      return cloneRecord(copy);
    },
    async list(options) {
      return paginate([...state.balances.values()], options);
    },
  };
}

function createIdempotencyRepository(state: SharedMemoryState): IdempotencyRepository {
  return {
    async get(scope, key) {
      const value = state.idempotency.get(idempotencyMapKey(scope, key));
      return value ? cloneRecord(value) : null;
    },
    async insertIfAbsent(record) {
      const mapKey = idempotencyMapKey(record.scope, record.key);
      if (state.idempotency.has(mapKey)) {
        return false;
      }
      state.idempotency.set(mapKey, freezeCopy(record));
      return true;
    },
    async save(record) {
      const copy = freezeCopy(record);
      state.idempotency.set(idempotencyMapKey(record.scope, record.key), copy);
      return cloneRecord(copy);
    },
  };
}

export function createMemoryLedgerRepository(): LedgerRepository {
  return createLedgerRepository(createSharedState());
}

function createAdsRepository(state: SharedMemoryState): AdsRepository {
  return {
    async saveAd(ad) {
      const copy = freezeCopy(ad);
      state.ads.set(copy.id, copy);
      return cloneRecord(copy);
    },
    async getAd(id) {
      const value = state.ads.get(id);
      return value ? cloneRecord(value) : null;
    },
    async listAds(options) {
      const items = [...state.ads.values()].sort((left, right) => left.id.localeCompare(right.id));
      return paginate(items, options);
    },
    async listActiveAds(slotId, at, options) {
      const atMs = Date.parse(at);
      const active = [...state.ads.values()]
        .filter((ad) => (ad.slotId === slotId || ad.slotId === "*") && ad.status === "active")
        .filter((ad) => Date.parse(ad.startsAt) <= atMs)
        .filter((ad) => ad.endsAt === undefined || Date.parse(ad.endsAt) > atMs)
        .sort(
          (left, right) =>
            (right.priority ?? 0) - (left.priority ?? 0) || left.id.localeCompare(right.id),
        );
      return paginate(active, options);
    },
    async appendEvent(event) {
      const duplicate = state.adEvents.find(
        (item) =>
          item.id === event.id ||
          (event.dedupeKey !== undefined &&
            item.dedupeKey !== undefined &&
            item.dedupeKey === event.dedupeKey),
      );
      if (duplicate) {
        return cloneRecord(duplicate);
      }
      const copy = freezeCopy(event);
      state.adEvents.push(copy);
      return cloneRecord(copy);
    },
    async listEvents(adId, options) {
      const filtered = state.adEvents.filter((event) => event.adId === adId);
      return paginate(filtered, options);
    },
  };
}

export function createMemoryAdsRepository(): AdsRepository {
  return createAdsRepository(createSharedState());
}

function createEventsRepository(state: SharedMemoryState): EventsRepository {
  return {
    async append(event) {
      const copy = freezeCopy(event);
      state.events.push(copy);
      return cloneRecord(copy);
    },
    async list(options) {
      return paginate(state.events, options);
    },
  };
}

export function createMemoryEventsRepository(): EventsRepository {
  return createEventsRepository(createSharedState());
}

export function createMemoryStorage(): StorageAdapter {
  const state = createSharedState();
  let tail = Promise.resolve();

  function runExclusive<T>(work: () => Promise<T>): Promise<T> {
    const run = tail.then(work, work);
    tail = run.then(
      () => undefined,
      () => undefined,
    );
    return run;
  }

  function createView(transactional: boolean): StorageAdapter {
    const ledger = createLedgerRepository(state);
    const balances = createBalancesRepository(state);
    const idempotency = createIdempotencyRepository(state);
    const ads = createAdsRepository(state);
    const events = createEventsRepository(state);
    const view: StorageAdapter = {
      ledger,
      balances,
      idempotency,
      ads,
      events,
      async withTransaction<T>(
        work: (storage: StorageAdapter) => Promise<T>,
        _options?: TransactionOptions,
      ): Promise<T> {
        if (transactional) {
          return work(view);
        }
        return runExclusive(async () => {
          const snapshot = snapshotState(state);
          try {
            return await work(createView(true));
          } catch (error) {
            restoreState(state, snapshot);
            throw error;
          }
        });
      },
    };
    return view;
  }

  return createView(false);
}

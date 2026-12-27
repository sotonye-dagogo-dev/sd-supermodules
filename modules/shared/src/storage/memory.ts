import type {
  AdEventRecord,
  AdRecord,
  AdsRepository,
  EventsRepository,
  LedgerRepository,
  ListOptions,
  Page,
  StorageAdapter,
} from "./interfaces.js";
import type { AnyEvent } from "../events/events.js";
import type { LedgerEntry, LedgerTransaction } from "../ledger/ledger.js";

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
    items: Object.freeze([...slice]),
    nextCursor: next < items.length ? String(next) : null,
  };
}

function cloneRecord<T>(value: T): T {
  return structuredClone(value);
}

export function createMemoryLedgerRepository(): LedgerRepository {
  const transactions = new Map<string, LedgerTransaction>();
  const entries: LedgerEntry[] = [];

  return {
    async appendTransaction(transaction) {
      if (transactions.has(transaction.id)) {
        throw new Error(`duplicate transaction id ${transaction.id}`);
      }
      const copy = Object.freeze(cloneRecord(transaction));
      transactions.set(copy.id, copy);
      entries.push(...copy.entries.map((entry) => Object.freeze(cloneRecord(entry))));
    },
    async getTransaction(id) {
      const value = transactions.get(id);
      return value ? cloneRecord(value) : null;
    },
    async listEntries(accountId, options) {
      const filtered = accountId
        ? entries.filter((entry) => entry.accountId === accountId)
        : entries;
      return paginate(filtered, options);
    },
  };
}

export function createMemoryAdsRepository(): AdsRepository {
  const ads = new Map<string, AdRecord>();
  const events: AdEventRecord[] = [];

  return {
    async saveAd(ad) {
      const copy = Object.freeze(cloneRecord(ad));
      ads.set(copy.id, copy);
      return cloneRecord(copy);
    },
    async getAd(id) {
      const value = ads.get(id);
      return value ? cloneRecord(value) : null;
    },
    async listAds(options) {
      const items = [...ads.values()].sort((left, right) => left.id.localeCompare(right.id));
      return paginate(items, options);
    },
    async listActiveAds(slotId, at, options) {
      const atMs = Date.parse(at);
      const active = [...ads.values()]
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
      if (event.dedupeKey) {
        const duplicate = events.find((item) => item.dedupeKey === event.dedupeKey);
        if (duplicate) {
          return cloneRecord(duplicate);
        }
      }
      const copy = Object.freeze(cloneRecord(event));
      events.push(copy);
      return cloneRecord(copy);
    },
    async listEvents(adId, options) {
      const filtered = events.filter((event) => event.adId === adId);
      return paginate(filtered, options);
    },
  };
}

export function createMemoryEventsRepository(): EventsRepository {
  const events: AnyEvent[] = [];

  return {
    async append(event) {
      const copy = Object.freeze(cloneRecord(event));
      events.push(copy);
      return cloneRecord(copy);
    },
    async list(options) {
      return paginate(events, options);
    },
  };
}

export function createMemoryStorage(): StorageAdapter {
  return {
    ledger: createMemoryLedgerRepository(),
    ads: createMemoryAdsRepository(),
    events: createMemoryEventsRepository(),
  };
}

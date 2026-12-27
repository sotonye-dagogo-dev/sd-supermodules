import {
  createMemoryAdsRepository,
  type AdEventRecord,
  type AdRecord,
  type AdsRepository,
  type ListOptions,
  type Page,
} from "@sd-supermodules/shared";
import type { AdPlacementType, AdSizeHints, AdSlotState, AdTargetingContext } from "./types.js";

/**
 * Ads storage interfaces. The host owns the database and runs the reference
 * migrations in `modules/ads/migrations/`.
 */

export interface AdSlotRecord {
  readonly id: string;
  readonly placement: AdPlacementType;
  readonly sizeHints: AdSizeHints;
  readonly targetingContext?: AdTargetingContext;
  readonly state?: AdSlotState;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface SlotsRepository {
  saveSlot(slot: AdSlotRecord): Promise<AdSlotRecord>;
  getSlot(id: string): Promise<AdSlotRecord | null>;
  listSlots(options?: ListOptions): Promise<Page<AdSlotRecord>>;
}

export interface AdEventListFilter {
  readonly adId?: string;
  readonly slotId?: string;
  readonly provider?: string;
  readonly type?: "impression" | "click";
  readonly from?: string;
  readonly to?: string;
}

export interface InsertEventResult {
  readonly record: AdEventRecord;
  readonly inserted: boolean;
}

export interface AdEventsRepository {
  appendEvent(event: AdEventRecord): Promise<AdEventRecord>;
  insertIfAbsent(event: AdEventRecord): Promise<InsertEventResult>;
  listEvents(filter?: AdEventListFilter, options?: ListOptions): Promise<Page<AdEventRecord>>;
}

export interface DailyReportRecord {
  readonly slotId: string;
  readonly day: string;
  readonly impressions: number;
  readonly clicks: number;
  readonly clickRate: number;
  readonly updatedAt: string;
}

export interface DailyReportFilter {
  readonly slotId?: string;
  readonly day?: string;
  readonly fromDay?: string;
  readonly toDay?: string;
}

export interface DailyReportsRepository {
  saveReport(report: DailyReportRecord): Promise<DailyReportRecord>;
  getReport(slotId: string, day: string): Promise<DailyReportRecord | null>;
  listReports(filter?: DailyReportFilter, options?: ListOptions): Promise<Page<DailyReportRecord>>;
  recordEvent(event: AdEventRecord): Promise<DailyReportRecord>;
}

export type AdminAuditAction = "create" | "update";

export interface AdminAuditRecord {
  readonly id: string;
  readonly actorId: string;
  readonly at: string;
  readonly action: AdminAuditAction;
  readonly adId: string;
  readonly before: AdRecord | null;
  readonly after: AdRecord;
}

export interface AdminAuditRepository {
  append(record: AdminAuditRecord): Promise<AdminAuditRecord>;
  list(options?: ListOptions): Promise<Page<AdminAuditRecord>>;
}

export interface AdsStorageAdapter {
  readonly ads: AdsRepository;
  readonly slots: SlotsRepository;
  readonly events: AdEventsRepository;
  readonly reports: DailyReportsRepository;
  readonly audit: AdminAuditRepository;
}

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

function cloneFreeze<T>(value: T): T {
  return Object.freeze(structuredClone(value));
}

function dayFromTimestamp(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    throw new Error(`Invalid event timestamp: ${value}`);
  }
  return date.toISOString().slice(0, 10);
}

function eventTime(event: AdEventRecord): number {
  const value = Date.parse(event.occurredAt);
  return Number.isNaN(value) ? 0 : value;
}

function reportKey(slotId: string, day: string): string {
  return `${slotId}:${day}`;
}

function toReport(
  current: DailyReportRecord | null,
  slotId: string,
  day: string,
  impressionDelta: number,
  clickDelta: number,
  updatedAt: string,
): DailyReportRecord {
  const impressions = (current?.impressions ?? 0) + impressionDelta;
  const clicks = (current?.clicks ?? 0) + clickDelta;
  return {
    slotId,
    day,
    impressions,
    clicks,
    clickRate: impressions === 0 ? 0 : clicks / impressions,
    updatedAt,
  };
}

/**
 * In-memory ads storage for tests and local development. It clones records
 * and uses opaque cursors for list pagination.
 */
export function createMemoryAdsStorage(
  ads: AdsRepository = createMemoryAdsRepository(),
): AdsStorageAdapter {
  const slots = new Map<string, AdSlotRecord>();
  const events: AdEventRecord[] = [];
  const reports = new Map<string, DailyReportRecord>();
  const audit: AdminAuditRecord[] = [];

  const eventsRepository: AdEventsRepository = {
    async appendEvent(event) {
      const copy = cloneFreeze(event);
      events.push(copy);
      return structuredClone(copy);
    },
    async insertIfAbsent(event) {
      if (event.dedupeKey) {
        const duplicate = events.find(
          (item) =>
            item.id === event.id ||
            (item.dedupeKey !== undefined && item.dedupeKey === event.dedupeKey),
        );
        if (duplicate) {
          return { record: structuredClone(duplicate), inserted: false };
        }
      } else {
        const duplicate = events.find((item) => item.id === event.id);
        if (duplicate) {
          return { record: structuredClone(duplicate), inserted: false };
        }
      }
      const copy = cloneFreeze(event);
      events.push(copy);
      return { record: structuredClone(copy), inserted: true };
    },
    async listEvents(filter = {}, options) {
      const filtered = events.filter((event) => {
        if (filter.adId !== undefined && event.adId !== filter.adId) return false;
        if (filter.slotId !== undefined && event.slotId !== filter.slotId) return false;
        if (filter.provider !== undefined && event.provider !== filter.provider) return false;
        if (filter.type !== undefined && event.type !== filter.type) return false;
        if (filter.from !== undefined && eventTime(event) < Date.parse(filter.from)) return false;
        if (filter.to !== undefined && eventTime(event) > Date.parse(filter.to)) return false;
        return true;
      });
      return paginate(filtered, options);
    },
  };

  const reportsRepository: DailyReportsRepository = {
    async saveReport(report) {
      const copy = cloneFreeze(report);
      reports.set(reportKey(report.slotId, report.day), copy);
      return structuredClone(copy);
    },
    async getReport(slotId, day) {
      const value = reports.get(reportKey(slotId, day));
      return value ? structuredClone(value) : null;
    },
    async listReports(filter = {}, options) {
      const filtered = [...reports.values()].filter((report) => {
        if (filter.slotId !== undefined && report.slotId !== filter.slotId) return false;
        if (filter.day !== undefined && report.day !== filter.day) return false;
        if (filter.fromDay !== undefined && report.day < filter.fromDay) return false;
        if (filter.toDay !== undefined && report.day > filter.toDay) return false;
        return true;
      });
      return paginate(filtered, options);
    },
    async recordEvent(event) {
      const day = dayFromTimestamp(event.occurredAt);
      const key = reportKey(event.slotId, day);
      const current = reports.get(key) ?? null;
      const report = toReport(
        current,
        event.slotId,
        day,
        event.type === "impression" ? 1 : 0,
        event.type === "click" ? 1 : 0,
        event.occurredAt,
      );
      const copy = cloneFreeze(report);
      reports.set(key, copy);
      return structuredClone(copy);
    },
  };

  return {
    ads,
    slots: {
      async saveSlot(slot) {
        const copy = cloneFreeze(slot);
        slots.set(slot.id, copy);
        return structuredClone(copy);
      },
      async getSlot(id) {
        const value = slots.get(id);
        return value ? structuredClone(value) : null;
      },
      async listSlots(options) {
        return paginate([...slots.values()], options);
      },
    },
    events: eventsRepository,
    reports: reportsRepository,
    audit: {
      async append(record) {
        const copy = cloneFreeze(record);
        audit.push(copy);
        return structuredClone(copy);
      },
      async list(options) {
        return paginate(audit, options);
      },
    },
  };
}

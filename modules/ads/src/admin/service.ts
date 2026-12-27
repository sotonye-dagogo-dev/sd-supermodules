import type { AdRecord, AdStatus, ListOptions, Page } from "@sd-supermodules/shared";
import type {
  AdminAuditRecord,
  AdsStorageAdapter,
  AdSlotRecord,
  DailyReportFilter,
  DailyReportRecord,
} from "../repositories.js";
import { AD_PLACEMENT_TYPES } from "../types.js";

export type AdAdminAction = "view" | "edit";

export interface AdAdminContext {
  readonly actorId: string;
  readonly roles: readonly string[];
}

export interface AdAdminGuard {
  canAccess(input: {
    readonly actorId: string;
    readonly roles: readonly string[];
    readonly action: AdAdminAction;
  }): boolean | Promise<boolean>;
}

export interface RoleGuardOptions {
  readonly allowedRoles: readonly string[];
  readonly actions?: Partial<Record<AdAdminAction, readonly string[]>>;
}

/**
 * Simple role guard from host-supplied roles. Hosts can also pass their own
 * implementation of AdAdminGuard.
 */
export function createRoleGuard(options: RoleGuardOptions): AdAdminGuard {
  return {
    canAccess({ roles, action }) {
      const required = options.actions?.[action] ?? options.allowedRoles;
      return roles.some((role) => required.includes(role));
    },
  };
}

export class AdsAdminError extends Error {
  readonly code: "forbidden" | "not_found" | "invalid_input";

  constructor(code: "forbidden" | "not_found" | "invalid_input", message: string) {
    super(message);
    this.name = "AdsAdminError";
    this.code = code;
  }
}

export interface AdsAdminServiceOptions {
  readonly storage: AdsStorageAdapter;
  readonly guard: AdAdminGuard;
  readonly now?: () => string;
  readonly generateId?: () => string;
}

export interface AdsAdminService {
  listHouseAds(context: AdAdminContext, options?: ListOptions): Promise<Page<AdRecord>>;
  getHouseAd(context: AdAdminContext, id: string): Promise<AdRecord | null>;
  saveHouseAd(context: AdAdminContext, ad: AdRecord): Promise<AdRecord>;
  updateHouseAd(
    context: AdAdminContext,
    id: string,
    changes: Partial<Omit<AdRecord, "id" | "provider">>,
  ): Promise<AdRecord>;
  listSlots(context: AdAdminContext, options?: ListOptions): Promise<Page<AdSlotRecord>>;
  listReport(
    context: AdAdminContext,
    filter?: DailyReportFilter,
    options?: ListOptions,
  ): Promise<Page<DailyReportRecord>>;
  listAudit(context: AdAdminContext, options?: ListOptions): Promise<Page<AdminAuditRecord>>;
}

const AD_STATUSES: readonly AdStatus[] = ["draft", "active", "paused", "ended"];

function isSafeUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:";
  } catch {
    return false;
  }
}

function validateAd(ad: AdRecord): void {
  if (ad.id.trim().length === 0) {
    throw new AdsAdminError("invalid_input", "House ad id is required.");
  }
  if (ad.slotId.trim().length === 0) {
    throw new AdsAdminError("invalid_input", "House ad slotId is required.");
  }
  if (!AD_STATUSES.includes(ad.status)) {
    throw new AdsAdminError("invalid_input", `Unsupported ad status ${String(ad.status)}.`);
  }
  if (Number.isNaN(Date.parse(ad.startsAt))) {
    throw new AdsAdminError("invalid_input", "House ad startsAt must be an ISO date.");
  }
  if (ad.endsAt !== undefined && Number.isNaN(Date.parse(ad.endsAt))) {
    throw new AdsAdminError("invalid_input", "House ad endsAt must be an ISO date.");
  }
  if (ad.endsAt !== undefined && Date.parse(ad.endsAt) <= Date.parse(ad.startsAt)) {
    throw new AdsAdminError("invalid_input", "House ad endsAt must be after startsAt.");
  }
  if (ad.placements) {
    for (const placement of ad.placements) {
      if (!(AD_PLACEMENT_TYPES as readonly string[]).includes(placement)) {
        throw new AdsAdminError("invalid_input", `Unsupported placement ${placement}.`);
      }
    }
  }
  if (ad.priority !== undefined && !Number.isSafeInteger(ad.priority)) {
    throw new AdsAdminError("invalid_input", "House ad priority must be an integer.");
  }
  if (ad.creativeUrl !== undefined && !isSafeUrl(ad.creativeUrl)) {
    throw new AdsAdminError("invalid_input", "House ad creativeUrl must use http or https.");
  }
  if (ad.targetUrl !== undefined && !isSafeUrl(ad.targetUrl)) {
    throw new AdsAdminError("invalid_input", "House ad targetUrl must use http or https.");
  }
}

/**
 * Admin service for house ads, slots, and reports. Every access checks the
 * host guard. Every house ad write logs actor, time, and before and after data.
 */
export function createAdsAdminService(options: AdsAdminServiceOptions): AdsAdminService {
  const now = options.now ?? (() => new Date().toISOString());
  const generateId =
    options.generateId ??
    (() => `audit_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`);

  async function assertAccess(context: AdAdminContext, action: AdAdminAction): Promise<void> {
    const allowed = await options.guard.canAccess({
      actorId: context.actorId,
      roles: context.roles,
      action,
    });
    if (!allowed) {
      throw new AdsAdminError("forbidden", "The host guard denied ads admin access.");
    }
  }

  async function writeAudit(
    context: AdAdminContext,
    action: AdminAuditRecord["action"],
    before: AdRecord | null,
    after: AdRecord,
  ): Promise<void> {
    await options.storage.audit.append({
      id: generateId(),
      actorId: context.actorId,
      at: now(),
      action,
      adId: after.id,
      before,
      after,
    });
  }

  async function save(context: AdAdminContext, ad: AdRecord): Promise<AdRecord> {
    const existing = await options.storage.ads.getAd(ad.id);
    const timestamp = now();
    const normalized: AdRecord = {
      ...ad,
      provider: "house",
      ...(existing?.createdAt === undefined && ad.createdAt === undefined
        ? { createdAt: timestamp }
        : {}),
      updatedAt: timestamp,
    };
    validateAd(normalized);
    const saved = await options.storage.ads.saveAd(normalized);
    await writeAudit(context, existing ? "update" : "create", existing, saved);
    return saved;
  }

  return {
    async listHouseAds(context, listOptions) {
      await assertAccess(context, "view");
      return options.storage.ads.listAds(listOptions);
    },
    async getHouseAd(context, id) {
      await assertAccess(context, "view");
      return options.storage.ads.getAd(id);
    },
    async saveHouseAd(context, ad) {
      await assertAccess(context, "edit");
      return save(context, ad);
    },
    async updateHouseAd(context, id, changes) {
      await assertAccess(context, "edit");
      const existing = await options.storage.ads.getAd(id);
      if (!existing) {
        throw new AdsAdminError("not_found", `House ad ${id} was not found.`);
      }
      const merged: AdRecord = {
        ...existing,
        ...changes,
        id: existing.id,
        provider: "house",
      };
      return save(context, merged);
    },
    async listSlots(context, listOptions) {
      await assertAccess(context, "view");
      return options.storage.slots.listSlots(listOptions);
    },
    async listReport(context, filter, listOptions) {
      await assertAccess(context, "view");
      return options.storage.reports.listReports(filter, listOptions);
    },
    async listAudit(context, listOptions) {
      await assertAccess(context, "view");
      return options.storage.audit.list(listOptions);
    },
  };
}

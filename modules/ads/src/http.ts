/**
 * Framework-neutral HTTP handlers for fill, event intake, and house ad listing.
 * Hosts mount these handlers behind their own server and auth middleware.
 */

import { validateEvent, type AdEventRecord, type ListOptions } from "@sd-supermodules/shared";
import type { FillEngine } from "./fill.js";
import type { AdsStorageAdapter } from "./repositories.js";
import { validateAdSlot } from "./slot.js";
import type { AdSlotDescriptor } from "./types.js";

export interface AdsHttpRequest {
  readonly method: string;
  readonly path: string;
  readonly headers?: Readonly<Record<string, string | undefined>>;
  readonly body?: string | { text(): Promise<string> };
  readonly query?: Readonly<Record<string, string | undefined>>;
}

export interface AdsHttpResponse {
  readonly statusCode: number;
  readonly headers: Readonly<Record<string, string>>;
  readonly body: string;
}

export interface AdsHttpHandlersOptions {
  readonly fillEngine?: FillEngine;
  readonly storage?: AdsStorageAdapter;
}

export interface AdsHttpHandlers {
  readonly handle: (request: AdsHttpRequest) => Promise<AdsHttpResponse>;
  readonly handleFill: (request: AdsHttpRequest) => Promise<AdsHttpResponse>;
  readonly handleEvents: (request: AdsHttpRequest) => Promise<AdsHttpResponse>;
  readonly handleListHouseAds: (request: AdsHttpRequest) => Promise<AdsHttpResponse>;
}

function jsonResponse(
  statusCode: number,
  payload: unknown,
  extraHeaders: Record<string, string> = {},
): AdsHttpResponse {
  return {
    statusCode,
    headers: Object.freeze({ "content-type": "application/json", ...extraHeaders }),
    body: JSON.stringify(payload),
  };
}

function errorResponse(code: string, message: string, statusCode = 400): AdsHttpResponse {
  return jsonResponse(statusCode, { error: { code, message } });
}

function pathSegments(path: string): readonly string[] {
  const normalized = path.split("?")[0] ?? path;
  return normalized.split("/").filter((segment) => segment.length > 0);
}

async function readBodyText(body: AdsHttpRequest["body"]): Promise<string> {
  if (body === undefined) return "";
  if (typeof body === "string") return body;
  return body.text();
}

async function readJson(body: AdsHttpRequest["body"]): Promise<unknown> {
  const text = await readBodyText(body);
  if (text.trim().length === 0) return {};
  try {
    return JSON.parse(text) as unknown;
  } catch {
    throw new Error("Request body must be valid JSON.");
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parseListOptions(query: AdsHttpRequest["query"]): ListOptions {
  const options: { limit?: number; cursor?: string } = {};
  const limitRaw = query?.limit;
  if (limitRaw !== undefined) {
    const limit = Number.parseInt(limitRaw, 10);
    if (!Number.isInteger(limit) || limit < 1 || limit > 200) {
      throw new Error("limit must be an integer from 1 to 200");
    }
    options.limit = limit;
  }
  if (query?.cursor !== undefined) {
    if (!/^\d+$/.test(query.cursor)) {
      throw new Error("cursor must be a non-negative integer string");
    }
    options.cursor = query.cursor;
  }
  return options;
}

function toAdEventRecord(event: {
  readonly id: string;
  readonly name: string;
  readonly occurredAt: string;
  readonly payload: Record<string, unknown>;
}): AdEventRecord {
  const payload = event.payload;
  return {
    id: event.id,
    adId: String(payload.adId),
    slotId: String(payload.slotId),
    type: event.name === "ad.impression" ? "impression" : "click",
    occurredAt: event.occurredAt,
    ...(typeof payload.dedupeKey === "string" ? { dedupeKey: payload.dedupeKey } : {}),
    ...(typeof payload.placement === "string" ? { placement: payload.placement } : {}),
    ...(typeof payload.provider === "string" ? { provider: payload.provider } : {}),
    ...(typeof payload.viewerId === "string" ? { viewerId: payload.viewerId } : {}),
    ...(typeof payload.pageViewId === "string" ? { pageViewId: payload.pageViewId } : {}),
  };
}

export function createAdsHttpHandlers(options: AdsHttpHandlersOptions): AdsHttpHandlers {
  async function handleFill(request: AdsHttpRequest): Promise<AdsHttpResponse> {
    if (request.method.toUpperCase() !== "POST") {
      return jsonResponse(
        405,
        { error: { code: "method_not_allowed", message: "Use POST." } },
        { allow: "POST" },
      );
    }
    if (!options.fillEngine) {
      return errorResponse("fill_unavailable", "Fill engine is not configured.", 501);
    }
    let body: unknown;
    try {
      body = await readJson(request.body);
    } catch (error) {
      return errorResponse("invalid_json", error instanceof Error ? error.message : "Bad JSON.");
    }
    if (!isRecord(body) || !isRecord(body.slot)) {
      return errorResponse("invalid_input", "A slot object is required.");
    }
    const validation = validateAdSlot(body.slot);
    if (!validation.valid) {
      return jsonResponse(400, { error: { code: "invalid_slot", issues: validation.issues } });
    }
    const slot = body.slot as unknown as AdSlotDescriptor;
    const context = isRecord(body.context) ? body.context : undefined;
    try {
      const result = await options.fillEngine.fill(
        slot,
        context as Parameters<FillEngine["fill"]>[1],
      );
      return jsonResponse(200, result);
    } catch (error) {
      return errorResponse(
        "fill_failed",
        error instanceof Error ? error.message : "Fill failed.",
        500,
      );
    }
  }

  async function handleEvents(request: AdsHttpRequest): Promise<AdsHttpResponse> {
    if (request.method.toUpperCase() !== "POST") {
      return jsonResponse(
        405,
        { error: { code: "method_not_allowed", message: "Use POST." } },
        { allow: "POST" },
      );
    }
    if (!options.storage) {
      return errorResponse("storage_unavailable", "Ads storage is not configured.", 501);
    }
    let body: unknown;
    try {
      body = await readJson(request.body);
    } catch (error) {
      return errorResponse("invalid_json", error instanceof Error ? error.message : "Bad JSON.");
    }
    const events = isRecord(body) && Array.isArray(body.events) ? body.events : null;
    if (!events) {
      return errorResponse("invalid_input", "An events array is required.");
    }
    if (events.length > 100) {
      return errorResponse("batch_too_large", "Send 100 events or fewer in one batch.");
    }
    let accepted = 0;
    let duplicates = 0;
    const rejected: { index: number; errors: string[] }[] = [];
    for (let index = 0; index < events.length; index += 1) {
      const event = events[index];
      const validation = validateEvent(event);
      if (!validation.valid) {
        rejected.push({ index, errors: validation.errors });
        continue;
      }
      if (!isRecord(event)) {
        rejected.push({ index, errors: ["event: expected object"] });
        continue;
      }
      const name = event.name;
      if (name !== "ad.impression" && name !== "ad.click") {
        rejected.push({ index, errors: ["name: expected ad.impression or ad.click"] });
        continue;
      }
      const record = toAdEventRecord({
        id: String(event.id),
        name,
        occurredAt: String(event.occurredAt),
        payload: event.payload as Record<string, unknown>,
      });
      const result = await options.storage.events.insertIfAbsent(record);
      if (result.inserted) {
        accepted += 1;
        await options.storage.reports.recordEvent(result.record);
      } else {
        duplicates += 1;
      }
    }
    return jsonResponse(200, { accepted, duplicates, rejected });
  }

  async function handleListHouseAds(request: AdsHttpRequest): Promise<AdsHttpResponse> {
    if (request.method.toUpperCase() !== "GET") {
      return jsonResponse(
        405,
        { error: { code: "method_not_allowed", message: "Use GET." } },
        { allow: "GET" },
      );
    }
    if (!options.storage) {
      return errorResponse("storage_unavailable", "Ads storage is not configured.", 501);
    }
    let listOptions: ListOptions;
    try {
      listOptions = parseListOptions(request.query);
    } catch (error) {
      return errorResponse(
        "invalid_query",
        error instanceof Error ? error.message : "Invalid query.",
      );
    }
    const page = await options.storage.ads.listAds(listOptions);
    return jsonResponse(200, page);
  }

  async function handle(request: AdsHttpRequest): Promise<AdsHttpResponse> {
    const segments = pathSegments(request.path);
    if (segments[0] === "api" && segments[1] === "ads") {
      if (segments[2] === "fill" && segments.length === 3) return handleFill(request);
      if (segments[2] === "events" && segments.length === 3) return handleEvents(request);
      if (segments[2] === "house-ads" && segments.length === 3) {
        return handleListHouseAds(request);
      }
    }
    return errorResponse("not_found", "Route not found.", 404);
  }

  return { handle, handleFill, handleEvents, handleListHouseAds };
}

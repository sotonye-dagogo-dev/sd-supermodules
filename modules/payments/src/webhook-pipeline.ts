/**
 * Verified webhook pipeline with replay log, routing, status codes, and retry backoff.
 * Signature verification always runs on the raw body before JSON parsing.
 */

import { createHash } from "node:crypto";
import type { PaymentProviderId } from "./domain.js";
import { verifyMonnifyWebhookSignature } from "./providers/monnify.js";
import { verifyPaystackWebhookSignature } from "./providers/paystack.js";
import {
  createMemoryPaymentsStorage,
  type PaymentsStorageAdapter,
  type ProcessedWebhookRecord,
} from "./repositories.js";
import {
  parseMonnifyWebhook,
  parsePaystackWebhook,
  WebhookPayloadError,
  type PaymentWebhookEvent,
} from "./webhook.js";

export interface WebhookHandlerResult {
  readonly handled?: boolean;
  readonly result?: Record<string, unknown>;
  readonly transactionId?: string;
}

export type WebhookHandler = (
  event: PaymentWebhookEvent,
) => WebhookHandlerResult | Promise<WebhookHandlerResult>;

export interface WebhookPipelineOptions {
  readonly provider: PaymentProviderId;
  readonly secret: string;
  readonly storage?: PaymentsStorageAdapter;
  readonly routes?: Readonly<Record<string, WebhookHandler>>;
  readonly handler?: WebhookHandler;
  readonly now?: () => Date;
  readonly maxAttempts?: number;
  readonly baseDelayMs?: number;
  readonly maxDelayMs?: number;
}

export type WebhookPipelineStatus =
  | "processed"
  | "duplicate"
  | "ignored"
  | "invalid-signature"
  | "invalid-payload"
  | "retry"
  | "failed";

export interface WebhookPipelineResponse {
  readonly statusCode: number;
  readonly body: {
    readonly received: boolean;
    readonly status: WebhookPipelineStatus;
    readonly eventId?: string;
    readonly transactionId?: string;
    readonly attempts?: number;
    readonly retryAfterMs?: number;
    readonly error?: string;
  };
  readonly headers: Readonly<Record<string, string>>;
}

export type WebhookBodySource =
  | string
  | Uint8Array
  | ArrayBuffer
  | { readonly text: () => Promise<string> }
  | { readonly arrayBuffer: () => Promise<ArrayBuffer> };

export class WebhookPipelineError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "WebhookPipelineError";
  }
}

export async function readRawWebhookBody(source: WebhookBodySource): Promise<string> {
  if (typeof source === "string") {
    return source;
  }
  if (source instanceof Uint8Array) {
    return new TextDecoder().decode(source);
  }
  if (source instanceof ArrayBuffer) {
    return new TextDecoder().decode(new Uint8Array(source));
  }
  if (typeof source === "object" && source !== null) {
    if ("text" in source && typeof source.text === "function") {
      const text = await source.text();
      if (typeof text !== "string") {
        throw new WebhookPipelineError("Raw body text() must return a string");
      }
      return text;
    }
    if ("arrayBuffer" in source && typeof source.arrayBuffer === "function") {
      const buffer = await source.arrayBuffer();
      if (!(buffer instanceof ArrayBuffer)) {
        throw new WebhookPipelineError("Raw body arrayBuffer() must return an ArrayBuffer");
      }
      return new TextDecoder().decode(new Uint8Array(buffer));
    }
  }
  throw new WebhookPipelineError("Unsupported webhook body source");
}

export function verifyWebhookSignature(
  provider: PaymentProviderId,
  rawBody: string,
  signature: string,
  secret: string,
): boolean {
  if (provider === "paystack") {
    return verifyPaystackWebhookSignature(rawBody, signature, secret);
  }
  return verifyMonnifyWebhookSignature(rawBody, signature, secret);
}

export function parseWebhookForProvider(
  provider: PaymentProviderId,
  payload: unknown,
): PaymentWebhookEvent | null {
  return provider === "paystack" ? parsePaystackWebhook(payload) : parseMonnifyWebhook(payload);
}

export function nextRetryDelayMs(
  attempts: number,
  baseDelayMs = 1_000,
  maxDelayMs = 300_000,
): number {
  const safeAttempts = Math.max(1, Math.floor(attempts));
  return Math.min(maxDelayMs, baseDelayMs * 2 ** (safeAttempts - 1));
}

export function createWebhookRouter(
  routes: Readonly<Record<string, WebhookHandler>>,
): WebhookHandler {
  return async (event) => {
    const route = routes[event.eventType];
    if (!route) {
      return { handled: false };
    }
    return route(event);
  };
}

function headers(extra: Record<string, string> = {}): Readonly<Record<string, string>> {
  return Object.freeze({ "content-type": "application/json", ...extra });
}

function bodyHash(rawBody: string): string {
  return createHash("sha256").update(rawBody).digest("hex").slice(0, 24);
}

export class WebhookPipeline {
  readonly #provider: PaymentProviderId;
  readonly #secret: string;
  readonly #storage: PaymentsStorageAdapter;
  readonly #routes: Readonly<Record<string, WebhookHandler>> | undefined;
  readonly #handler: WebhookHandler | undefined;
  readonly #now: () => Date;
  readonly #maxAttempts: number;
  readonly #baseDelayMs: number;
  readonly #maxDelayMs: number;

  constructor(options: WebhookPipelineOptions) {
    this.#provider = options.provider;
    this.#secret = options.secret;
    this.#storage = options.storage ?? createMemoryPaymentsStorage();
    this.#routes = options.routes;
    this.#handler = options.handler;
    this.#now = options.now ?? (() => new Date());
    this.#maxAttempts = Math.max(1, options.maxAttempts ?? 5);
    this.#baseDelayMs = options.baseDelayMs ?? 1_000;
    this.#maxDelayMs = options.maxDelayMs ?? 300_000;
  }

  get storage(): PaymentsStorageAdapter {
    return this.#storage;
  }

  async handle(request: {
    readonly rawBody: WebhookBodySource;
    readonly signature: string;
  }): Promise<WebhookPipelineResponse> {
    let rawBody: string;
    try {
      rawBody = await readRawWebhookBody(request.rawBody);
    } catch (error) {
      return {
        statusCode: 400,
        body: {
          received: false,
          status: "invalid-payload",
          error: error instanceof Error ? error.message : "Raw body could not be read",
        },
        headers: headers(),
      };
    }

    if (!verifyWebhookSignature(this.#provider, rawBody, request.signature, this.#secret)) {
      return {
        statusCode: 401,
        body: {
          received: false,
          status: "invalid-signature",
          error: `${this.#provider} webhook signature is invalid`,
        },
        headers: headers(),
      };
    }

    let parsedJson: unknown;
    try {
      parsedJson = JSON.parse(rawBody) as unknown;
    } catch {
      return {
        statusCode: 400,
        body: {
          received: false,
          status: "invalid-payload",
          error: "Webhook raw body must be valid JSON",
        },
        headers: headers(),
      };
    }

    let event: PaymentWebhookEvent | null;
    try {
      event = parseWebhookForProvider(this.#provider, parsedJson);
    } catch (error) {
      return {
        statusCode: 400,
        body: {
          received: false,
          status: "invalid-payload",
          error:
            error instanceof WebhookPayloadError
              ? error.message
              : "Webhook payload could not be parsed",
        },
        headers: headers(),
      };
    }

    if (!event) {
      const timestamp = this.#now().toISOString();
      const ignored: ProcessedWebhookRecord = {
        key: `${this.#provider}:ignored:${bodyHash(rawBody)}`,
        provider: this.#provider,
        eventId: "ignored",
        eventType: "unknown",
        reference: "",
        status: "ignored",
        attempts: 1,
        firstAttemptAt: timestamp,
        lastAttemptAt: timestamp,
        completedAt: timestamp,
        result: { ignored: true },
      };
      await this.#storage.webhookLog.save(ignored);
      return {
        statusCode: 200,
        body: { received: true, status: "ignored" },
        headers: headers(),
      };
    }

    const key = `${this.#provider}:${event.eventId}`;
    const timestamp = this.#now().toISOString();
    const initial: ProcessedWebhookRecord = {
      key,
      provider: this.#provider,
      eventId: event.eventId,
      eventType: event.eventType,
      reference: event.reference,
      status: "processing",
      attempts: 1,
      firstAttemptAt: timestamp,
      lastAttemptAt: timestamp,
    };
    const inserted = await this.#storage.webhookLog.insertIfAbsent(initial);
    if (!inserted) {
      const existing = await this.#storage.webhookLog.get(key);
      if (existing) {
        if (existing.status === "processed" || existing.status === "ignored") {
          return {
            statusCode: 200,
            body: {
              received: true,
              status: "duplicate",
              eventId: event.eventId,
              ...(typeof existing.result?.transactionId === "string"
                ? { transactionId: existing.result.transactionId }
                : {}),
            },
            headers: headers(),
          };
        }
        if (existing.status === "failed") {
          const nowMs = this.#now().getTime();
          const nextRetryMs = existing.nextRetryAt ? Date.parse(existing.nextRetryAt) : nowMs;
          if (nowMs < nextRetryMs) {
            const retryAfterMs = Math.max(0, nextRetryMs - nowMs);
            return {
              statusCode: 503,
              body: {
                received: false,
                status: "retry",
                eventId: event.eventId,
                attempts: existing.attempts,
                retryAfterMs,
                ...(existing.lastErrorCode === undefined ? {} : { error: existing.lastErrorCode }),
              },
              headers: headers({ "retry-after": String(Math.ceil(retryAfterMs / 1_000)) }),
            };
          }
          if (existing.attempts >= this.#maxAttempts) {
            return {
              statusCode: 500,
              body: {
                received: false,
                status: "failed",
                eventId: event.eventId,
                attempts: existing.attempts,
                ...(existing.lastErrorCode === undefined ? {} : { error: existing.lastErrorCode }),
              },
              headers: headers(),
            };
          }
          return this.#process(event, existing, event.eventId, existing.attempts + 1);
        }
        return {
          statusCode: 200,
          body: { received: true, status: "duplicate", eventId: event.eventId },
          headers: headers(),
        };
      }
    }

    return this.#process(event, initial, event.eventId, 1);
  }

  async #process(
    event: PaymentWebhookEvent,
    record: ProcessedWebhookRecord,
    eventId: string,
    attempts: number,
  ): Promise<WebhookPipelineResponse> {
    const handler = this.#routes?.[event.eventType] ?? this.#handler;
    if (!handler) {
      const timestamp = this.#now().toISOString();
      const ignored: ProcessedWebhookRecord = {
        key: record.key,
        provider: record.provider,
        eventId: record.eventId,
        eventType: record.eventType,
        reference: record.reference,
        status: "ignored",
        attempts,
        firstAttemptAt: record.firstAttemptAt,
        lastAttemptAt: timestamp,
        completedAt: timestamp,
        result: { ignored: true },
      };
      await this.#storage.webhookLog.save(ignored);
      return {
        statusCode: 200,
        body: { received: true, status: "ignored", eventId },
        headers: headers(),
      };
    }

    try {
      const result = await handler(event);
      const timestamp = this.#now().toISOString();
      const handled = result.handled !== false;
      const storedResult: Record<string, unknown> = {
        handled,
        ...(result.result ?? {}),
        ...(result.transactionId === undefined ? {} : { transactionId: result.transactionId }),
      };
      const updated: ProcessedWebhookRecord = {
        key: record.key,
        provider: record.provider,
        eventId: record.eventId,
        eventType: record.eventType,
        reference: record.reference,
        status: handled ? "processed" : "ignored",
        attempts,
        firstAttemptAt: record.firstAttemptAt,
        lastAttemptAt: timestamp,
        completedAt: timestamp,
        result: storedResult,
      };
      await this.#storage.webhookLog.save(updated);
      return {
        statusCode: 200,
        body: {
          received: true,
          status: handled ? "processed" : "ignored",
          eventId,
          ...(result.transactionId === undefined ? {} : { transactionId: result.transactionId }),
        },
        headers: headers(),
      };
    } catch (error) {
      const timestamp = this.#now().toISOString();
      const errorCode =
        typeof error === "object" &&
        error !== null &&
        "code" in error &&
        typeof (error as { code?: unknown }).code === "string"
          ? (error as { code: string }).code
          : "handler_failed";
      const delay = nextRetryDelayMs(attempts, this.#baseDelayMs, this.#maxDelayMs);
      const nextRetryAt = new Date(this.#now().getTime() + delay).toISOString();
      const failed: ProcessedWebhookRecord = {
        key: record.key,
        provider: record.provider,
        eventId: record.eventId,
        eventType: record.eventType,
        reference: record.reference,
        status: "failed",
        attempts,
        firstAttemptAt: record.firstAttemptAt,
        lastAttemptAt: timestamp,
        nextRetryAt,
        lastErrorCode: errorCode,
      };
      await this.#storage.webhookLog.save(failed);
      return {
        statusCode: 503,
        body: {
          received: false,
          status: "retry",
          eventId,
          attempts,
          retryAfterMs: delay,
          error: errorCode,
        },
        headers: headers({ "retry-after": String(Math.ceil(delay / 1_000)) }),
      };
    }
  }
}

export function createWebhookPipeline(options: WebhookPipelineOptions): WebhookPipeline {
  return new WebhookPipeline(options);
}

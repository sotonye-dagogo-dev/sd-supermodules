/**
 * Provider-neutral checkout service.
 * Creates payments, returns the provider action, confirms from webhook or verify,
 * posts ledger entries once, and emits payment events.
 */

import { randomUUID } from "./browser-runtime.js";
import {
  createEvent,
  type EventEnvelope,
  type EventsRepository,
  type PaymentFailedPayload,
  type PaymentSucceededPayload,
  type ProviderAdapter,
  type ProviderResponse,
  type ServerConfig,
} from "@sd-supermodules/shared";
import type { PaymentProviderId, WalletDestination } from "./domain.js";
import { getCurrencyDefinition, assertMinorUnits } from "./money.js";
import { LedgerService } from "./ledger-service.js";
import {
  createMemoryPaymentsStorage,
  type PaymentRecord,
  type PaymentsStorageAdapter,
} from "./repositories.js";
import type { PaymentWebhookEvent } from "./webhook.js";

export class CheckoutError extends Error {
  readonly code: string;
  readonly provider: string | undefined;

  constructor(code: string, message: string, provider?: string) {
    super(message);
    this.name = "CheckoutError";
    this.code = code;
    this.provider = provider;
  }
}

export interface CheckoutServiceOptions {
  readonly config: ServerConfig;
  readonly adapters: Partial<Record<PaymentProviderId, ProviderAdapter<unknown, unknown>>>;
  readonly storage?: PaymentsStorageAdapter;
  readonly ledger?: LedgerService;
  readonly events?: EventsRepository;
  readonly now?: () => Date;
}

export interface CreateCheckoutInput {
  readonly amountMinor: number;
  readonly currency?: string;
  readonly email: string;
  readonly reference?: string;
  readonly callbackUrl?: string;
  readonly destination: WalletDestination;
  readonly customerId?: string;
  readonly provider?: PaymentProviderId;
  readonly metadata?: Record<string, unknown>;
}

export type CheckoutAction =
  | {
      readonly type: "redirect";
      readonly authorizationUrl: string;
      readonly reference: string;
      readonly accessCode: string | null;
    }
  | {
      readonly type: "bank_transfer";
      readonly reference: string;
    };

export interface CheckoutResult {
  readonly payment: PaymentRecord;
  readonly action: CheckoutAction;
}

export interface CheckoutConfirmationResult {
  readonly payment: PaymentRecord;
  readonly duplicate: boolean;
  readonly ledgerTransactionId?: string;
  readonly event?: EventEnvelope<"payment.succeeded", PaymentSucceededPayload>;
}

export interface CheckoutFailureResult {
  readonly payment: PaymentRecord;
  readonly duplicate: boolean;
  readonly event?: EventEnvelope<"payment.failed", PaymentFailedPayload>;
}

export type CheckoutWebhookResult = CheckoutConfirmationResult | CheckoutFailureResult;

function requireNonEmpty(value: string, field: string): string {
  if (typeof value !== "string" || value.trim().length === 0) {
    throw new CheckoutError("invalid_input", `${field} must be a non-empty string`);
  }
  return value;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function providerResult<T>(
  response: ProviderResponse<unknown>,
  operation: string,
  provider: string,
): T {
  if (!response.ok || !isRecord(response.result)) {
    throw new CheckoutError(
      response.error?.code ?? "provider_failed",
      response.error?.message ?? `${provider} ${operation} failed`,
      provider,
    );
  }
  return response.result as T;
}

function isSuccessStatus(status: string): boolean {
  const normalized = status.trim().toLowerCase();
  return normalized === "success" || normalized === "successful" || normalized === "paid";
}

function isFailureStatus(status: string): boolean {
  const normalized = status.trim().toLowerCase();
  return (
    normalized === "failed" ||
    normalized === "failure" ||
    normalized === "reversed" ||
    normalized === "cancelled" ||
    normalized === "rejected" ||
    normalized === "expired"
  );
}

function destinationValid(destination: WalletDestination): boolean {
  if (destination.kind === "user_wallet") return destination.userId.length > 0;
  if (destination.kind === "merchant_wallet") return destination.merchantId.length > 0;
  if (destination.kind === "escrow_holding") return destination.escrowId.length > 0;
  return false;
}

export class CheckoutService {
  readonly #config: ServerConfig;
  readonly #adapters: Partial<Record<PaymentProviderId, ProviderAdapter<unknown, unknown>>>;
  readonly #storage: PaymentsStorageAdapter;
  readonly #ledger: LedgerService;
  readonly #events: EventsRepository | undefined;
  readonly #now: () => Date;

  constructor(options: CheckoutServiceOptions) {
    this.#config = options.config;
    this.#adapters = options.adapters;
    this.#storage = options.storage ?? createMemoryPaymentsStorage();
    this.#ledger =
      options.ledger ?? new LedgerService({ config: options.config, storage: this.#storage });
    this.#events = options.events;
    this.#now = options.now ?? (() => new Date());
  }

  get storage(): PaymentsStorageAdapter {
    return this.#storage;
  }

  async createCheckout(input: CreateCheckoutInput): Promise<CheckoutResult> {
    const amountMinor = assertMinorUnits(input.amountMinor, "amountMinor");
    if (amountMinor <= 0) {
      throw new CheckoutError("invalid_amount", "amountMinor must be greater than zero");
    }
    requireNonEmpty(input.email, "email");
    if (!destinationValid(input.destination)) {
      throw new CheckoutError("invalid_destination", "destination owner id must not be empty");
    }
    let currency: string;
    try {
      currency = getCurrencyDefinition(input.currency ?? this.#config.currency).code;
    } catch (error) {
      throw new CheckoutError(
        "invalid_currency",
        error instanceof Error ? error.message : "Unknown currency",
      );
    }
    if (!this.#config.payments.currencies.includes(currency)) {
      throw new CheckoutError("currency_not_enabled", `Currency ${currency} is not enabled`);
    }

    const reference = input.reference ?? `pay_${randomUUID()}`;
    requireNonEmpty(reference, "reference");

    const candidates: PaymentProviderId[] = input.provider
      ? [input.provider]
      : [
          this.#config.payments.defaultProvider,
          ...(["paystack", "monnify"] as const).filter(
            (provider) => provider !== this.#config.payments.defaultProvider,
          ),
        ];

    for (const providerId of candidates) {
      const adapter = this.#adapters[providerId];
      if (!adapter || !adapter.capabilities.includes("initialize")) {
        continue;
      }
      if (!(await adapter.isAvailable())) {
        continue;
      }
      const response = await adapter.execute({
        operation: "initialize",
        payload: {
          amountMinor,
          currency,
          email: input.email,
          reference,
          ...(input.callbackUrl === undefined ? {} : { callbackUrl: input.callbackUrl }),
          ...(input.metadata === undefined ? {} : { metadata: input.metadata }),
        },
      });
      const result = providerResult<Record<string, unknown>>(response, "initialize", providerId);
      const authorizationUrl = result.authorizationUrl;
      if (typeof authorizationUrl !== "string" || authorizationUrl.length === 0) {
        throw new CheckoutError(
          "invalid_response",
          `${providerId} initialize response has no authorizationUrl`,
          providerId,
        );
      }
      const providerReference =
        typeof result.providerReference === "string" ? result.providerReference : null;
      const accessCode = typeof result.accessCode === "string" ? result.accessCode : null;
      const timestamp = this.#now().toISOString();
      const payment: PaymentRecord = {
        id: `pay_${randomUUID()}`,
        provider: providerId,
        reference:
          typeof result.reference === "string" && result.reference.length > 0
            ? result.reference
            : reference,
        amountMinor,
        currency,
        email: input.email,
        status: "requires_action",
        method: "provider",
        destination: input.destination,
        ...(input.customerId === undefined ? {} : { customerId: input.customerId }),
        authorizationUrl,
        accessCode,
        providerReference,
        ...(input.metadata === undefined ? {} : { metadata: input.metadata }),
        createdAt: timestamp,
        updatedAt: timestamp,
      };
      const saved = await this.#storage.payments.savePayment(payment);
      return {
        payment: saved,
        action: {
          type: "redirect",
          authorizationUrl,
          reference: saved.reference,
          accessCode,
        },
      };
    }

    if (!this.#config.payments.bankTransferFallbackEnabled) {
      throw new CheckoutError(
        "provider_unavailable",
        "No configured payment provider is available and bank transfer fallback is disabled",
      );
    }
    const provider = input.provider ?? this.#config.payments.defaultProvider;
    const timestamp = this.#now().toISOString();
    const payment: PaymentRecord = {
      id: `pay_${randomUUID()}`,
      provider,
      reference,
      amountMinor,
      currency,
      email: input.email,
      status: "requires_action",
      method: "bank_transfer",
      destination: input.destination,
      ...(input.customerId === undefined ? {} : { customerId: input.customerId }),
      providerReference: null,
      ...(input.metadata === undefined ? {} : { metadata: input.metadata }),
      createdAt: timestamp,
      updatedAt: timestamp,
    };
    const saved = await this.#storage.payments.savePayment(payment);
    return {
      payment: saved,
      action: { type: "bank_transfer", reference: saved.reference },
    };
  }

  async verifyPayment(paymentId: string): Promise<CheckoutWebhookResult> {
    const payment = await this.#requirePayment(paymentId);
    if (payment.status === "succeeded") {
      return {
        payment,
        duplicate: true,
        ...(payment.ledgerTransactionId === undefined
          ? {}
          : { ledgerTransactionId: payment.ledgerTransactionId }),
      };
    }
    if (payment.method !== "provider") {
      throw new CheckoutError(
        "unsupported_verification",
        "Bank transfer payments are confirmed by proof review",
      );
    }
    const adapter = this.#adapters[payment.provider];
    if (!adapter || !(await adapter.isAvailable())) {
      throw new CheckoutError(
        "provider_unavailable",
        `Provider ${payment.provider} is not available`,
        payment.provider,
      );
    }
    const response = await adapter.execute({
      operation: "verify",
      payload: { reference: payment.reference },
    });
    const result = providerResult<Record<string, unknown>>(response, "verify", payment.provider);
    const status = typeof result.status === "string" ? result.status : "pending";
    if (isSuccessStatus(status)) {
      const amountMinor =
        typeof result.amountMinor === "number" ? result.amountMinor : payment.amountMinor;
      const currency = typeof result.currency === "string" ? result.currency : payment.currency;
      return this.#completeSuccess(payment, amountMinor, currency);
    }
    if (isFailureStatus(status)) {
      const reason = typeof result.providerStatus === "string" ? result.providerStatus : status;
      return this.#completeFailure(payment, reason);
    }
    const saved = await this.#storage.payments.savePayment(payment);
    return { payment: saved, duplicate: false };
  }

  async confirmFromWebhook(event: PaymentWebhookEvent): Promise<CheckoutWebhookResult> {
    const payment = await this.#storage.payments.getPaymentByReference(
      event.provider,
      event.reference,
    );
    if (!payment) {
      throw new CheckoutError(
        "payment_not_found",
        `No payment found for ${event.provider} reference ${event.reference}`,
        event.provider,
      );
    }
    if (isSuccessStatus(event.status)) {
      return this.#completeSuccess(payment, event.amount, event.currency);
    }
    if (isFailureStatus(event.status)) {
      return this.#completeFailure(payment, event.status);
    }
    return { payment, duplicate: false };
  }

  async handleWebhookFailure(event: PaymentWebhookEvent): Promise<CheckoutFailureResult> {
    const payment = await this.#storage.payments.getPaymentByReference(
      event.provider,
      event.reference,
    );
    if (!payment) {
      throw new CheckoutError(
        "payment_not_found",
        `No payment found for ${event.provider} reference ${event.reference}`,
        event.provider,
      );
    }
    return this.#completeFailure(payment, event.status);
  }

  async #completeSuccess(
    payment: PaymentRecord,
    amountMinor: number,
    currency: string,
  ): Promise<CheckoutConfirmationResult> {
    if (payment.status === "succeeded") {
      return {
        payment,
        duplicate: true,
        ...(payment.ledgerTransactionId === undefined
          ? {}
          : { ledgerTransactionId: payment.ledgerTransactionId }),
      };
    }
    if (amountMinor !== payment.amountMinor) {
      throw new CheckoutError(
        "amount_mismatch",
        `Provider amount ${amountMinor} does not match payment amount ${payment.amountMinor}`,
        payment.provider,
      );
    }
    if (currency !== payment.currency) {
      throw new CheckoutError(
        "currency_mismatch",
        `Provider currency ${currency} does not match payment currency ${payment.currency}`,
        payment.provider,
      );
    }
    const ledgerResult = await this.#ledger.receivePayment({
      destination: payment.destination,
      amountMinor: payment.amountMinor,
      currency: payment.currency,
      idempotencyKey: `payment:${payment.id}`,
      memo: `Payment ${payment.reference}`,
    });
    const timestamp = this.#now().toISOString();
    const updated: PaymentRecord = {
      ...payment,
      status: "succeeded",
      ledgerTransactionId: ledgerResult.transaction.id,
      confirmedAt: timestamp,
      updatedAt: timestamp,
    };
    const saved = await this.#storage.payments.savePayment(updated);
    const event = createEvent(
      "payment.succeeded",
      {
        paymentId: saved.id,
        provider: saved.provider,
        reference: saved.reference,
        amount: saved.amountMinor,
        currency: saved.currency,
        ...(saved.customerId === undefined ? {} : { customerId: saved.customerId }),
      },
      { source: "payments", occurredAt: timestamp },
    );
    await this.#events?.append(event);
    return {
      payment: saved,
      duplicate: false,
      ledgerTransactionId: ledgerResult.transaction.id,
      event,
    };
  }

  async #completeFailure(payment: PaymentRecord, reason: string): Promise<CheckoutFailureResult> {
    if (payment.status === "succeeded" || payment.status === "failed") {
      return { payment, duplicate: true };
    }
    const timestamp = this.#now().toISOString();
    const updated: PaymentRecord = {
      ...payment,
      status: "failed",
      failureReason: reason,
      updatedAt: timestamp,
    };
    const saved = await this.#storage.payments.savePayment(updated);
    const event = createEvent(
      "payment.failed",
      {
        paymentId: saved.id,
        provider: saved.provider,
        reference: saved.reference,
        amount: saved.amountMinor,
        currency: saved.currency,
        reason,
      },
      { source: "payments", occurredAt: timestamp },
    );
    await this.#events?.append(event);
    return {
      payment: saved,
      duplicate: false,
      event,
    };
  }

  async #requirePayment(id: string): Promise<PaymentRecord> {
    const payment = await this.#storage.payments.getPayment(id);
    if (!payment) {
      throw new CheckoutError("payment_not_found", `Payment ${id} was not found`);
    }
    return payment;
  }
}

export function createCheckoutService(options: CheckoutServiceOptions): CheckoutService {
  return new CheckoutService(options);
}

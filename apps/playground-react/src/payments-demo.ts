import {
  BankTransferService,
  type CheckoutService,
  EscrowService,
  LedgerService,
  createMemoryPaymentsStorage,
  createCheckoutService,
  type PaymentProviderId,
  type PaymentsStorageAdapter,
  type TransferProofRecord,
} from "@sd-supermodules/payments/browser";
import {
  createMemoryEventsRepository,
  defineProvider,
  loadServerConfig,
  type ProviderAdapter,
  type ProviderRequest,
  type ProviderResponse,
  type ServerConfig,
} from "@sd-supermodules/shared";

export interface PlaygroundPaymentsRuntime {
  readonly config: ServerConfig;
  readonly storage: PaymentsStorageAdapter;
  readonly events: ReturnType<typeof createMemoryEventsRepository>;
  readonly ledger: LedgerService;
  readonly escrow: EscrowService;
  readonly checkout: CheckoutService;
  readonly bankTransfer: BankTransferService;
}

function createFakeProvider(id: PaymentProviderId): ProviderAdapter<unknown, unknown> {
  return defineProvider<unknown, unknown>({
    id,
    kind: "payment",
    capabilities: ["initialize", "verify"],
    isAvailable: () => true,
    async execute(request: ProviderRequest<unknown>): Promise<ProviderResponse<unknown>> {
      const payload = request.payload as { reference?: string; amountMinor?: number };
      if (request.operation === "initialize") {
        return {
          ok: true,
          providerId: id,
          operation: request.operation,
          result: {
            provider: id,
            authorizationUrl: `/fake-checkout/${id}/${payload.reference ?? "reference"}`,
            accessCode: `fake-${id}-access`,
            reference: payload.reference ?? `fake-${id}-reference`,
            providerReference: `fake-${id}-provider-ref`,
            amountMinor: payload.amountMinor ?? 125000,
          },
        };
      }
      if (request.operation === "verify") {
        return {
          ok: true,
          providerId: id,
          operation: request.operation,
          result: {
            provider: id,
            status: "success",
            reference: payload.reference ?? "reference",
            amountMinor: 125000,
            currency: "NGN",
            providerStatus: "success",
          },
        };
      }
      return {
        ok: false,
        providerId: id,
        operation: request.operation,
        error: {
          code: "unsupported_operation",
          message: "Unsupported fake operation",
          retryable: false,
        },
      };
    },
  });
}

export function createPlaygroundPaymentsRuntime(): PlaygroundPaymentsRuntime {
  const config = loadServerConfig({
    payments: {
      defaultProvider: "paystack",
      currencies: ["NGN"],
      bankTransferFallbackEnabled: true,
      providerModes: {
        paystack: { testMode: true },
        monnify: { testMode: true },
      },
    },
  });
  const storage = createMemoryPaymentsStorage();
  const events = createMemoryEventsRepository();
  const ledger = new LedgerService({ config, storage });
  const escrow = new EscrowService({ config, storage, ledger });
  const adapters: Partial<Record<PaymentProviderId, ProviderAdapter<unknown, unknown>>> = {
    paystack: createFakeProvider("paystack"),
    monnify: createFakeProvider("monnify"),
  };
  const checkout = createCheckoutService({ config, adapters, storage, ledger, events });
  const bankTransfer = new BankTransferService({ storage });
  return { config, storage, events, ledger, escrow, checkout, bankTransfer };
}

export interface FakeCheckoutSummary {
  readonly provider: PaymentProviderId;
  readonly reference: string;
  readonly paymentId: string;
  readonly status: string;
  readonly duplicate: boolean;
  readonly amountMinor: number;
  readonly currency: string;
  readonly ledgerTransactionId?: string;
  readonly failureReason?: string;
}

export async function simulateFakeCheckout(
  runtime: PlaygroundPaymentsRuntime,
  provider: PaymentProviderId,
  outcome: "success" | "failure",
  counter: number,
  userId = "user-ada",
): Promise<FakeCheckoutSummary> {
  const reference = `PLAY-${provider.toUpperCase()}-${counter}`;
  const created = await runtime.checkout.createCheckout({
    amountMinor: 125_000,
    currency: "NGN",
    email: provider === "monnify" ? "monnify.sample@example.test" : "ada.sample@example.test",
    reference,
    destination: { kind: "user_wallet", userId },
    provider,
    metadata: { playground: true, testModeOnly: provider === "monnify" },
  });
  const event = {
    provider,
    eventId: `fake-evt-${counter}`,
    eventType: outcome === "success" ? "charge.success" : "charge.failed",
    reference: created.payment.reference,
    amount: created.payment.amountMinor,
    currency: created.payment.currency,
    status: outcome,
  };
  const result = await runtime.checkout.confirmFromWebhook(event);
  return {
    provider,
    reference: result.payment.reference,
    paymentId: result.payment.id,
    status: result.payment.status,
    duplicate: result.duplicate,
    amountMinor: result.payment.amountMinor,
    currency: result.payment.currency,
    ...(result.payment.ledgerTransactionId === undefined
      ? {}
      : { ledgerTransactionId: result.payment.ledgerTransactionId }),
    ...(result.payment.failureReason === undefined
      ? {}
      : { failureReason: result.payment.failureReason }),
  };
}

export async function replayFakeWebhook(
  runtime: PlaygroundPaymentsRuntime,
  summary: FakeCheckoutSummary,
  counter: number,
): Promise<FakeCheckoutSummary> {
  const event = {
    provider: summary.provider,
    eventId: `fake-evt-${counter}`,
    eventType: "charge.success",
    reference: summary.reference,
    amount: summary.amountMinor,
    currency: summary.currency,
    status: "success",
  };
  const result = await runtime.checkout.confirmFromWebhook(event);
  return {
    provider: summary.provider,
    reference: result.payment.reference,
    paymentId: result.payment.id,
    status: result.payment.status,
    duplicate: result.duplicate,
    amountMinor: result.payment.amountMinor,
    currency: result.payment.currency,
    ...(result.payment.ledgerTransactionId === undefined
      ? {}
      : { ledgerTransactionId: result.payment.ledgerTransactionId }),
  };
}

export function proofStateLabel(proof: TransferProofRecord | null): string {
  if (!proof) return "No proof yet";
  switch (proof.status) {
    case "PENDING":
      return "Pending review";
    case "ACKNOWLEDGED":
      return "Acknowledged";
    case "VERIFIED":
      return "Verified";
    case "REJECTED":
      return "Rejected";
  }
}

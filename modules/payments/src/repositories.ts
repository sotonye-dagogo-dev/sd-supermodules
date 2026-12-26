import type { ListOptions, Page } from "@sd-supermodules/shared";
import type { AccountKind, PaymentMethod, PaymentProviderId, WalletDestination } from "./domain.js";

/**
 * Payment records and storage interfaces.
 * The host owns the database and runs the reference migrations.
 */

export type PaymentStatus =
  "pending" | "requires_action" | "processing" | "succeeded" | "failed" | "cancelled";

export interface PaymentRecord {
  readonly id: string;
  readonly provider: PaymentProviderId;
  readonly reference: string;
  readonly amountMinor: number;
  readonly currency: string;
  readonly email: string;
  readonly status: PaymentStatus;
  readonly method: PaymentMethod;
  readonly destination: WalletDestination;
  readonly customerId?: string;
  readonly authorizationUrl?: string;
  readonly accessCode?: string | null;
  readonly providerReference?: string | null;
  readonly ledgerTransactionId?: string;
  readonly failureReason?: string;
  readonly metadata?: Record<string, unknown>;
  readonly createdAt: string;
  readonly updatedAt: string;
  readonly confirmedAt?: string;
}

export interface WalletRecord {
  readonly id: string;
  readonly accountId: string;
  readonly kind: AccountKind;
  readonly currency: string;
  readonly ownerId?: string;
  readonly createdAt: string;
}

export type HoldStatus =
  "active" | "partially_released" | "released" | "partially_captured" | "captured";

export interface HoldRecord {
  readonly id: string;
  readonly userId: string;
  readonly currency: string;
  readonly amountMinor: number;
  readonly capturedMinor: number;
  readonly releasedMinor: number;
  readonly status: HoldStatus;
  readonly reference?: string;
  readonly createdAt: string;
  readonly updatedAt: string;
  readonly expiresAt?: string;
}

export type WebhookLogStatus = "processing" | "processed" | "ignored" | "failed";

export interface ProcessedWebhookRecord {
  readonly key: string;
  readonly provider: PaymentProviderId;
  readonly eventId: string;
  readonly eventType: string;
  readonly reference: string;
  readonly status: WebhookLogStatus;
  readonly attempts: number;
  readonly firstAttemptAt: string;
  readonly lastAttemptAt: string;
  readonly nextRetryAt?: string;
  readonly completedAt?: string;
  readonly lastErrorCode?: string;
  readonly result?: Record<string, unknown>;
}

export type TransferProofStatus = "PENDING" | "ACKNOWLEDGED" | "VERIFIED" | "REJECTED";

export interface TransferProofHistoryEntry {
  readonly action: "submitted" | "acknowledged" | "verified" | "rejected";
  readonly at: string;
  readonly actorId: string;
  readonly reason?: string;
}

export interface TransferProofRecord {
  readonly id: string;
  readonly orderId: string;
  readonly reference: string;
  readonly amountMinor: number;
  readonly currency: string;
  readonly proofReference: string;
  readonly status: TransferProofStatus;
  readonly uploadedBy: string;
  readonly createdAt: string;
  readonly updatedAt: string;
  readonly acknowledgedAt?: string;
  readonly verifiedAt?: string;
  readonly rejectedAt?: string;
  readonly rejectionReason?: string;
  readonly history: readonly TransferProofHistoryEntry[];
}

export type WithdrawalStatus = "pending" | "processing" | "paid" | "failed" | "cancelled";

export interface WithdrawalRequestRecord {
  readonly id: string;
  readonly userId: string;
  readonly amountMinor: number;
  readonly currency: string;
  readonly status: WithdrawalStatus;
  readonly transactionId: string;
  readonly idempotencyKey: string;
  readonly destination?: string;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface PaymentsRepository {
  savePayment(payment: PaymentRecord): Promise<PaymentRecord>;
  getPayment(id: string): Promise<PaymentRecord | null>;
  getPaymentByReference(
    provider: PaymentProviderId,
    reference: string,
  ): Promise<PaymentRecord | null>;
  listPayments(options?: ListOptions): Promise<Page<PaymentRecord>>;
}

export interface WalletsRepository {
  saveWallet(wallet: WalletRecord): Promise<WalletRecord>;
  getWallet(id: string): Promise<WalletRecord | null>;
  getWalletByAccount(accountId: string): Promise<WalletRecord | null>;
  listWallets(options?: ListOptions): Promise<Page<WalletRecord>>;
}

export interface HoldsRepository {
  saveHold(hold: HoldRecord): Promise<HoldRecord>;
  getHold(id: string): Promise<HoldRecord | null>;
  listHolds(userId?: string, options?: ListOptions): Promise<Page<HoldRecord>>;
}

export interface WebhookLogRepository {
  insertIfAbsent(record: ProcessedWebhookRecord): Promise<boolean>;
  save(record: ProcessedWebhookRecord): Promise<ProcessedWebhookRecord>;
  get(key: string): Promise<ProcessedWebhookRecord | null>;
  list(options?: ListOptions): Promise<Page<ProcessedWebhookRecord>>;
}

export interface TransferProofsRepository {
  saveProof(proof: TransferProofRecord): Promise<TransferProofRecord>;
  getProof(id: string): Promise<TransferProofRecord | null>;
  listProofs(orderId?: string, options?: ListOptions): Promise<Page<TransferProofRecord>>;
}

export interface WithdrawalRequestsRepository {
  saveWithdrawal(request: WithdrawalRequestRecord): Promise<WithdrawalRequestRecord>;
  getWithdrawal(id: string): Promise<WithdrawalRequestRecord | null>;
  getWithdrawalByIdempotencyKey(key: string): Promise<WithdrawalRequestRecord | null>;
  listWithdrawals(userId?: string, options?: ListOptions): Promise<Page<WithdrawalRequestRecord>>;
}

export interface PaymentsStorageAdapter {
  readonly payments: PaymentsRepository;
  readonly wallets: WalletsRepository;
  readonly holds: HoldsRepository;
  readonly webhookLog: WebhookLogRepository;
  readonly proofs: TransferProofsRepository;
  readonly withdrawals: WithdrawalRequestsRepository;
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

function saveCopy<T>(map: Map<string, T>, key: string, value: T): T {
  const copy = Object.freeze(structuredClone(value));
  map.set(key, copy);
  return structuredClone(copy);
}

export function createMemoryPaymentsStorage(): PaymentsStorageAdapter {
  const payments = new Map<string, PaymentRecord>();
  const wallets = new Map<string, WalletRecord>();
  const holds = new Map<string, HoldRecord>();
  const webhookLog = new Map<string, ProcessedWebhookRecord>();
  const proofs = new Map<string, TransferProofRecord>();
  const withdrawals = new Map<string, WithdrawalRequestRecord>();

  return {
    payments: {
      async savePayment(payment) {
        return saveCopy(payments, payment.id, payment);
      },
      async getPayment(id) {
        const value = payments.get(id);
        return value === undefined ? null : structuredClone(value);
      },
      async getPaymentByReference(provider, reference) {
        for (const payment of payments.values()) {
          if (payment.provider === provider && payment.reference === reference) {
            return structuredClone(payment);
          }
        }
        return null;
      },
      async listPayments(options) {
        return paginate([...payments.values()], options);
      },
    },
    wallets: {
      async saveWallet(wallet) {
        return saveCopy(wallets, wallet.id, wallet);
      },
      async getWallet(id) {
        const value = wallets.get(id);
        return value === undefined ? null : structuredClone(value);
      },
      async getWalletByAccount(accountId) {
        for (const wallet of wallets.values()) {
          if (wallet.accountId === accountId) {
            return structuredClone(wallet);
          }
        }
        return null;
      },
      async listWallets(options) {
        return paginate([...wallets.values()], options);
      },
    },
    holds: {
      async saveHold(hold) {
        return saveCopy(holds, hold.id, hold);
      },
      async getHold(id) {
        const value = holds.get(id);
        return value === undefined ? null : structuredClone(value);
      },
      async listHolds(userId, options) {
        const items =
          userId === undefined
            ? [...holds.values()]
            : [...holds.values()].filter((hold) => hold.userId === userId);
        return paginate(items, options);
      },
    },
    webhookLog: {
      async insertIfAbsent(record) {
        if (webhookLog.has(record.key)) {
          return false;
        }
        webhookLog.set(record.key, Object.freeze(structuredClone(record)));
        return true;
      },
      async save(record) {
        return saveCopy(webhookLog, record.key, record);
      },
      async get(key) {
        const value = webhookLog.get(key);
        return value === undefined ? null : structuredClone(value);
      },
      async list(options) {
        return paginate([...webhookLog.values()], options);
      },
    },
    proofs: {
      async saveProof(proof) {
        return saveCopy(proofs, proof.id, proof);
      },
      async getProof(id) {
        const value = proofs.get(id);
        return value === undefined ? null : structuredClone(value);
      },
      async listProofs(orderId, options) {
        const items =
          orderId === undefined
            ? [...proofs.values()]
            : [...proofs.values()].filter((proof) => proof.orderId === orderId);
        return paginate(items, options);
      },
    },
    withdrawals: {
      async saveWithdrawal(request) {
        return saveCopy(withdrawals, request.id, request);
      },
      async getWithdrawal(id) {
        const value = withdrawals.get(id);
        return value === undefined ? null : structuredClone(value);
      },
      async getWithdrawalByIdempotencyKey(key) {
        for (const request of withdrawals.values()) {
          if (request.idempotencyKey === key) {
            return structuredClone(request);
          }
        }
        return null;
      },
      async listWithdrawals(userId, options) {
        const items =
          userId === undefined
            ? [...withdrawals.values()]
            : [...withdrawals.values()].filter((item) => item.userId === userId);
        return paginate(items, options);
      },
    },
  };
}

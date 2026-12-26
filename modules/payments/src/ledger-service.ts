/**
 * Payments ledger service.
 * Posts balanced, append-only entries in integer minor units.
 * Idempotency keys make every wallet operation safe to retry.
 */

import { randomUUID } from "node:crypto";
import {
  computeBalance,
  Ledger,
  type LedgerAccountType,
  type LedgerEntry,
  type LedgerTransaction,
  type NormalBalance,
  type SharedConfig,
} from "@sd-supermodules/shared";
import type { AccountKind, WalletDestination } from "./domain.js";
import { assertMinorUnits, getCurrencyDefinition } from "./money.js";
import type { PaymentsStorageAdapter, WithdrawalRequestRecord } from "./repositories.js";

export class LedgerServiceError extends Error {
  readonly code: string;

  constructor(code: string, message: string) {
    super(message);
    this.name = "LedgerServiceError";
    this.code = code;
  }
}

export interface ChartAccountDefinition {
  readonly kind: AccountKind;
  readonly type: LedgerAccountType;
  readonly normalBalance: NormalBalance;
  readonly description: string;
}

export const CHART_OF_ACCOUNTS: readonly ChartAccountDefinition[] = Object.freeze([
  Object.freeze({
    kind: "user_wallet",
    type: "liability",
    normalBalance: "credit",
    description: "User wallet balance owed by the provider.",
  }),
  Object.freeze({
    kind: "merchant_wallet",
    type: "liability",
    normalBalance: "credit",
    description: "Merchant wallet balance owed by the provider.",
  }),
  Object.freeze({
    kind: "platform_revenue",
    type: "revenue",
    normalBalance: "credit",
    description: "Platform fees, commissions, and revenue.",
  }),
  Object.freeze({
    kind: "provider_clearing",
    type: "asset",
    normalBalance: "debit",
    description: "Funds held by payment providers in clearing.",
  }),
  Object.freeze({
    kind: "escrow_holding",
    type: "liability",
    normalBalance: "credit",
    description: "Held funds waiting for release or settlement.",
  }),
]);

function accountDefinition(kind: AccountKind): ChartAccountDefinition {
  const definition = CHART_OF_ACCOUNTS.find((item) => item.kind === kind);
  if (!definition) {
    throw new LedgerServiceError("unknown_account_kind", `Unknown account kind ${kind}`);
  }
  return definition;
}

export interface LedgerServiceOptions {
  readonly ledger?: Ledger;
  readonly config?: SharedConfig;
  readonly storage?: PaymentsStorageAdapter;
  readonly now?: () => Date;
}

export interface TopUpInput {
  readonly userId: string;
  readonly amountMinor: number;
  readonly currency?: string;
  readonly idempotencyKey: string;
  readonly memo?: string;
}

export interface SpendInput {
  readonly userId: string;
  readonly amountMinor: number;
  readonly currency?: string;
  readonly idempotencyKey: string;
  readonly merchantId?: string;
  readonly memo?: string;
}

export interface TransferInput {
  readonly fromUserId: string;
  readonly toUserId: string;
  readonly amountMinor: number;
  readonly currency?: string;
  readonly idempotencyKey: string;
  readonly memo?: string;
}

export interface ReceivePaymentInput {
  readonly destination: WalletDestination;
  readonly amountMinor: number;
  readonly currency?: string;
  readonly idempotencyKey: string;
  readonly memo?: string;
}

export interface WithdrawalRequestInput {
  readonly userId: string;
  readonly amountMinor: number;
  readonly currency?: string;
  readonly idempotencyKey: string;
  readonly destination?: string;
}

export interface SettlementInput {
  readonly merchantId: string;
  readonly amountMinor: number;
  readonly currency?: string;
  readonly idempotencyKey: string;
  readonly feeMinor?: number;
  readonly escrowId?: string;
  readonly memo?: string;
}

export interface WalletOperationResult {
  readonly transaction: LedgerTransaction;
  readonly balanceMinor: number;
}

export interface WithdrawalOperationResult extends WalletOperationResult {
  readonly withdrawal: WithdrawalRequestRecord;
}

interface IdempotentRecord {
  readonly signature: string;
  readonly promise: Promise<unknown>;
}

export class LedgerService {
  readonly ledger: Ledger;
  readonly #config: SharedConfig | undefined;
  readonly #storage: PaymentsStorageAdapter | undefined;
  readonly #now: () => Date;
  readonly #idempotency = new Map<string, IdempotentRecord>();
  readonly #accounts = new Map<string, { kind: AccountKind; currency: string }>();
  #sequence = 0;

  constructor(options: LedgerServiceOptions = {}) {
    this.ledger = options.ledger ?? new Ledger();
    this.#config = options.config;
    this.#storage = options.storage;
    this.#now = options.now ?? (() => new Date());
  }

  accountId(kind: AccountKind, ownerId: string | undefined, currency: string): string {
    const code = getCurrencyDefinition(currency).code;
    const owner =
      kind === "platform_revenue" || kind === "provider_clearing" ? "platform" : ownerId;
    if (owner === undefined || owner.length === 0) {
      throw new LedgerServiceError(
        "missing_account_owner",
        `Account kind ${kind} needs an owner id`,
      );
    }
    const id = `acct:${kind}:${code}:${owner}`;
    if (!this.#accounts.has(id)) {
      this.#accounts.set(id, { kind, currency: code });
    }
    return id;
  }

  walletAccountId(userId: string, currency: string): string {
    return this.accountId("user_wallet", userId, currency);
  }

  merchantAccountId(merchantId: string, currency: string): string {
    return this.accountId("merchant_wallet", merchantId, currency);
  }

  escrowAccountId(escrowId: string, currency: string): string {
    return this.accountId("escrow_holding", escrowId, currency);
  }

  providerClearingAccountId(currency: string): string {
    return this.accountId("provider_clearing", undefined, currency);
  }

  revenueAccountId(currency: string): string {
    return this.accountId("platform_revenue", undefined, currency);
  }

  accountBalance(accountId: string): number {
    const account = this.#accounts.get(accountId);
    const normal: NormalBalance = account ? accountDefinition(account.kind).normalBalance : "debit";
    return computeBalance(this.ledger.entries, accountId, normal);
  }

  walletBalance(userId: string, currency = "NGN"): number {
    const accountId = this.walletAccountId(userId, currency);
    return this.accountBalance(accountId);
  }

  transaction(id: string): LedgerTransaction | undefined {
    return this.ledger.transactions.find((transaction) => transaction.id === id);
  }

  async topUp(input: TopUpInput): Promise<WalletOperationResult> {
    const currency = this.#resolveCurrency(input.currency);
    const amount = validatePositiveMinor(input.amountMinor, "amountMinor");
    return this.#runIdempotent(
      input.idempotencyKey,
      `topUp:${input.userId}:${currency}:${amount}`,
      () => {
        const clearing = this.providerClearingAccountId(currency);
        const wallet = this.walletAccountId(input.userId, currency);
        const transaction = this.#post(
          currency,
          input.memo ?? "Wallet top-up",
          [
            { accountId: clearing, direction: "debit", amount },
            { accountId: wallet, direction: "credit", amount },
          ],
          input.idempotencyKey,
        );
        return {
          transaction,
          balanceMinor: this.accountBalance(wallet),
        };
      },
    );
  }

  async receivePayment(input: ReceivePaymentInput): Promise<WalletOperationResult> {
    const currency = this.#resolveCurrency(input.currency);
    const amount = validatePositiveMinor(input.amountMinor, "amountMinor");
    const target = this.#destinationAccount(input.destination, currency);
    return this.#runIdempotent(
      input.idempotencyKey,
      `receivePayment:${target}:${currency}:${amount}`,
      () => {
        const clearing = this.providerClearingAccountId(currency);
        const transaction = this.#post(
          currency,
          input.memo ?? "Provider payment received",
          [
            { accountId: clearing, direction: "debit", amount },
            { accountId: target, direction: "credit", amount },
          ],
          input.idempotencyKey,
        );
        return { transaction, balanceMinor: this.accountBalance(target) };
      },
    );
  }

  async spend(input: SpendInput): Promise<WalletOperationResult> {
    const currency = this.#resolveCurrency(input.currency);
    const amount = validatePositiveMinor(input.amountMinor, "amountMinor");
    const target =
      input.merchantId === undefined
        ? this.revenueAccountId(currency)
        : this.merchantAccountId(input.merchantId, currency);
    return this.#runIdempotent(
      input.idempotencyKey,
      `spend:${input.userId}:${target}:${currency}:${amount}`,
      () => {
        const wallet = this.walletAccountId(input.userId, currency);
        this.#assertFundsAvailable(wallet, amount);
        const transaction = this.#post(
          currency,
          input.memo ?? "Wallet spend",
          [
            { accountId: wallet, direction: "debit", amount },
            { accountId: target, direction: "credit", amount },
          ],
          input.idempotencyKey,
        );
        return { transaction, balanceMinor: this.accountBalance(wallet) };
      },
    );
  }

  async transfer(input: TransferInput): Promise<WalletOperationResult> {
    const currency = this.#resolveCurrency(input.currency);
    const amount = validatePositiveMinor(input.amountMinor, "amountMinor");
    return this.#runIdempotent(
      input.idempotencyKey,
      `transfer:${input.fromUserId}:${input.toUserId}:${currency}:${amount}`,
      () => {
        const from = this.walletAccountId(input.fromUserId, currency);
        const to = this.walletAccountId(input.toUserId, currency);
        this.#assertFundsAvailable(from, amount);
        const transaction = this.#post(
          currency,
          input.memo ?? "Wallet transfer",
          [
            { accountId: from, direction: "debit", amount },
            { accountId: to, direction: "credit", amount },
          ],
          input.idempotencyKey,
        );
        return { transaction, balanceMinor: this.accountBalance(from) };
      },
    );
  }

  async requestWithdrawal(input: WithdrawalRequestInput): Promise<WithdrawalOperationResult> {
    const currency = this.#resolveCurrency(input.currency);
    const amount = validatePositiveMinor(input.amountMinor, "amountMinor");
    return this.#runIdempotent(
      input.idempotencyKey,
      `withdrawal:${input.userId}:${currency}:${amount}`,
      async () => {
        const wallet = this.walletAccountId(input.userId, currency);
        this.#assertFundsAvailable(wallet, amount);
        const transaction = this.#post(
          currency,
          "Withdrawal request",
          [
            { accountId: wallet, direction: "debit", amount },
            { accountId: this.providerClearingAccountId(currency), direction: "credit", amount },
          ],
          input.idempotencyKey,
        );
        const timestamp = this.#now().toISOString();
        const withdrawal: WithdrawalRequestRecord = {
          id: `wdr_${randomUUID()}`,
          userId: input.userId,
          amountMinor: amount,
          currency,
          status: "pending",
          transactionId: transaction.id,
          idempotencyKey: input.idempotencyKey,
          ...(input.destination === undefined ? {} : { destination: input.destination }),
          createdAt: timestamp,
          updatedAt: timestamp,
        };
        await this.#storage?.withdrawals.saveWithdrawal(withdrawal);
        return {
          transaction,
          balanceMinor: this.accountBalance(wallet),
          withdrawal,
        };
      },
    );
  }

  async settle(input: SettlementInput): Promise<WalletOperationResult> {
    const currency = this.#resolveCurrency(input.currency);
    const amount = validatePositiveMinor(input.amountMinor, "amountMinor");
    const fee = input.feeMinor === undefined ? 0 : assertMinorUnits(input.feeMinor, "feeMinor");
    if (fee > amount) {
      throw new LedgerServiceError("invalid_fee", "feeMinor must not exceed amountMinor");
    }
    return this.#runIdempotent(
      input.idempotencyKey,
      `settle:${input.merchantId}:${input.escrowId ?? "clearing"}:${currency}:${amount}:${fee}`,
      () => {
        const source =
          input.escrowId === undefined
            ? this.providerClearingAccountId(currency)
            : this.escrowAccountId(input.escrowId, currency);
        const merchant = this.merchantAccountId(input.merchantId, currency);
        const revenue = this.revenueAccountId(currency);
        const entries: Array<{
          accountId: string;
          direction: "debit" | "credit";
          amount: number;
        }> = [{ accountId: source, direction: "debit", amount }];
        if (amount - fee > 0) {
          entries.push({ accountId: merchant, direction: "credit", amount: amount - fee });
        }
        if (fee > 0) {
          entries.push({ accountId: revenue, direction: "credit", amount: fee });
        }
        const transaction = this.#post(
          currency,
          input.memo ?? "Merchant settlement",
          entries,
          input.idempotencyKey,
        );
        return { transaction, balanceMinor: this.accountBalance(merchant) };
      },
    );
  }

  async postBalanced(
    input: {
      readonly currency: string;
      readonly memo: string;
      readonly entries: readonly {
        readonly accountId: string;
        readonly direction: "debit" | "credit";
        readonly amount: number;
      }[];
    },
    idempotencyKey: string,
    signature: string,
  ): Promise<LedgerTransaction> {
    return this.#runIdempotent(idempotencyKey, signature, () => {
      const currency = this.#resolveCurrency(input.currency);
      const entries = input.entries.map((entry) => ({
        ...entry,
        amount: validatePositiveMinor(entry.amount, "entry.amount"),
      }));
      return this.#post(currency, input.memo, entries);
    });
  }

  assertFundsAvailable(accountId: string, amount: number): void {
    const value = validatePositiveMinor(amount, "amountMinor");
    this.#assertFundsAvailable(accountId, value);
  }

  #runIdempotent<T>(key: string, signature: string, action: () => T | Promise<T>): Promise<T> {
    if (key.length === 0) {
      return Promise.reject(
        new LedgerServiceError("missing_idempotency_key", "idempotencyKey is required"),
      );
    }
    const existing = this.#idempotency.get(key);
    if (existing) {
      if (existing.signature !== signature) {
        return Promise.reject(
          new LedgerServiceError(
            "idempotency_conflict",
            `idempotencyKey ${key} was used for a different operation`,
          ),
        );
      }
      return existing.promise as Promise<T>;
    }
    const promise = Promise.resolve().then(action);
    this.#idempotency.set(key, { signature, promise });
    promise.catch(() => {
      if (this.#idempotency.get(key)?.promise === promise) {
        this.#idempotency.delete(key);
      }
    });
    return promise;
  }

  #destinationAccount(destination: WalletDestination, currency: string): string {
    switch (destination.kind) {
      case "user_wallet":
        return this.walletAccountId(destination.userId, currency);
      case "merchant_wallet":
        return this.merchantAccountId(destination.merchantId, currency);
      case "escrow_holding":
        return this.escrowAccountId(destination.escrowId, currency);
    }
  }

  #post(
    currency: string,
    memo: string,
    entries: readonly {
      readonly accountId: string;
      readonly direction: "debit" | "credit";
      readonly amount: number;
    }[],
    _idempotencyKey?: string,
  ): LedgerTransaction {
    this.#sequence += 1;
    const transactionId = `txn_${randomUUID()}`;
    return this.ledger.post({
      id: transactionId,
      postedAt: this.#now().toISOString(),
      currency,
      memo,
      entries: entries.map((entry, index) => ({
        id: `${transactionId}_${this.#sequence}_${index}`,
        accountId: entry.accountId,
        direction: entry.direction,
        amount: entry.amount,
      })),
    });
  }

  #assertFundsAvailable(accountId: string, amount: number): void {
    const balance = this.accountBalance(accountId);
    if (balance >= amount) {
      return;
    }
    const walletPolicy = this.#config?.payments.wallet;
    const allowOverdraft = walletPolicy?.allowOverdraft === true;
    const maxOverdraft = walletPolicy?.maxOverdraftMinor ?? 0;
    if (allowOverdraft && balance - amount >= -maxOverdraft) {
      return;
    }
    throw new LedgerServiceError(
      "insufficient_funds",
      `Wallet ${accountId} has ${balance} minor units but ${amount} is required`,
    );
  }

  #resolveCurrency(currency: string | undefined): string {
    return getCurrencyDefinition(currency ?? this.#config?.currency ?? "NGN").code;
  }
}

function validatePositiveMinor(value: number, field: string): number {
  let amount: number;
  try {
    amount = assertMinorUnits(value, field);
  } catch (error) {
    throw new LedgerServiceError(
      "invalid_amount",
      error instanceof Error ? error.message : `${field} must be a valid minor-unit amount`,
    );
  }
  if (amount <= 0) {
    throw new LedgerServiceError("invalid_amount", `${field} must be greater than zero`);
  }
  return amount;
}

export function entriesForAccount(
  entries: readonly LedgerEntry[],
  accountId: string,
): readonly LedgerEntry[] {
  return Object.freeze(entries.filter((entry) => entry.accountId === accountId));
}

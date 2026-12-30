/**
 * Payments ledger service.
 * Posts balanced, append-only entries in integer minor units.
 * Idempotency keys and wallet balances persist in the storage transaction.
 */

import { createHash, randomUUID } from "node:crypto";
import {
  computeBalance,
  Ledger,
  postLedgerTransaction,
  type LedgerAccountType,
  type LedgerEntry,
  type LedgerTransaction,
  type NormalBalance,
  type SharedConfig,
} from "@sd-supermodules/shared";
import type { AccountKind, WalletDestination } from "./domain.js";
import { assertMinorUnits, getCurrencyDefinition } from "./money.js";
import {
  createMemoryPaymentsStorage,
  type PaymentsStorageAdapter,
  type WithdrawalRequestRecord,
} from "./repositories.js";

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

const PROJECTED_KINDS: ReadonlySet<AccountKind> = new Set([
  "user_wallet",
  "merchant_wallet",
  "escrow_holding",
]);

function accountDefinition(kind: AccountKind): ChartAccountDefinition {
  const definition = CHART_OF_ACCOUNTS.find((item) => item.kind === kind);
  if (!definition) {
    throw new LedgerServiceError("unknown_account_kind", `Unknown account kind ${kind}`);
  }
  return definition;
}

function accountKindFromId(accountId: string): AccountKind | null {
  const match = /^acct:([^:]+):/.exec(accountId);
  if (!match) {
    return null;
  }
  const kind = match[1] as AccountKind;
  return CHART_OF_ACCOUNTS.some((item) => item.kind === kind) ? kind : null;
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

interface EntryInput {
  readonly accountId: string;
  readonly direction: "debit" | "credit";
  readonly amount: number;
}

interface IdempotentOutcome<T> {
  readonly value: T;
  readonly resultReference: string;
}

export class LedgerService {
  readonly ledger: Ledger;
  readonly #config: SharedConfig | undefined;
  readonly #storage: PaymentsStorageAdapter;
  readonly #now: () => Date;

  constructor(options: LedgerServiceOptions = {}) {
    this.ledger = options.ledger ?? new Ledger();
    this.#config = options.config;
    this.#storage = options.storage ?? createMemoryPaymentsStorage();
    this.#now = options.now ?? (() => new Date());
  }

  get storage(): PaymentsStorageAdapter {
    return this.#storage;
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
    return `acct:${kind}:${code}:${owner}`;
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
    const kind = accountKindFromId(accountId);
    const normal: NormalBalance = kind ? accountDefinition(kind).normalBalance : "debit";
    return computeBalance(this.ledger.entries, accountId, normal);
  }

  walletBalance(userId: string, currency = "NGN"): number {
    const accountId = this.walletAccountId(userId, currency);
    return this.accountBalance(accountId);
  }

  transaction(id: string): LedgerTransaction | undefined {
    return this.ledger.transactions.find((transaction) => transaction.id === id);
  }

  recordCommittedTransaction(transaction: LedgerTransaction): void {
    if (this.ledger.transactions.some((item) => item.id === transaction.id)) {
      return;
    }
    this.ledger.post({
      id: transaction.id,
      postedAt: transaction.postedAt,
      currency: transaction.currency,
      ...(transaction.memo === undefined ? {} : { memo: transaction.memo }),
      entries: transaction.entries.map((entry) => ({
        id: entry.id,
        accountId: entry.accountId,
        direction: entry.direction,
        amount: entry.amount,
        ...(entry.memo === undefined ? {} : { memo: entry.memo }),
      })),
    });
  }

  async topUp(input: TopUpInput): Promise<WalletOperationResult> {
    const currency = this.#resolveCurrency(input.currency);
    const amount = validatePositiveMinor(input.amountMinor, "amountMinor");
    const wallet = this.walletAccountId(input.userId, currency);
    const clearing = this.providerClearingAccountId(currency);
    const memo = input.memo ?? "Wallet top-up";
    const result = await this.#runIdempotent(
      "ledger",
      input.idempotencyKey,
      `topUp:${input.userId}:${currency}:${amount}:${memo}`,
      async (tx) => {
        const transaction = await this.#postEntries(tx, currency, memo, [
          { accountId: clearing, direction: "debit", amount },
          { accountId: wallet, direction: "credit", amount },
        ]);
        return {
          value: {
            transaction,
            balanceMinor: await this.#balanceInTx(tx, wallet),
          },
          resultReference: transaction.id,
        };
      },
      async (tx, record) => {
        const transaction = await this.#requireTransaction(tx, record.resultReference);
        return {
          transaction,
          balanceMinor: await this.#balanceInTx(tx, wallet),
        };
      },
    );
    this.recordCommittedTransaction(result.transaction);
    return result;
  }

  async receivePayment(input: ReceivePaymentInput): Promise<WalletOperationResult> {
    const currency = this.#resolveCurrency(input.currency);
    const amount = validatePositiveMinor(input.amountMinor, "amountMinor");
    const target = this.#destinationAccount(input.destination, currency);
    const clearing = this.providerClearingAccountId(currency);
    const memo = input.memo ?? "Provider payment received";
    const result = await this.#runIdempotent(
      "ledger",
      input.idempotencyKey,
      `receivePayment:${target}:${currency}:${amount}:${memo}`,
      async (tx) => {
        const transaction = await this.#postEntries(tx, currency, memo, [
          { accountId: clearing, direction: "debit", amount },
          { accountId: target, direction: "credit", amount },
        ]);
        return {
          value: {
            transaction,
            balanceMinor: await this.#balanceInTx(tx, target),
          },
          resultReference: transaction.id,
        };
      },
      async (tx, record) => {
        const transaction = await this.#requireTransaction(tx, record.resultReference);
        return {
          transaction,
          balanceMinor: await this.#balanceInTx(tx, target),
        };
      },
    );
    this.recordCommittedTransaction(result.transaction);
    return result;
  }

  async spend(input: SpendInput): Promise<WalletOperationResult> {
    const currency = this.#resolveCurrency(input.currency);
    const amount = validatePositiveMinor(input.amountMinor, "amountMinor");
    const wallet = this.walletAccountId(input.userId, currency);
    const target =
      input.merchantId === undefined
        ? this.revenueAccountId(currency)
        : this.merchantAccountId(input.merchantId, currency);
    const memo = input.memo ?? "Wallet spend";
    const result = await this.#runIdempotent(
      "ledger",
      input.idempotencyKey,
      `spend:${wallet}:${target}:${currency}:${amount}:${memo}`,
      async (tx) => {
        const transaction = await this.#postEntries(tx, currency, memo, [
          { accountId: wallet, direction: "debit", amount },
          { accountId: target, direction: "credit", amount },
        ]);
        return {
          value: {
            transaction,
            balanceMinor: await this.#balanceInTx(tx, wallet),
          },
          resultReference: transaction.id,
        };
      },
      async (tx, record) => {
        const transaction = await this.#requireTransaction(tx, record.resultReference);
        return {
          transaction,
          balanceMinor: await this.#balanceInTx(tx, wallet),
        };
      },
    );
    this.recordCommittedTransaction(result.transaction);
    return result;
  }

  async transfer(input: TransferInput): Promise<WalletOperationResult> {
    const currency = this.#resolveCurrency(input.currency);
    const amount = validatePositiveMinor(input.amountMinor, "amountMinor");
    const from = this.walletAccountId(input.fromUserId, currency);
    const to = this.walletAccountId(input.toUserId, currency);
    const memo = input.memo ?? "Wallet transfer";
    const result = await this.#runIdempotent(
      "ledger",
      input.idempotencyKey,
      `transfer:${from}:${to}:${currency}:${amount}:${memo}`,
      async (tx) => {
        const transaction = await this.#postEntries(tx, currency, memo, [
          { accountId: from, direction: "debit", amount },
          { accountId: to, direction: "credit", amount },
        ]);
        return {
          value: {
            transaction,
            balanceMinor: await this.#balanceInTx(tx, from),
          },
          resultReference: transaction.id,
        };
      },
      async (tx, record) => {
        const transaction = await this.#requireTransaction(tx, record.resultReference);
        return {
          transaction,
          balanceMinor: await this.#balanceInTx(tx, from),
        };
      },
    );
    this.recordCommittedTransaction(result.transaction);
    return result;
  }

  async requestWithdrawal(input: WithdrawalRequestInput): Promise<WithdrawalOperationResult> {
    const currency = this.#resolveCurrency(input.currency);
    const amount = validatePositiveMinor(input.amountMinor, "amountMinor");
    const wallet = this.walletAccountId(input.userId, currency);
    const clearing = this.providerClearingAccountId(currency);
    const result = await this.#runIdempotent(
      "ledger",
      input.idempotencyKey,
      `withdrawal:${input.userId}:${currency}:${amount}:${input.destination ?? ""}`,
      async (tx) => {
        const transaction = await this.#postEntries(tx, currency, "Withdrawal request", [
          { accountId: wallet, direction: "debit", amount },
          { accountId: clearing, direction: "credit", amount },
        ]);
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
        await tx.withdrawals.saveWithdrawal(withdrawal);
        return {
          value: {
            transaction,
            balanceMinor: await this.#balanceInTx(tx, wallet),
            withdrawal,
          },
          resultReference: withdrawal.id,
        };
      },
      async (tx, record) => {
        const withdrawal = await tx.withdrawals.getWithdrawal(record.resultReference);
        if (!withdrawal) {
          throw new LedgerServiceError(
            "idempotency_result_missing",
            `Withdrawal ${record.resultReference} was not found`,
          );
        }
        const transaction = await this.#requireTransaction(tx, withdrawal.transactionId);
        return {
          transaction,
          balanceMinor: await this.#balanceInTx(tx, wallet),
          withdrawal,
        };
      },
    );
    this.recordCommittedTransaction(result.transaction);
    return result;
  }

  async settle(input: SettlementInput): Promise<WalletOperationResult> {
    const currency = this.#resolveCurrency(input.currency);
    const amount = validatePositiveMinor(input.amountMinor, "amountMinor");
    const fee = input.feeMinor === undefined ? 0 : assertMinorUnits(input.feeMinor, "feeMinor");
    if (fee > amount) {
      throw new LedgerServiceError("invalid_fee", "feeMinor must not exceed amountMinor");
    }
    const source =
      input.escrowId === undefined
        ? this.providerClearingAccountId(currency)
        : this.escrowAccountId(input.escrowId, currency);
    const merchant = this.merchantAccountId(input.merchantId, currency);
    const revenue = this.revenueAccountId(currency);
    const memo = input.memo ?? "Merchant settlement";
    const entries: EntryInput[] = [{ accountId: source, direction: "debit", amount }];
    if (amount - fee > 0) {
      entries.push({ accountId: merchant, direction: "credit", amount: amount - fee });
    }
    if (fee > 0) {
      entries.push({ accountId: revenue, direction: "credit", amount: fee });
    }
    const result = await this.#runIdempotent(
      "ledger",
      input.idempotencyKey,
      `settle:${input.merchantId}:${input.escrowId ?? "clearing"}:${currency}:${amount}:${fee}:${memo}`,
      async (tx) => {
        const transaction = await this.#postEntries(tx, currency, memo, entries);
        return {
          value: {
            transaction,
            balanceMinor: await this.#balanceInTx(tx, merchant),
          },
          resultReference: transaction.id,
        };
      },
      async (tx, record) => {
        const transaction = await this.#requireTransaction(tx, record.resultReference);
        return {
          transaction,
          balanceMinor: await this.#balanceInTx(tx, merchant),
        };
      },
    );
    this.recordCommittedTransaction(result.transaction);
    return result;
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
    const currency = this.#resolveCurrency(input.currency);
    const entries = input.entries.map((entry) => ({
      ...entry,
      amount: validatePositiveMinor(entry.amount, "entry.amount"),
    }));
    const result = await this.#runIdempotent(
      "ledger",
      idempotencyKey,
      signature,
      async (tx) => {
        const transaction = await this.#postEntries(tx, currency, input.memo, entries);
        return { value: transaction, resultReference: transaction.id };
      },
      async (tx, record) => this.#requireTransaction(tx, record.resultReference),
    );
    this.recordCommittedTransaction(result);
    return result;
  }

  async postBalancedWithinTransaction(
    tx: PaymentsStorageAdapter,
    input: {
      readonly currency: string;
      readonly memo: string;
      readonly entries: readonly EntryInput[];
    },
  ): Promise<LedgerTransaction> {
    const currency = this.#resolveCurrency(input.currency);
    const entries = input.entries.map((entry) => ({
      ...entry,
      amount: validatePositiveMinor(entry.amount, "entry.amount"),
    }));
    return this.#postEntries(tx, currency, input.memo, entries);
  }

  assertFundsAvailable(accountId: string, amount: number): void {
    const value = validatePositiveMinor(amount, "amountMinor");
    this.#assertFundsAvailable(accountId, value);
  }

  async #runIdempotent<T>(
    scope: string,
    key: string,
    signature: string,
    action: (tx: PaymentsStorageAdapter) => Promise<IdempotentOutcome<T>>,
    resolveExisting: (
      tx: PaymentsStorageAdapter,
      record: { readonly resultReference: string },
    ) => Promise<T>,
  ): Promise<T> {
    if (key.length === 0) {
      throw new LedgerServiceError("missing_idempotency_key", "idempotencyKey is required");
    }
    const requestHash = createHash("sha256").update(signature).digest("hex");
    return this.#storage.withTransaction(async (tx) => {
      const existing = await tx.idempotency.get(scope, key);
      if (existing) {
        if (existing.requestHash !== requestHash) {
          throw new LedgerServiceError(
            "idempotency_conflict",
            `idempotencyKey ${key} was used for a different operation`,
          );
        }
        if (existing.status !== "completed" || existing.resultReference === null) {
          throw new LedgerServiceError(
            "idempotency_in_progress",
            `idempotencyKey ${key} has no completed result`,
          );
        }
        return resolveExisting(tx, { resultReference: existing.resultReference });
      }
      const createdAt = this.#now().toISOString();
      const inserted = await tx.idempotency.insertIfAbsent({
        scope,
        key,
        requestHash,
        resultReference: null,
        status: "pending",
        createdAt,
      });
      if (!inserted) {
        const raced = await tx.idempotency.get(scope, key);
        if (!raced) {
          throw new LedgerServiceError(
            "idempotency_in_progress",
            `idempotencyKey ${key} could not be read after insert conflict`,
          );
        }
        if (raced.requestHash !== requestHash) {
          throw new LedgerServiceError(
            "idempotency_conflict",
            `idempotencyKey ${key} was used for a different operation`,
          );
        }
        if (raced.status !== "completed" || raced.resultReference === null) {
          throw new LedgerServiceError(
            "idempotency_in_progress",
            `idempotencyKey ${key} has no completed result`,
          );
        }
        return resolveExisting(tx, { resultReference: raced.resultReference });
      }
      const outcome = await action(tx);
      await tx.idempotency.save({
        scope,
        key,
        requestHash,
        resultReference: outcome.resultReference,
        status: "completed",
        createdAt,
      });
      return outcome.value;
    });
  }

  async #postEntries(
    tx: PaymentsStorageAdapter,
    currency: string,
    memo: string,
    entries: readonly EntryInput[],
  ): Promise<LedgerTransaction> {
    if (entries.length < 2) {
      throw new LedgerServiceError(
        "invalid_transaction",
        "a ledger transaction needs at least two entries",
      );
    }
    let debits = 0;
    let credits = 0;
    for (const entry of entries) {
      if (entry.direction === "debit") debits += entry.amount;
      else credits += entry.amount;
    }
    if (debits !== credits) {
      throw new LedgerServiceError(
        "unbalanced_transaction",
        `debits (${debits}) must equal credits (${credits})`,
      );
    }

    const timestamp = this.#now().toISOString();
    const transactionId = `txn_${randomUUID()}`;
    const transaction = postLedgerTransaction({
      id: transactionId,
      postedAt: timestamp,
      currency,
      memo,
      entries: entries.map((entry, index) => ({
        id: `${transactionId}_${index}`,
        accountId: entry.accountId,
        direction: entry.direction,
        amount: entry.amount,
      })),
    });

    const accountIds = [...new Set(entries.map((entry) => entry.accountId))].sort();
    for (const accountId of accountIds) {
      const kind = accountKindFromId(accountId);
      const type: LedgerAccountType = kind ? accountDefinition(kind).type : "asset";
      await tx.ledger.ensureAccount?.({
        id: accountId,
        name: accountId,
        type,
        currency,
      });
    }

    const deltas = new Map<string, number>();
    for (const entry of entries) {
      const kind = accountKindFromId(entry.accountId);
      if (!kind || !PROJECTED_KINDS.has(kind)) {
        continue;
      }
      const delta = entry.direction === "credit" ? entry.amount : -entry.amount;
      deltas.set(entry.accountId, (deltas.get(entry.accountId) ?? 0) + delta);
    }

    const lockedBalances = new Map<
      string,
      { readonly accountId: string; readonly balanceMinor: number; readonly currency: string }
    >();
    for (const accountId of [...deltas.keys()].sort()) {
      const locked = await tx.balances.lock(accountId, currency, timestamp);
      lockedBalances.set(accountId, locked);
    }

    const updatedBalances: Array<{
      readonly accountId: string;
      readonly currency: string;
      readonly balanceMinor: number;
      readonly updatedAt: string;
    }> = [];
    for (const accountId of [...deltas.keys()].sort()) {
      const locked = lockedBalances.get(accountId);
      if (!locked) continue;
      const delta = deltas.get(accountId) ?? 0;
      const kind = accountKindFromId(accountId);
      const nextBalance = locked.balanceMinor + delta;
      if (nextBalance < 0) {
        this.#assertOverdraftAllowed(accountId, kind, locked.balanceMinor, -delta, nextBalance);
      }
      updatedBalances.push({
        accountId,
        currency,
        balanceMinor: nextBalance,
        updatedAt: timestamp,
      });
    }

    await tx.ledger.appendTransaction(transaction);
    for (const balance of updatedBalances) {
      await tx.balances.save(balance);
    }
    return transaction;
  }

  #assertOverdraftAllowed(
    accountId: string,
    kind: AccountKind | null,
    currentBalance: number,
    debitAmount: number,
    nextBalance: number,
  ): void {
    const walletPolicy = this.#config?.payments.wallet;
    const allowOverdraft = kind === "user_wallet" && walletPolicy?.allowOverdraft === true;
    const maxOverdraft = walletPolicy?.maxOverdraftMinor ?? 0;
    if (allowOverdraft && nextBalance >= -maxOverdraft) {
      return;
    }
    throw new LedgerServiceError(
      "insufficient_funds",
      `Wallet ${accountId} has ${currentBalance} minor units but ${debitAmount} is required`,
    );
  }

  async #balanceInTx(tx: PaymentsStorageAdapter, accountId: string): Promise<number> {
    const kind = accountKindFromId(accountId);
    if (kind && PROJECTED_KINDS.has(kind)) {
      const projected = await tx.balances.get(accountId);
      if (projected) {
        return projected.balanceMinor;
      }
    }
    const normal: NormalBalance = kind ? accountDefinition(kind).normalBalance : "debit";
    return tx.ledger.getAccountBalance(accountId, normal);
  }

  async #requireTransaction(
    tx: PaymentsStorageAdapter,
    transactionId: string | null,
  ): Promise<LedgerTransaction> {
    if (transactionId === null) {
      throw new LedgerServiceError(
        "idempotency_result_missing",
        "Stored idempotency result has no transaction reference",
      );
    }
    const transaction = await tx.ledger.getTransaction(transactionId);
    if (!transaction) {
      throw new LedgerServiceError(
        "idempotency_result_missing",
        `Ledger transaction ${transactionId} was not found`,
      );
    }
    return transaction;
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

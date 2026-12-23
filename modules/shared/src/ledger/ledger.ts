/**
 * Double-entry ledger contract.
 * Money is an integer in minor units. Entries are append-only.
 */

export type EntryDirection = "debit" | "credit";
export type NormalBalance = "debit" | "credit";
export type LedgerAccountType = "asset" | "liability" | "equity" | "revenue" | "expense";

export interface LedgerAccount {
  id: string;
  name: string;
  type: LedgerAccountType;
  currency: string;
}

export interface LedgerEntry {
  readonly id: string;
  readonly transactionId: string;
  readonly accountId: string;
  readonly direction: EntryDirection;
  readonly amount: number;
  readonly currency: string;
  readonly postedAt: string;
  readonly memo?: string;
}

export interface LedgerTransactionInput {
  id?: string;
  postedAt?: string;
  currency: string;
  memo?: string;
  entries: readonly Omit<LedgerEntry, "transactionId" | "currency" | "postedAt">[];
}

export interface LedgerTransaction {
  readonly id: string;
  readonly postedAt: string;
  readonly currency: string;
  readonly memo?: string;
  readonly entries: readonly LedgerEntry[];
}

export class LedgerError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "LedgerError";
  }
}

export function assertIntegerMinorUnits(amount: number, field = "amount"): void {
  if (!Number.isSafeInteger(amount)) {
    throw new LedgerError(`${field} must be an integer in minor units`);
  }
  if (amount <= 0) {
    throw new LedgerError(`${field} must be greater than zero`);
  }
}

export function assertCurrency(currency: string): void {
  if (!/^[A-Z]{3}$/.test(currency)) {
    throw new LedgerError(`currency must be a 3-letter uppercase code, got ${currency}`);
  }
}

function makeTransactionId(): string {
  return `txn_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
}

export function postLedgerTransaction(input: LedgerTransactionInput): LedgerTransaction {
  assertCurrency(input.currency);
  if (input.entries.length < 2) {
    throw new LedgerError("a transaction needs at least two entries");
  }

  const transactionId = input.id ?? makeTransactionId();
  const postedAt = input.postedAt ?? new Date().toISOString();
  if (Number.isNaN(Date.parse(postedAt))) {
    throw new LedgerError("postedAt must be an ISO date string");
  }

  const seenEntryIds = new Set<string>();
  let debitTotal = 0;
  let creditTotal = 0;

  const entries: LedgerEntry[] = input.entries.map((entry) => {
    if (entry.id.length === 0) {
      throw new LedgerError("entry id must not be empty");
    }
    if (seenEntryIds.has(entry.id)) {
      throw new LedgerError(`duplicate entry id ${entry.id}`);
    }
    seenEntryIds.add(entry.id);
    if (entry.accountId.length === 0) {
      throw new LedgerError("entry accountId must not be empty");
    }
    if (entry.direction !== "debit" && entry.direction !== "credit") {
      throw new LedgerError(`entry direction must be debit or credit`);
    }
    assertIntegerMinorUnits(entry.amount, `entry ${entry.id} amount`);

    if (entry.direction === "debit") {
      debitTotal += entry.amount;
    } else {
      creditTotal += entry.amount;
    }

    const normalized: LedgerEntry = {
      id: entry.id,
      transactionId,
      accountId: entry.accountId,
      direction: entry.direction,
      amount: entry.amount,
      currency: input.currency,
      postedAt,
      ...(entry.memo === undefined ? {} : { memo: entry.memo }),
    };
    return Object.freeze(normalized);
  });

  if (debitTotal !== creditTotal) {
    throw new LedgerError(`debits (${debitTotal}) must equal credits (${creditTotal})`);
  }

  return Object.freeze({
    id: transactionId,
    postedAt,
    currency: input.currency,
    ...(input.memo === undefined ? {} : { memo: input.memo }),
    entries: Object.freeze(entries),
  });
}

export function assertBalanced(
  entries: readonly Pick<LedgerEntry, "direction" | "amount">[],
): void {
  let debits = 0;
  let credits = 0;
  for (const entry of entries) {
    assertIntegerMinorUnits(entry.amount);
    if (entry.direction === "debit") debits += entry.amount;
    else if (entry.direction === "credit") credits += entry.amount;
    else throw new LedgerError("entry direction must be debit or credit");
  }
  if (debits !== credits) {
    throw new LedgerError(`debits (${debits}) must equal credits (${credits})`);
  }
}

/**
 * Balance is always derived from entries. It is never stored.
 */
export function computeBalance(
  entries: readonly Pick<LedgerEntry, "accountId" | "direction" | "amount">[],
  accountId: string,
  normal: NormalBalance = "debit",
): number {
  let debits = 0;
  let credits = 0;
  for (const entry of entries) {
    if (entry.accountId !== accountId) continue;
    if (entry.direction === "debit") debits += entry.amount;
    else credits += entry.amount;
  }
  return normal === "debit" ? debits - credits : credits - debits;
}

/**
 * Append-only in-memory ledger. There are no update or delete methods.
 */
export class Ledger {
  readonly #entries: LedgerEntry[] = [];
  readonly #transactions = new Map<string, LedgerTransaction>();

  post(input: LedgerTransactionInput): LedgerTransaction {
    const transaction = postLedgerTransaction(input);
    if (this.#transactions.has(transaction.id)) {
      throw new LedgerError(`duplicate transaction id ${transaction.id}`);
    }
    if (!Object.isFrozen(transaction.entries)) {
      throw new LedgerError("transaction entries must be frozen");
    }
    this.#transactions.set(transaction.id, transaction);
    this.#entries.push(...transaction.entries);
    return transaction;
  }

  get transactions(): readonly LedgerTransaction[] {
    return Object.freeze([...this.#transactions.values()]);
  }

  get entries(): readonly LedgerEntry[] {
    return Object.freeze([...this.#entries]);
  }

  balance(accountId: string, normal: NormalBalance = "debit"): number {
    return computeBalance(this.#entries, accountId, normal);
  }

  entriesForAccount(accountId: string): readonly LedgerEntry[] {
    return Object.freeze(this.#entries.filter((entry) => entry.accountId === accountId));
  }
}

/**
 * Holds and escrow built on the payments ledger service.
 * A hold reserves user funds in escrow. Release returns funds to the user.
 * Capture settles merchant funds and posts configured fees to platform revenue.
 */

import { createHash, randomUUID } from "node:crypto";
import type { SharedConfig } from "@sd-supermodules/shared";
import { calculateConfiguredFees } from "./fees.js";
import { LedgerServiceError, type LedgerService } from "./ledger-service.js";
import { assertMinorUnits, getCurrencyDefinition } from "./money.js";
import {
  createMemoryPaymentsStorage,
  type HoldRecord,
  type HoldStatus,
  type PaymentsStorageAdapter,
} from "./repositories.js";

export class EscrowError extends Error {
  readonly code: string;

  constructor(code: string, message: string) {
    super(message);
    this.name = "EscrowError";
    this.code = code;
  }
}

export interface EscrowServiceOptions {
  readonly ledger: LedgerService;
  readonly config?: SharedConfig;
  readonly storage?: PaymentsStorageAdapter;
  readonly now?: () => Date;
}

export interface CreateHoldInput {
  readonly userId: string;
  readonly amountMinor: number;
  readonly currency?: string;
  readonly idempotencyKey: string;
  readonly reference?: string;
  readonly expiresAt?: string;
}

export interface ReleaseHoldInput {
  readonly holdId: string;
  readonly amountMinor?: number;
  readonly idempotencyKey: string;
}

export interface CaptureHoldInput {
  readonly holdId: string;
  readonly merchantId: string;
  readonly amountMinor: number;
  readonly currency?: string;
  readonly idempotencyKey: string;
}

export interface HoldOperationResult {
  readonly hold: HoldRecord;
  readonly transactionId: string;
}

export interface CaptureHoldResult extends HoldOperationResult {
  readonly feeMinor: number;
  readonly merchantMinor: number;
}

interface IdempotentOutcome<T> {
  readonly value: T;
  readonly resultReference: string;
}

interface EscrowResultReference {
  readonly holdId: string;
  readonly transactionId: string;
}

function encodeReference(holdId: string, transactionId: string): string {
  return JSON.stringify({ holdId, transactionId } satisfies EscrowResultReference);
}

function decodeReference(value: string): EscrowResultReference {
  try {
    const parsed = JSON.parse(value) as Partial<EscrowResultReference>;
    if (typeof parsed.holdId !== "string" || typeof parsed.transactionId !== "string") {
      throw new Error("missing reference fields");
    }
    return { holdId: parsed.holdId, transactionId: parsed.transactionId };
  } catch {
    throw new EscrowError(
      "idempotency_result_missing",
      "Stored escrow idempotency result reference is invalid",
    );
  }
}

export class EscrowService {
  readonly #ledger: LedgerService;
  readonly #config: SharedConfig | undefined;
  readonly #storage: PaymentsStorageAdapter;
  readonly #now: () => Date;

  constructor(options: EscrowServiceOptions) {
    this.#ledger = options.ledger;
    this.#config = options.config;
    this.#storage = options.storage ?? this.#ledger.storage ?? createMemoryPaymentsStorage();
    this.#now = options.now ?? (() => new Date());
  }

  async createHold(input: CreateHoldInput): Promise<HoldOperationResult> {
    const amount = positiveMinor(input.amountMinor);
    const currency = this.#resolveCurrency(input.currency);
    const wallet = this.#ledger.walletAccountId(input.userId, currency);
    const result = await this.#runIdempotent(
      input.idempotencyKey,
      `createHold:${input.userId}:${currency}:${amount}:${input.reference ?? ""}:${input.expiresAt ?? ""}`,
      async (tx) => {
        const holdId = `hold_${randomUUID()}`;
        const escrow = this.#ledger.escrowAccountId(holdId, currency);
        const transaction = await this.#ledger.postBalancedWithinTransaction(tx, {
          currency,
          memo: input.reference === undefined ? "Hold created" : `Hold: ${input.reference}`,
          entries: [
            { accountId: wallet, direction: "debit", amount },
            { accountId: escrow, direction: "credit", amount },
          ],
        });
        const timestamp = this.#now().toISOString();
        const hold: HoldRecord = {
          id: holdId,
          userId: input.userId,
          currency,
          amountMinor: amount,
          capturedMinor: 0,
          releasedMinor: 0,
          status: "active",
          ...(input.reference === undefined ? {} : { reference: input.reference }),
          createdAt: timestamp,
          updatedAt: timestamp,
          ...(input.expiresAt === undefined ? {} : { expiresAt: input.expiresAt }),
        };
        await tx.holds.saveHold(hold);
        return {
          value: { hold, transactionId: transaction.id },
          resultReference: encodeReference(hold.id, transaction.id),
        };
      },
      async (tx, resultReference) => this.#resolveExisting(tx, resultReference),
    );
    this.#ledger.recordCommittedTransaction(
      await this.#requireTransaction(this.#storage, result.transactionId),
    );
    return result;
  }

  async releaseHold(input: ReleaseHoldInput): Promise<HoldOperationResult> {
    return this.#release(input, "release");
  }

  async refundHold(holdId: string, idempotencyKey: string): Promise<HoldOperationResult> {
    return this.#release({ holdId, idempotencyKey }, "refund");
  }

  async #release(
    input: ReleaseHoldInput,
    label: "release" | "refund",
  ): Promise<HoldOperationResult> {
    const result = await this.#runIdempotent(
      input.idempotencyKey,
      `${label}:${input.holdId}:${input.amountMinor ?? "remaining"}`,
      async (tx) => {
        const hold = await this.#requireHold(tx, input.holdId, true);
        const remaining = hold.amountMinor - hold.capturedMinor - hold.releasedMinor;
        if (remaining <= 0) {
          throw new EscrowError("hold_closed", `Hold ${hold.id} has no remaining balance`);
        }
        const amount =
          input.amountMinor === undefined ? remaining : positiveMinor(input.amountMinor);
        if (amount > remaining) {
          throw new EscrowError(
            "amount_exceeds_remaining",
            `Release ${amount} exceeds remaining hold balance ${remaining}`,
          );
        }
        const escrow = this.#ledger.escrowAccountId(hold.id, hold.currency);
        const wallet = this.#ledger.walletAccountId(hold.userId, hold.currency);
        const transaction = await this.#ledger.postBalancedWithinTransaction(tx, {
          currency: hold.currency,
          memo: label === "refund" ? "Hold refunded" : "Hold released",
          entries: [
            { accountId: escrow, direction: "debit", amount },
            { accountId: wallet, direction: "credit", amount },
          ],
        });
        const releasedMinor = hold.releasedMinor + amount;
        const updated: HoldRecord = {
          ...hold,
          releasedMinor,
          status: holdStatus(hold.capturedMinor, releasedMinor, hold.amountMinor),
          updatedAt: this.#now().toISOString(),
        };
        await tx.holds.saveHold(updated);
        return {
          value: { hold: updated, transactionId: transaction.id },
          resultReference: encodeReference(updated.id, transaction.id),
        };
      },
      async (tx, resultReference) => this.#resolveExisting(tx, resultReference),
    );
    this.#ledger.recordCommittedTransaction(
      await this.#requireTransaction(this.#storage, result.transactionId),
    );
    return result;
  }

  async captureHold(input: CaptureHoldInput): Promise<CaptureHoldResult> {
    const amount = positiveMinor(input.amountMinor);
    const result = await this.#runIdempotent(
      input.idempotencyKey,
      `capture:${input.holdId}:${input.merchantId}:${amount}:${input.currency ?? ""}`,
      async (tx) => {
        const hold = await this.#requireHold(tx, input.holdId, true);
        const remaining = hold.amountMinor - hold.capturedMinor - hold.releasedMinor;
        if (amount > remaining) {
          throw new EscrowError(
            "amount_exceeds_remaining",
            `Capture ${amount} exceeds remaining hold balance ${remaining}`,
          );
        }
        let feeMinor = 0;
        if (this.#config) {
          feeMinor = calculateConfiguredFees(amount, this.#config).totalMinor;
        }
        const merchantMinor = amount - feeMinor;
        const escrow = this.#ledger.escrowAccountId(hold.id, hold.currency);
        const merchant = this.#ledger.merchantAccountId(input.merchantId, hold.currency);
        const entries: Array<{
          accountId: string;
          direction: "debit" | "credit";
          amount: number;
        }> = [{ accountId: escrow, direction: "debit", amount }];
        if (merchantMinor > 0) {
          entries.push({ accountId: merchant, direction: "credit", amount: merchantMinor });
        }
        if (feeMinor > 0) {
          entries.push({
            accountId: this.#ledger.revenueAccountId(hold.currency),
            direction: "credit",
            amount: feeMinor,
          });
        }
        const transaction = await this.#ledger.postBalancedWithinTransaction(tx, {
          currency: hold.currency,
          memo: "Hold captured",
          entries,
        });
        const capturedMinor = hold.capturedMinor + amount;
        const updated: HoldRecord = {
          ...hold,
          capturedMinor,
          status: holdStatus(capturedMinor, hold.releasedMinor, hold.amountMinor),
          updatedAt: this.#now().toISOString(),
        };
        await tx.holds.saveHold(updated);
        return {
          value: {
            hold: updated,
            transactionId: transaction.id,
            feeMinor,
            merchantMinor,
          },
          resultReference: encodeReference(updated.id, transaction.id),
        };
      },
      async (tx, resultReference) => this.#resolveExisting(tx, resultReference),
    );
    this.#ledger.recordCommittedTransaction(
      await this.#requireTransaction(this.#storage, result.transactionId),
    );
    return result;
  }

  async getHold(id: string): Promise<HoldRecord | null> {
    return this.#storage.holds.getHold(id);
  }

  async #runIdempotent<T>(
    key: string,
    signature: string,
    action: (tx: PaymentsStorageAdapter) => Promise<IdempotentOutcome<T>>,
    resolveExisting: (tx: PaymentsStorageAdapter, resultReference: string) => Promise<T>,
  ): Promise<T> {
    if (key.length === 0) {
      throw new EscrowError("missing_idempotency_key", "idempotencyKey is required");
    }
    const requestHash = createHash("sha256").update(signature).digest("hex");
    return this.#storage.withTransaction(async (tx) => {
      const existing = await tx.idempotency.get("escrow", key);
      if (existing) {
        if (existing.requestHash !== requestHash) {
          throw new EscrowError(
            "idempotency_conflict",
            `idempotencyKey ${key} was used for a different operation`,
          );
        }
        if (existing.status !== "completed" || existing.resultReference === null) {
          throw new EscrowError(
            "idempotency_in_progress",
            `idempotencyKey ${key} has no completed result`,
          );
        }
        return resolveExisting(tx, existing.resultReference);
      }
      const createdAt = this.#now().toISOString();
      const inserted = await tx.idempotency.insertIfAbsent({
        scope: "escrow",
        key,
        requestHash,
        resultReference: null,
        status: "pending",
        createdAt,
      });
      if (!inserted) {
        const raced = await tx.idempotency.get("escrow", key);
        if (!raced) {
          throw new EscrowError(
            "idempotency_in_progress",
            `idempotencyKey ${key} could not be read after insert conflict`,
          );
        }
        if (raced.requestHash !== requestHash) {
          throw new EscrowError(
            "idempotency_conflict",
            `idempotencyKey ${key} was used for a different operation`,
          );
        }
        if (raced.status !== "completed" || raced.resultReference === null) {
          throw new EscrowError(
            "idempotency_in_progress",
            `idempotencyKey ${key} has no completed result`,
          );
        }
        return resolveExisting(tx, raced.resultReference);
      }
      const outcome = await action(tx);
      await tx.idempotency.save({
        scope: "escrow",
        key,
        requestHash,
        resultReference: outcome.resultReference,
        status: "completed",
        createdAt,
      });
      return outcome.value;
    });
  }

  async #resolveExisting<T extends HoldOperationResult>(
    tx: PaymentsStorageAdapter,
    resultReference: string,
  ): Promise<T> {
    const reference = decodeReference(resultReference);
    const hold = await tx.holds.getHold(reference.holdId);
    const transaction = await tx.ledger.getTransaction(reference.transactionId);
    if (!hold || !transaction) {
      throw new EscrowError(
        "idempotency_result_missing",
        "Stored escrow result could not be loaded",
      );
    }
    let feeMinor = 0;
    let merchantMinor = 0;
    for (const entry of transaction.entries) {
      if (entry.direction !== "credit") continue;
      if (entry.accountId.startsWith("acct:platform_revenue:")) {
        feeMinor += entry.amount;
      } else if (entry.accountId.startsWith("acct:merchant_wallet:")) {
        merchantMinor += entry.amount;
      }
    }
    const base: HoldOperationResult = { hold, transactionId: transaction.id };
    if (feeMinor > 0 || merchantMinor > 0) {
      return { ...base, feeMinor, merchantMinor } as unknown as T;
    }
    return base as unknown as T;
  }

  async #requireHold(tx: PaymentsStorageAdapter, id: string, lock: boolean): Promise<HoldRecord> {
    const hold =
      lock && tx.holds.lockHold ? await tx.holds.lockHold(id) : await tx.holds.getHold(id);
    if (!hold) {
      throw new EscrowError("hold_not_found", `Hold ${id} was not found`);
    }
    return hold;
  }

  async #requireTransaction(
    tx: PaymentsStorageAdapter,
    transactionId: string,
  ): Promise<NonNullable<Awaited<ReturnType<PaymentsStorageAdapter["ledger"]["getTransaction"]>>>> {
    const transaction = await tx.ledger.getTransaction(transactionId);
    if (!transaction) {
      throw new EscrowError(
        "idempotency_result_missing",
        `Ledger transaction ${transactionId} was not found`,
      );
    }
    return transaction;
  }

  #resolveCurrency(currency: string | undefined): string {
    const value = currency ?? this.#config?.currency ?? "NGN";
    try {
      return getCurrencyDefinition(value).code;
    } catch (error) {
      throw new EscrowError(
        "invalid_currency",
        error instanceof Error ? error.message : "Unknown currency",
      );
    }
  }
}

function positiveMinor(value: number): number {
  const amount = assertMinorUnits(value, "amountMinor");
  if (amount <= 0) {
    throw new EscrowError("invalid_amount", "amountMinor must be greater than zero");
  }
  return amount;
}

function holdStatus(capturedMinor: number, releasedMinor: number, amountMinor: number): HoldStatus {
  const closed = capturedMinor + releasedMinor >= amountMinor;
  if (capturedMinor > 0) {
    return closed ? "captured" : "partially_captured";
  }
  if (releasedMinor > 0) {
    return closed ? "released" : "partially_released";
  }
  return "active";
}

export function assertHoldTransition(from: HoldStatus, to: HoldStatus): void {
  const allowed: Record<HoldStatus, readonly HoldStatus[]> = {
    active: ["partially_released", "released", "partially_captured", "captured"],
    partially_released: ["released", "partially_captured", "captured"],
    released: [],
    partially_captured: ["captured"],
    captured: [],
  };
  if (!allowed[from].includes(to)) {
    throw new EscrowError("invalid_hold_transition", `Hold cannot move from ${from} to ${to}`);
  }
}

export { LedgerServiceError };

/**
 * Holds and escrow built on the payments ledger service.
 * A hold reserves user funds in escrow. Release returns funds to the user.
 * Capture settles merchant funds and posts configured fees to platform revenue.
 */

import { randomUUID } from "node:crypto";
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

interface IdempotentRecord {
  readonly signature: string;
  readonly promise: Promise<unknown>;
}

export class EscrowService {
  readonly #ledger: LedgerService;
  readonly #config: SharedConfig | undefined;
  readonly #storage: PaymentsStorageAdapter;
  readonly #now: () => Date;
  readonly #idempotency = new Map<string, IdempotentRecord>();

  constructor(options: EscrowServiceOptions) {
    this.#ledger = options.ledger;
    this.#config = options.config;
    this.#storage = options.storage ?? createMemoryPaymentsStorage();
    this.#now = options.now ?? (() => new Date());
  }

  async createHold(input: CreateHoldInput): Promise<HoldOperationResult> {
    const amount = positiveMinor(input.amountMinor);
    const currency = this.#resolveCurrency(input.currency);
    return this.#runIdempotent(
      input.idempotencyKey,
      `createHold:${input.userId}:${currency}:${amount}`,
      async () => {
        const holdId = `hold_${randomUUID()}`;
        const wallet = this.#ledger.walletAccountId(input.userId, currency);
        const escrow = this.#ledger.escrowAccountId(holdId, currency);
        this.#ledger.assertFundsAvailable(wallet, amount);
        const transaction = await this.#ledger.postBalanced(
          {
            currency,
            memo: input.reference === undefined ? "Hold created" : `Hold: ${input.reference}`,
            entries: [
              { accountId: wallet, direction: "debit", amount },
              { accountId: escrow, direction: "credit", amount },
            ],
          },
          `escrow:hold:${input.idempotencyKey}`,
          `createHold:${holdId}:${wallet}:${escrow}:${amount}`,
        );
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
        await this.#storage.holds.saveHold(hold);
        return { hold, transactionId: transaction.id };
      },
    );
  }

  async releaseHold(input: ReleaseHoldInput): Promise<HoldOperationResult> {
    return this.#release(input, "release");
  }

  async refundHold(holdId: string, idempotencyKey: string): Promise<HoldOperationResult> {
    return this.#release({ holdId, idempotencyKey }, "refund");
  }

  #release(input: ReleaseHoldInput, label: "release" | "refund"): Promise<HoldOperationResult> {
    return this.#runIdempotent(
      input.idempotencyKey,
      `${label}:${input.holdId}:${input.amountMinor ?? "remaining"}`,
      async () => {
        const hold = await this.#requireHold(input.holdId);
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
        const transaction = await this.#ledger.postBalanced(
          {
            currency: hold.currency,
            memo: label === "refund" ? "Hold refunded" : "Hold released",
            entries: [
              { accountId: escrow, direction: "debit", amount },
              { accountId: wallet, direction: "credit", amount },
            ],
          },
          `escrow:${label}:${input.idempotencyKey}`,
          `${label}:${hold.id}:${amount}`,
        );
        const releasedMinor = hold.releasedMinor + amount;
        const updated: HoldRecord = {
          ...hold,
          releasedMinor,
          status: holdStatus(hold.capturedMinor, releasedMinor, hold.amountMinor),
          updatedAt: this.#now().toISOString(),
        };
        await this.#storage.holds.saveHold(updated);
        return { hold: updated, transactionId: transaction.id };
      },
    );
  }

  async captureHold(input: CaptureHoldInput): Promise<CaptureHoldResult> {
    const amount = positiveMinor(input.amountMinor);
    return this.#runIdempotent(
      input.idempotencyKey,
      `capture:${input.holdId}:${input.merchantId}:${amount}`,
      async () => {
        const hold = await this.#requireHold(input.holdId);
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
        const transaction = await this.#ledger.postBalanced(
          { currency: hold.currency, memo: "Hold captured", entries },
          `escrow:capture:${input.idempotencyKey}`,
          `capture:${hold.id}:${merchant}:${amount}:${feeMinor}`,
        );
        const capturedMinor = hold.capturedMinor + amount;
        const updated: HoldRecord = {
          ...hold,
          capturedMinor,
          status: holdStatus(capturedMinor, hold.releasedMinor, hold.amountMinor),
          updatedAt: this.#now().toISOString(),
        };
        await this.#storage.holds.saveHold(updated);
        return { hold: updated, transactionId: transaction.id, feeMinor, merchantMinor };
      },
    );
  }

  async getHold(id: string): Promise<HoldRecord | null> {
    return this.#storage.holds.getHold(id);
  }

  async #requireHold(id: string): Promise<HoldRecord> {
    const hold = await this.#storage.holds.getHold(id);
    if (!hold) {
      throw new EscrowError("hold_not_found", `Hold ${id} was not found`);
    }
    return hold;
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

  #runIdempotent<T>(key: string, signature: string, action: () => T | Promise<T>): Promise<T> {
    if (key.length === 0) {
      return Promise.reject(
        new EscrowError("missing_idempotency_key", "idempotencyKey is required"),
      );
    }
    const existing = this.#idempotency.get(key);
    if (existing) {
      if (existing.signature !== signature) {
        return Promise.reject(
          new EscrowError(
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

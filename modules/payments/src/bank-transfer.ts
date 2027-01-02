/**
 * Bank transfer proof state machine.
 * Pending -> acknowledged -> verified or rejected.
 * Verified and rejected states are terminal.
 */

import { randomUUID } from "./browser-runtime.js";
import type { PaymentMethod } from "./domain.js";
import { assertMinorUnits, getCurrencyDefinition } from "./money.js";
import {
  createMemoryPaymentsStorage,
  type PaymentsStorageAdapter,
  type TransferProofHistoryEntry,
  type TransferProofRecord,
  type TransferProofStatus,
} from "./repositories.js";

export class TransferProofError extends Error {
  readonly code: string;

  constructor(code: string, message: string) {
    super(message);
    this.name = "TransferProofError";
    this.code = code;
  }
}

export const ALLOWED_TRANSFER_TRANSITIONS: Readonly<
  Record<TransferProofStatus, readonly TransferProofStatus[]>
> = Object.freeze({
  PENDING: Object.freeze(["ACKNOWLEDGED", "VERIFIED", "REJECTED"] as const),
  ACKNOWLEDGED: Object.freeze(["VERIFIED", "REJECTED"] as const),
  VERIFIED: Object.freeze([] as const),
  REJECTED: Object.freeze([] as const),
});

export function canTransferProofTransition(
  from: TransferProofStatus,
  to: TransferProofStatus,
): boolean {
  return ALLOWED_TRANSFER_TRANSITIONS[from].includes(to);
}

export function assertTransferProofTransition(
  from: TransferProofStatus,
  to: TransferProofStatus,
): void {
  if (!canTransferProofTransition(from, to)) {
    throw new TransferProofError("invalid_transition", `Proof cannot move from ${from} to ${to}`);
  }
}

export interface BankTransferServiceOptions {
  readonly storage?: PaymentsStorageAdapter;
  readonly now?: () => Date;
  readonly onPaymentVerified?: (proof: TransferProofRecord) => void | Promise<void>;
}

export interface SubmitProofInput {
  readonly orderId: string;
  readonly reference: string;
  readonly amountMinor: number;
  readonly currency?: string;
  readonly proofReference: string;
  readonly uploadedBy: string;
  readonly paymentMethod: PaymentMethod;
}

export interface ProofReviewInput {
  readonly proofId: string;
  readonly actorId: string;
  readonly reason?: string;
}

function requireText(value: string, field: string): string {
  if (typeof value !== "string" || value.trim().length === 0) {
    throw new TransferProofError("invalid_input", `${field} must be a non-empty string`);
  }
  return value;
}

export class BankTransferService {
  readonly #storage: PaymentsStorageAdapter;
  readonly #now: () => Date;
  readonly #onPaymentVerified: ((proof: TransferProofRecord) => void | Promise<void>) | undefined;

  constructor(options: BankTransferServiceOptions = {}) {
    this.#storage = options.storage ?? createMemoryPaymentsStorage();
    this.#now = options.now ?? (() => new Date());
    this.#onPaymentVerified = options.onPaymentVerified;
  }

  async submitProof(input: SubmitProofInput): Promise<TransferProofRecord> {
    if (input.paymentMethod !== "bank_transfer") {
      throw new TransferProofError(
        "unsupported_payment_method",
        "Proof upload is accepted only for bank transfer payments",
      );
    }
    requireText(input.orderId, "orderId");
    requireText(input.reference, "reference");
    requireText(input.proofReference, "proofReference");
    requireText(input.uploadedBy, "uploadedBy");
    const amount = assertMinorUnits(input.amountMinor, "amountMinor");
    if (amount <= 0) {
      throw new TransferProofError("invalid_amount", "amountMinor must be greater than zero");
    }
    let currency: string;
    try {
      currency = getCurrencyDefinition(input.currency ?? "NGN").code;
    } catch (error) {
      throw new TransferProofError(
        "invalid_currency",
        error instanceof Error ? error.message : "Unknown currency",
      );
    }
    const timestamp = this.#now().toISOString();
    const proof: TransferProofRecord = {
      id: `proof_${randomUUID()}`,
      orderId: input.orderId,
      reference: input.reference,
      amountMinor: amount,
      currency,
      proofReference: input.proofReference,
      status: "PENDING",
      uploadedBy: input.uploadedBy,
      createdAt: timestamp,
      updatedAt: timestamp,
      history: Object.freeze([
        Object.freeze({ action: "submitted" as const, at: timestamp, actorId: input.uploadedBy }),
      ]),
    };
    return this.#storage.proofs.saveProof(proof);
  }

  async acknowledgeProof(input: ProofReviewInput): Promise<TransferProofRecord> {
    const proof = await this.#requireProof(input.proofId);
    assertTransferProofTransition(proof.status, "ACKNOWLEDGED");
    const timestamp = this.#now().toISOString();
    const history: TransferProofHistoryEntry[] = [
      ...proof.history,
      { action: "acknowledged", at: timestamp, actorId: requireText(input.actorId, "actorId") },
    ];
    const updated: TransferProofRecord = {
      ...proof,
      status: "ACKNOWLEDGED",
      acknowledgedAt: timestamp,
      updatedAt: timestamp,
      history: Object.freeze(history.map((entry) => Object.freeze(entry))),
    };
    return this.#storage.proofs.saveProof(updated);
  }

  async verifyProof(input: ProofReviewInput): Promise<TransferProofRecord> {
    const proof = await this.#requireProof(input.proofId);
    assertTransferProofTransition(proof.status, "VERIFIED");
    const timestamp = this.#now().toISOString();
    const history: TransferProofHistoryEntry[] = [
      ...proof.history,
      { action: "verified", at: timestamp, actorId: requireText(input.actorId, "actorId") },
    ];
    const updated: TransferProofRecord = {
      ...proof,
      status: "VERIFIED",
      verifiedAt: timestamp,
      updatedAt: timestamp,
      history: Object.freeze(history.map((entry) => Object.freeze(entry))),
    };
    const saved = await this.#storage.proofs.saveProof(updated);
    await this.#onPaymentVerified?.(saved);
    return saved;
  }

  async rejectProof(input: ProofReviewInput): Promise<TransferProofRecord> {
    const proof = await this.#requireProof(input.proofId);
    assertTransferProofTransition(proof.status, "REJECTED");
    const reason = requireText(input.reason ?? "", "reason");
    const timestamp = this.#now().toISOString();
    const history: TransferProofHistoryEntry[] = [
      ...proof.history,
      {
        action: "rejected",
        at: timestamp,
        actorId: requireText(input.actorId, "actorId"),
        reason,
      },
    ];
    const updated: TransferProofRecord = {
      ...proof,
      status: "REJECTED",
      rejectedAt: timestamp,
      rejectionReason: reason,
      updatedAt: timestamp,
      history: Object.freeze(history.map((entry) => Object.freeze(entry))),
    };
    return this.#storage.proofs.saveProof(updated);
  }

  async getProof(id: string): Promise<TransferProofRecord | null> {
    return this.#storage.proofs.getProof(id);
  }

  async #requireProof(id: string): Promise<TransferProofRecord> {
    const proof = await this.#storage.proofs.getProof(id);
    if (!proof) {
      throw new TransferProofError("proof_not_found", `Proof ${id} was not found`);
    }
    return proof;
  }
}

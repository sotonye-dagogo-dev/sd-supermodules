import { describe, expect, it } from "vitest";
import {
  ALLOWED_TRANSFER_TRANSITIONS,
  assertTransferProofTransition,
  BankTransferService,
  canTransferProofTransition,
  TransferProofError,
} from "../src/bank-transfer.js";
import { createMemoryPaymentsStorage } from "../src/repositories.js";

describe("bank transfer proof state machine", () => {
  it("publishes the allowed transition matrix", () => {
    expect(ALLOWED_TRANSFER_TRANSITIONS.PENDING).toEqual(["ACKNOWLEDGED", "VERIFIED", "REJECTED"]);
    expect(ALLOWED_TRANSFER_TRANSITIONS.ACKNOWLEDGED).toEqual(["VERIFIED", "REJECTED"]);
    expect(ALLOWED_TRANSFER_TRANSITIONS.VERIFIED).toEqual([]);
    expect(ALLOWED_TRANSFER_TRANSITIONS.REJECTED).toEqual([]);
    expect(canTransferProofTransition("PENDING", "VERIFIED")).toBe(true);
    expect(canTransferProofTransition("VERIFIED", "REJECTED")).toBe(false);
    expect(() => assertTransferProofTransition("REJECTED", "VERIFIED")).toThrow(TransferProofError);
  });

  it("accepts proof only for bank transfer orders and starts as PENDING", async () => {
    const storage = createMemoryPaymentsStorage();
    const service = new BankTransferService({ storage });
    await expect(
      service.submitProof({
        orderId: "order-1",
        reference: "PAY-1",
        amountMinor: 250_000,
        proofReference: "BANK-REF-1",
        uploadedBy: "user-1",
        paymentMethod: "provider",
      }),
    ).rejects.toMatchObject({ code: "unsupported_payment_method" });

    const proof = await service.submitProof({
      orderId: "order-1",
      reference: "PAY-1",
      amountMinor: 250_000,
      proofReference: "BANK-REF-1",
      uploadedBy: "user-1",
      paymentMethod: "bank_transfer",
    });
    expect(proof.status).toBe("PENDING");
    expect(proof.history).toHaveLength(1);
    expect(proof.history[0]).toMatchObject({ action: "submitted", actorId: "user-1" });
    expect(await service.getProof(proof.id)).toEqual(proof);
    expect((await storage.proofs.listProofs("order-1")).items).toHaveLength(1);
  });

  it("acknowledges and verifies a proof once and notifies payment verification once", async () => {
    const storage = createMemoryPaymentsStorage();
    let verifiedCalls = 0;
    const service = new BankTransferService({
      storage,
      onPaymentVerified: () => {
        verifiedCalls += 1;
      },
    });
    const proof = await service.submitProof({
      orderId: "order-1",
      reference: "PAY-1",
      amountMinor: 250_000,
      proofReference: "BANK-REF-1",
      uploadedBy: "user-1",
      paymentMethod: "bank_transfer",
    });
    const acknowledged = await service.acknowledgeProof({ proofId: proof.id, actorId: "admin-1" });
    expect(acknowledged.status).toBe("ACKNOWLEDGED");
    expect(acknowledged.acknowledgedAt).toBeDefined();
    expect(acknowledged.history).toHaveLength(2);
    const verified = await service.verifyProof({ proofId: proof.id, actorId: "admin-1" });
    expect(verified.status).toBe("VERIFIED");
    expect(verified.verifiedAt).toBeDefined();
    expect(verified.history.map((entry) => entry.action)).toEqual([
      "submitted",
      "acknowledged",
      "verified",
    ]);
    expect(verifiedCalls).toBe(1);

    await expect(
      service.verifyProof({ proofId: proof.id, actorId: "admin-2" }),
    ).rejects.toMatchObject({ code: "invalid_transition" });
    await expect(
      service.acknowledgeProof({ proofId: proof.id, actorId: "admin-2" }),
    ).rejects.toMatchObject({ code: "invalid_transition" });
    await expect(
      service.rejectProof({ proofId: proof.id, actorId: "admin-2", reason: "late" }),
    ).rejects.toMatchObject({ code: "invalid_transition" });
    expect(verifiedCalls).toBe(1);
    expect((await service.getProof(proof.id))?.history).toHaveLength(3);
  });

  it("rejects a proof with a reason, records one history entry, and blocks repeat review", async () => {
    const storage = createMemoryPaymentsStorage();
    let verifiedCalls = 0;
    const service = new BankTransferService({
      storage,
      onPaymentVerified: () => {
        verifiedCalls += 1;
      },
    });
    const proof = await service.submitProof({
      orderId: "order-2",
      reference: "PAY-2",
      amountMinor: 100_000,
      proofReference: "BANK-REF-2",
      uploadedBy: "user-1",
      paymentMethod: "bank_transfer",
    });
    await expect(
      service.rejectProof({ proofId: proof.id, actorId: "admin-1", reason: "" }),
    ).rejects.toMatchObject({ code: "invalid_input" });
    const rejected = await service.rejectProof({
      proofId: proof.id,
      actorId: "admin-1",
      reason: "Amount does not match the bank receipt",
    });
    expect(rejected.status).toBe("REJECTED");
    expect(rejected.rejectionReason).toBe("Amount does not match the bank receipt");
    expect(rejected.rejectedAt).toBeDefined();
    expect(rejected.history).toHaveLength(2);
    expect(rejected.history[1]).toMatchObject({
      action: "rejected",
      actorId: "admin-1",
      reason: "Amount does not match the bank receipt",
    });
    expect(verifiedCalls).toBe(0);
    await expect(
      service.rejectProof({ proofId: proof.id, actorId: "admin-2", reason: "again" }),
    ).rejects.toMatchObject({ code: "invalid_transition" });
    await expect(
      service.verifyProof({ proofId: proof.id, actorId: "admin-2" }),
    ).rejects.toMatchObject({ code: "invalid_transition" });
    expect(verifiedCalls).toBe(0);
  });
});

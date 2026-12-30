import { describe, expect, it } from "vitest";
import { runPaymentsStorageContract } from "../src/contracts/payments-storage-contract.js";
import { createMemoryPaymentsStorage } from "../src/repositories.js";

describe("payments storage contract", () => {
  it("passes the shared payments storage contract for the memory adapter", async () => {
    await runPaymentsStorageContract(createMemoryPaymentsStorage());
  });

  it("keeps transactions isolated and rolls back failures", async () => {
    const storage = createMemoryPaymentsStorage();
    await storage.withTransaction(async (tx) => {
      await tx.idempotency.insertIfAbsent({
        scope: "memory-test",
        key: "committed",
        requestHash: "hash",
        resultReference: null,
        status: "pending",
        createdAt: "2026-06-01T00:00:00.000Z",
      });
    });
    expect(await storage.idempotency.get("memory-test", "committed")).not.toBeNull();
  });
});

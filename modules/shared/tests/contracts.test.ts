import assert from "node:assert/strict";
import { describe, expect, it } from "vitest";
import { createNodeAdapter, createFakeProvider, defineProvider } from "../src/index.js";
import { runProviderContract } from "../src/contracts/provider-contract.js";
import { runStorageContract } from "../src/contracts/storage-contract.js";

describe("contract test harness", () => {
  it("passes the provider contract for the fake provider", async () => {
    const provider = createFakeProvider({ id: "fake-provider", kind: "payment" });
    await runProviderContract({
      adapter: provider,
      supported: { operation: "checkout", payload: { amount: 1000 } },
    });
    expect(provider.calls).toHaveLength(2);
  });

  it("fails the provider contract for an adapter without capability checks", async () => {
    const badProvider = defineProvider({
      id: "bad-provider",
      kind: "payment",
      capabilities: ["checkout"],
      isAvailable: () => true,
      execute: async (request) => ({
        ok: true,
        providerId: "bad-provider",
        operation: request.operation,
      }),
    });
    await assert.rejects(
      () =>
        runProviderContract({
          adapter: badProvider,
          supported: { operation: "checkout", payload: {} },
        }),
      /unsupported operation must fail/,
    );
  });

  it("passes the storage contract for the Node adapter", async () => {
    const storage = createNodeAdapter();
    await runStorageContract(storage);
  });
});

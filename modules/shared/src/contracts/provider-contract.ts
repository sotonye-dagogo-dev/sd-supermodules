import assert from "node:assert/strict";
import type { ProviderAdapter } from "../providers/provider.js";

export interface ProviderContractSubject {
  readonly adapter: ProviderAdapter;
  readonly supported: {
    readonly operation: string;
    readonly payload: unknown;
  };
  readonly unsupported?: {
    readonly operation: string;
    readonly payload: unknown;
  };
}

/**
 * Contract suite every provider adapter must pass.
 * Adapters call this from their own test suite.
 */
export async function runProviderContract(subject: ProviderContractSubject): Promise<void> {
  const { adapter, supported, unsupported } = subject;

  assert.equal(typeof adapter.id, "string", "provider id must be a string");
  assert.ok(adapter.id.length > 0, "provider id must not be empty");
  assert.ok(
    ["ad-network", "payment", "ai"].includes(adapter.kind),
    "provider kind must be ad-network, payment, or ai",
  );
  assert.ok(
    adapter.capabilities.includes(supported.operation),
    "supported operation must be in capabilities",
  );

  const available = await adapter.isAvailable();
  assert.equal(typeof available, "boolean", "isAvailable must return a boolean");

  const response = await adapter.execute({
    operation: supported.operation,
    payload: supported.payload,
  });
  assert.equal(typeof response.ok, "boolean", "response ok must be a boolean");
  assert.equal(response.providerId, adapter.id, "response providerId must match adapter id");
  assert.equal(response.operation, supported.operation, "response operation must match request");

  if (response.ok) {
    assert.equal(response.error, undefined, "successful response must not carry an error");
  } else {
    assert.ok(response.error, "failed response must carry an error");
    assert.equal(typeof response.error.code, "string", "error code must be a string");
    assert.equal(typeof response.error.message, "string", "error message must be a string");
    assert.equal(typeof response.error.retryable, "boolean", "error retryable must be a boolean");
  }

  const unsupportedCase = unsupported ?? {
    operation: "__unsupported_capability__",
    payload: {},
  };
  const unsupportedResponse = await adapter.execute(unsupportedCase);
  assert.equal(unsupportedResponse.ok, false, "unsupported operation must fail");
  assert.equal(
    unsupportedResponse.error?.code,
    "unsupported_capability",
    "unsupported operation must return unsupported_capability",
  );
}

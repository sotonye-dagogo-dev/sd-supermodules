import type { ProviderFetch, ProviderHttpInit } from "../../src/providers/http.js";

export interface RecordedCall {
  readonly url: string;
  readonly init: ProviderHttpInit;
}

export interface FakeRoute {
  readonly status?: number;
  readonly body?: unknown;
}

export type FakeHandler = (url: string, init: ProviderHttpInit) => FakeRoute | Promise<FakeRoute>;

export function createFakeFetch(handler: FakeHandler): {
  readonly fetch: ProviderFetch;
  readonly calls: readonly RecordedCall[];
} {
  const calls: RecordedCall[] = [];
  const fetchImpl: ProviderFetch = async (url, init) => {
    calls.push({ url, init });
    const route = await handler(url, init);
    const status = route.status ?? 200;
    const bodyText = typeof route.body === "string" ? route.body : JSON.stringify(route.body ?? {});
    return {
      status,
      ok: status >= 200 && status < 300,
      text: async () => bodyText,
    };
  };
  return { fetch: fetchImpl, calls };
}

export function parseRequestBody(init: ProviderHttpInit): Record<string, unknown> {
  if (typeof init.body !== "string") {
    throw new Error("Expected a JSON request body");
  }
  return JSON.parse(init.body) as Record<string, unknown>;
}

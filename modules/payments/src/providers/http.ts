import { ProviderRequestError } from "./types.js";

export interface ProviderHttpResponse {
  readonly status: number;
  readonly ok: boolean;
  text(): Promise<string>;
}

export interface ProviderHttpInit {
  readonly method: string;
  readonly headers: Record<string, string>;
  readonly body?: string;
  readonly signal?: AbortSignal;
}

export type ProviderFetch = (url: string, init: ProviderHttpInit) => Promise<ProviderHttpResponse>;

export const PROVIDER_REQUEST_TIMEOUT_MS = 15_000;

export interface ProviderHttpResult {
  readonly status: number;
  readonly ok: boolean;
  readonly text: string;
  readonly data: unknown;
}

const defaultFetch: ProviderFetch = async (url, init) => {
  const response = await fetch(url, {
    method: init.method,
    headers: init.headers,
    ...(init.body === undefined ? {} : { body: init.body }),
    ...(init.signal === undefined ? {} : { signal: init.signal }),
  });
  return {
    status: response.status,
    ok: response.ok,
    text: () => response.text(),
  };
};

export async function requestProvider(
  fetchImpl: ProviderFetch | undefined,
  url: string,
  init: Omit<ProviderHttpInit, "signal"> & { readonly signal?: AbortSignal },
  timeoutMs = PROVIDER_REQUEST_TIMEOUT_MS,
): Promise<{ readonly status: number; readonly ok: boolean; readonly text: string }> {
  const controller = new AbortController();
  const externalSignal = init.signal;
  const abortFromCaller = () => controller.abort();
  if (externalSignal?.aborted) {
    controller.abort();
  } else {
    externalSignal?.addEventListener("abort", abortFromCaller, { once: true });
  }
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await (fetchImpl ?? defaultFetch)(url, {
      method: init.method,
      headers: init.headers,
      ...(init.body === undefined ? {} : { body: init.body }),
      signal: controller.signal,
    });
    const text = await response.text();
    return { status: response.status, ok: response.ok, text };
  } catch (error) {
    if (controller.signal.aborted) {
      throw new ProviderRequestError(
        "request_timeout",
        "Provider request timed out or was cancelled",
        true,
      );
    }
    throw new ProviderRequestError(
      "network_error",
      `Provider request failed: ${error instanceof Error ? error.message : "unknown error"}`,
      true,
    );
  } finally {
    clearTimeout(timer);
    externalSignal?.removeEventListener("abort", abortFromCaller);
  }
}

function parseJson(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return undefined;
  }
}

export async function requestProviderJson(
  fetchImpl: ProviderFetch | undefined,
  url: string,
  init: Omit<ProviderHttpInit, "signal"> & { readonly signal?: AbortSignal },
  timeoutMs = PROVIDER_REQUEST_TIMEOUT_MS,
): Promise<ProviderHttpResult> {
  const response = await requestProvider(fetchImpl, url, init, timeoutMs);
  return {
    status: response.status,
    ok: response.ok,
    text: response.text,
    data: parseJson(response.text),
  };
}

export function mapHttpStatusError(
  providerLabel: string,
  status: number,
  _responseText: string,
): ProviderRequestError {
  if (status === 401 || status === 403) {
    return new ProviderRequestError(
      "authentication_failed",
      `${providerLabel} rejected the credentials with status ${status}`,
    );
  }
  if (status === 429) {
    return new ProviderRequestError(
      "rate_limited",
      `${providerLabel} rate limited the request with status ${status}`,
      true,
    );
  }
  if (status >= 500) {
    return new ProviderRequestError(
      "provider_unavailable",
      `${providerLabel} is unavailable with status ${status}`,
      true,
    );
  }
  return new ProviderRequestError(
    "provider_rejected",
    `${providerLabel} rejected the request with status ${status}`,
  );
}

export const JSON_HEADERS = Object.freeze({
  Accept: "application/json",
  "Content-Type": "application/json",
});

export function normalizeBaseUrl(value: string): string {
  return value.replace(/\/+$/, "");
}

import type { ConsentSnapshot } from "../consent.js";

export interface ScriptFetchResponse {
  readonly ok: boolean;
  readonly status: number;
  text(): Promise<string>;
}

export type ScriptFetch = (
  url: string,
  init?: {
    readonly method?: string;
    readonly headers?: Record<string, string>;
    readonly signal?: AbortSignal;
  },
) => Promise<ScriptFetchResponse>;

export interface NetworkScriptLoadOptions {
  readonly url: string;
  readonly consent: ConsentSnapshot | undefined;
  readonly category: string;
  readonly fetch?: ScriptFetch;
  readonly timeoutMs?: number;
}

export type NetworkScriptLoadResult =
  | { readonly loaded: true; readonly script: string; readonly url: string }
  | {
      readonly loaded: false;
      readonly code: "consent_required" | "network_error" | "timeout";
      readonly message: string;
    };

function defaultFetch(): ScriptFetch {
  const fetchValue = (globalThis as { fetch?: ScriptFetch }).fetch;
  if (!fetchValue) {
    throw new Error("No fetch implementation is available");
  }
  return fetchValue;
}

/**
 * Fetch a third-party ad script after consent. The script text is returned
 * unchanged. The module never edits network ad code.
 */
export async function loadNetworkScript(
  options: NetworkScriptLoadOptions,
): Promise<NetworkScriptLoadResult> {
  if (options.consent?.categories[options.category] !== true) {
    return {
      loaded: false,
      code: "consent_required",
      message: `Consent for ${options.category} is required before loading a network script.`,
    };
  }
  const fetchImpl = options.fetch ?? defaultFetch();
  const controller = new AbortController();
  const timeoutMs = options.timeoutMs ?? 10000;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeoutPromise = new Promise<NetworkScriptLoadResult>((resolve) => {
    timer = setTimeout(() => {
      controller.abort();
      resolve({
        loaded: false,
        code: "timeout",
        message: `Script request timed out after ${timeoutMs} ms.`,
      });
    }, timeoutMs);
  });
  const requestPromise = fetchImpl(options.url, {
    method: "GET",
    headers: { accept: "application/javascript, text/javascript, */*" },
    signal: controller.signal,
  }).then(
    async (response): Promise<NetworkScriptLoadResult> => {
      if (!response.ok) {
        return {
          loaded: false,
          code: "network_error",
          message: `Script request failed with status ${response.status}.`,
        };
      }
      return { loaded: true, script: await response.text(), url: options.url };
    },
    (error: unknown): NetworkScriptLoadResult => ({
      loaded: false,
      code: "network_error",
      message: error instanceof Error ? error.message : "Script request failed.",
    }),
  );
  const result = await Promise.race([requestPromise, timeoutPromise]);
  if (timer !== undefined) clearTimeout(timer);
  return result;
}

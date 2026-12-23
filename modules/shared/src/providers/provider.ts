/**
 * One provider adapter shape for ad networks, payment providers, and AI providers.
 */

export type ProviderKind = "ad-network" | "payment" | "ai";

export interface ProviderRequest<TPayload = unknown> {
  readonly operation: string;
  readonly payload: TPayload;
  readonly idempotencyKey?: string;
  readonly signal?: AbortSignal;
}

export interface ProviderError {
  readonly code: string;
  readonly message: string;
  readonly retryable: boolean;
}

export interface ProviderResponse<TResult = unknown> {
  readonly ok: boolean;
  readonly providerId: string;
  readonly operation: string;
  readonly result?: TResult;
  readonly error?: ProviderError;
}

export interface ProviderAdapter<TPayload = unknown, TResult = unknown> {
  readonly id: string;
  readonly kind: ProviderKind;
  readonly capabilities: readonly string[];
  isAvailable(): boolean | Promise<boolean>;
  execute(request: ProviderRequest<TPayload>): Promise<ProviderResponse<TResult>>;
}

export function defineProvider<TPayload, TResult>(
  adapter: ProviderAdapter<TPayload, TResult>,
): ProviderAdapter<TPayload, TResult> {
  return Object.freeze({
    ...adapter,
    capabilities: Object.freeze([...adapter.capabilities]),
  });
}

export interface FakeProviderOptions {
  id?: string;
  kind?: ProviderKind;
  capabilities?: readonly string[];
  available?: boolean;
  handler?: (
    request: ProviderRequest<unknown>,
  ) => ProviderResponse<unknown> | Promise<ProviderResponse<unknown>>;
}

export interface FakeProvider extends ProviderAdapter {
  readonly calls: readonly ProviderRequest<unknown>[];
  setAvailable(value: boolean): void;
}

/**
 * Fake provider for tests. It records calls and returns a stable shape.
 */
export function createFakeProvider(options: FakeProviderOptions = {}): FakeProvider {
  const id = options.id ?? "fake";
  const kind = options.kind ?? "payment";
  const capabilities = Object.freeze([...(options.capabilities ?? ["checkout", "verify"])]);
  let available = options.available ?? true;
  const calls: ProviderRequest<unknown>[] = [];

  const adapter = defineProvider<unknown, unknown>({
    id,
    kind,
    capabilities,
    isAvailable() {
      return available;
    },
    async execute(request) {
      calls.push(request);
      if (!capabilities.includes(request.operation)) {
        return {
          ok: false,
          providerId: id,
          operation: request.operation,
          error: {
            code: "unsupported_capability",
            message: `Provider ${id} does not support ${request.operation}`,
            retryable: false,
          },
        };
      }
      if (options.handler) {
        return options.handler(request);
      }
      return {
        ok: true,
        providerId: id,
        operation: request.operation,
        result: { echoed: request.payload },
      };
    },
  });

  return {
    ...adapter,
    get calls() {
      return Object.freeze([...calls]);
    },
    setAvailable(value: boolean) {
      available = value;
    },
  };
}

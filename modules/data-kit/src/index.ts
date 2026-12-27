import type { SharedConfig } from "@sd-supermodules/shared";
import { loadConfig } from "@sd-supermodules/shared";
import { DataKitApiClient, type DataKitApiClientOptions } from "./generated.js";

export * from "./generated.js";

export const DATA_KIT_CLIENT_VERSION = "0.1.0";

export interface DataKitClientOptions {
  readonly baseUrl?: string;
  readonly config?: Partial<SharedConfig>;
}

export interface DataKitClient {
  readonly version: string;
  readonly baseUrl: string;
  readonly defaultCurrency: string;
}

export function createDataKitClient(options: DataKitClientOptions = {}): DataKitClient {
  const config = loadConfig(options.config ?? {});
  return Object.freeze({
    version: DATA_KIT_CLIENT_VERSION,
    baseUrl: options.baseUrl ?? "http://localhost:8000",
    defaultCurrency: config.currency,
  });
}

export function createDataKitApiClient(options: DataKitApiClientOptions = {}): DataKitApiClient {
  return new DataKitApiClient(options);
}

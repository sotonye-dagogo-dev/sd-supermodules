import {
  isServerConfig,
  loadServerConfig,
  toPublicConfig,
  type BrandedServerConfig,
} from "../config/loader.js";
import type {
  DatabaseServerConfig,
  ProviderServerConfig,
  ServerConfig,
  SharedConfig,
} from "../config/schema.js";

export function createServerConfig(input: unknown = {}): BrandedServerConfig {
  return loadServerConfig(input);
}

export function assertServerConfig(config: unknown): BrandedServerConfig {
  if (!isServerConfig(config)) {
    throw new Error("Provider credentials require a server-side config object");
  }
  return config;
}

export function getProviderConfig(config: unknown, providerId: string): ProviderServerConfig {
  const serverConfig = assertServerConfig(config);
  return serverConfig.providers[providerId] ?? {};
}

export function getDatabaseConfig(config: unknown): DatabaseServerConfig {
  const serverConfig = assertServerConfig(config);
  return { ...(serverConfig.database ?? {}) };
}

export function getDatabaseConnectionString(config: unknown): string {
  const database = getDatabaseConfig(config);
  if (typeof database.connectionString !== "string" || database.connectionString.length === 0) {
    throw new Error("Server config database.connectionString is required");
  }
  return database.connectionString;
}

export function getProviderSecret(
  config: unknown,
  providerId: string,
  field: "apiKey" | "webhookSecret" = "apiKey",
): string {
  const providerConfig = getProviderConfig(config, providerId);
  const value = providerConfig[field];
  if (typeof value !== "string" || value.length === 0) {
    throw new Error(`Missing ${field} for provider ${providerId}`);
  }
  return value;
}

export function publicConfig(config: ServerConfig): SharedConfig {
  return toPublicConfig(config);
}

/**
 * JSON Schema definitions for shared module config.
 * The schema is the source of truth for defaults and validation.
 */

export type JsonSchemaType =
  "object" | "array" | "string" | "integer" | "number" | "boolean" | "null";

export interface JsonSchemaProperty {
  type?: JsonSchemaType;
  const?: unknown;
  enum?: readonly unknown[];
  default?: unknown;
  minimum?: number;
  maximum?: number;
  minLength?: number;
  pattern?: string;
  properties?: Record<string, JsonSchemaProperty>;
  additionalProperties?: boolean | JsonSchemaProperty;
  items?: JsonSchemaProperty;
  required?: readonly string[];
  description?: string;
}

export interface JsonSchema extends JsonSchemaProperty {
  $schema?: string;
  $id?: string;
  title?: string;
}

const sharedProperties: Record<string, JsonSchemaProperty> = {
  version: {
    type: "integer",
    const: 1,
    default: 1,
    description: "Config schema version.",
  },
  currency: {
    type: "string",
    pattern: "^[A-Z]{3}$",
    default: "NGN",
    description: "Default ISO 4217 currency code.",
  },
  locale: {
    type: "string",
    pattern: "^[a-zA-Z]{2}(-[a-zA-Z0-9]{2,8})*$",
    default: "en-NG",
    description: "Default BCP 47 locale.",
  },
  tokens: {
    type: "object",
    additionalProperties: { type: "string" },
    default: {},
    description: "Host design token overrides. Keys map to CSS variables.",
  },
  tokenAliases: {
    type: "object",
    additionalProperties: { type: "string" },
    default: {},
    description: "Map module token names to host CSS variable names.",
  },
  tokenDiscovery: {
    type: "object",
    additionalProperties: false,
    default: { enabled: true },
    properties: {
      enabled: {
        type: "boolean",
        default: true,
        description: "Read host CSS variables at runtime and fall back to the default theme.",
      },
    },
  },
  pagination: {
    type: "object",
    additionalProperties: false,
    default: { defaultPageSize: 25 },
    properties: {
      defaultPageSize: {
        type: "integer",
        minimum: 1,
        maximum: 200,
        default: 25,
      },
    },
  },
  features: {
    type: "object",
    additionalProperties: { type: "boolean" },
    default: {},
    description: "Feature switches with safe defaults.",
  },
};

export const sharedConfigSchema: JsonSchema = {
  $schema: "https://json-schema.org/draft/2020-12/schema",
  $id: "https://sd-supermodules.dev/schemas/shared-config.v1.json",
  title: "SharedConfig",
  type: "object",
  additionalProperties: false,
  properties: sharedProperties,
};

const providerServerProperties: Record<string, JsonSchemaProperty> = {
  apiKey: { type: "string" },
  webhookSecret: { type: "string" },
  baseUrl: { type: "string" },
  testMode: { type: "boolean", default: false },
  metadata: { type: "object", additionalProperties: true, default: {} },
};

export const serverConfigSchema: JsonSchema = {
  $schema: "https://json-schema.org/draft/2020-12/schema",
  $id: "https://sd-supermodules.dev/schemas/server-config.v1.json",
  title: "ServerConfig",
  type: "object",
  additionalProperties: false,
  properties: {
    ...sharedProperties,
    providers: {
      type: "object",
      default: {},
      additionalProperties: {
        type: "object",
        additionalProperties: false,
        properties: providerServerProperties,
      },
      description: "Server-only provider credentials and settings.",
    },
  },
};

export interface SharedConfig {
  version: 1;
  currency: string;
  locale: string;
  tokens: Record<string, string>;
  tokenAliases: Record<string, string>;
  tokenDiscovery: {
    enabled: boolean;
  };
  pagination: {
    defaultPageSize: number;
  };
  features: Record<string, boolean>;
}

export interface ProviderServerConfig {
  apiKey?: string;
  webhookSecret?: string;
  baseUrl?: string;
  testMode?: boolean;
  metadata?: Record<string, unknown>;
}

export interface ServerConfig extends SharedConfig {
  providers: Record<string, ProviderServerConfig>;
}

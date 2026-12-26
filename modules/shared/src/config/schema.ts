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
  payments: {
    type: "object",
    additionalProperties: false,
    default: {
      defaultProvider: "paystack",
      providerModes: {
        paystack: { testMode: true },
        monnify: { testMode: true },
      },
      currencies: ["NGN"],
      bankTransferFallbackEnabled: true,
      feeRules: [],
      commissionBps: 0,
      wallet: { allowOverdraft: false, maxOverdraftMinor: 0 },
    },
    description: "Payments provider choice, modes, fees, currencies, fallback, and wallet rules.",
    properties: {
      defaultProvider: {
        type: "string",
        enum: ["paystack", "monnify"],
        default: "paystack",
        description: "Default payment provider selection.",
      },
      providerModes: {
        type: "object",
        additionalProperties: false,
        default: {
          paystack: { testMode: true },
          monnify: { testMode: true },
        },
        properties: {
          paystack: {
            type: "object",
            additionalProperties: false,
            default: { testMode: true },
            properties: {
              testMode: { type: "boolean", default: true },
            },
          },
          monnify: {
            type: "object",
            additionalProperties: false,
            default: { testMode: true },
            properties: {
              testMode: { type: "boolean", default: true },
            },
          },
        },
      },
      currencies: {
        type: "array",
        items: { type: "string", pattern: "^[A-Z]{3}$" },
        default: ["NGN"],
        description: "Currencies enabled for payments.",
      },
      bankTransferFallbackEnabled: {
        type: "boolean",
        default: true,
        description: "Controls the bank transfer proof fallback.",
      },
      feeRules: {
        type: "array",
        items: {
          type: "object",
          additionalProperties: false,
          properties: {
            name: { type: "string", minLength: 1 },
            kind: { type: "string", enum: ["fixed", "percentage"] },
            fixedMinor: { type: "integer", minimum: 0 },
            bps: { type: "integer", minimum: 0, maximum: 10000 },
          },
        },
        default: [],
        description: "Fee rules in integer minor units or basis points.",
      },
      commissionBps: {
        type: "integer",
        minimum: 0,
        maximum: 10000,
        default: 0,
        description: "Marketplace commission in basis points.",
      },
      wallet: {
        type: "object",
        additionalProperties: false,
        default: { allowOverdraft: false, maxOverdraftMinor: 0 },
        properties: {
          allowOverdraft: { type: "boolean", default: false },
          maxOverdraftMinor: { type: "integer", minimum: 0, default: 0 },
        },
      },
    },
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

export interface PaymentFeeRuleConfig {
  name?: string;
  kind: "fixed" | "percentage";
  fixedMinor?: number;
  bps?: number;
}

export interface PaymentsConfig {
  defaultProvider: "paystack" | "monnify";
  providerModes: {
    paystack: { testMode: boolean };
    monnify: { testMode: boolean };
  };
  currencies: string[];
  bankTransferFallbackEnabled: boolean;
  feeRules: PaymentFeeRuleConfig[];
  commissionBps: number;
  wallet: {
    allowOverdraft: boolean;
    maxOverdraftMinor: number;
  };
}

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
  payments: PaymentsConfig;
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

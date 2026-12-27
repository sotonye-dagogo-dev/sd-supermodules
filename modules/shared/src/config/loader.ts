import {
  serverConfigSchema,
  sharedConfigSchema,
  type JsonSchema,
  type JsonSchemaProperty,
  type ServerConfig,
  type SharedConfig,
} from "./schema.js";

export interface ConfigIssue {
  path: string;
  message: string;
}

export class ConfigValidationError extends Error {
  readonly issues: readonly ConfigIssue[];

  constructor(issues: readonly ConfigIssue[]) {
    const first = issues[0];
    const detail = first ? `${first.path}: ${first.message}` : "unknown config error";
    super(`Invalid config at ${detail}`);
    this.name = "ConfigValidationError";
    this.issues = Object.freeze([...issues]);
  }
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function cloneValue<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => cloneValue(item)) as T;
  }
  if (isPlainObject(value)) {
    const copy: Record<string, unknown> = {};
    for (const [key, item] of Object.entries(value)) {
      copy[key] = cloneValue(item);
    }
    return copy as T;
  }
  return value;
}

function childPath(path: string, key: string): string {
  if (path === "$") {
    return key;
  }
  return `${path}.${key}`;
}

function typeOf(value: unknown): string {
  if (value === null) return "null";
  if (Array.isArray(value)) return "array";
  if (typeof value === "number" && Number.isInteger(value)) return "integer";
  return typeof value;
}

function typeMatches(value: unknown, expected: JsonSchemaProperty["type"]): boolean {
  switch (expected) {
    case undefined:
      return true;
    case "integer":
      return typeof value === "number" && Number.isInteger(value);
    case "number":
      return typeof value === "number" && Number.isFinite(value);
    case "array":
      return Array.isArray(value);
    case "object":
      return isPlainObject(value);
    default:
      return typeOf(value) === expected;
  }
}

function applySchema(
  schema: JsonSchemaProperty,
  input: unknown,
  path: string,
  issues: ConfigIssue[],
): unknown {
  let value = input;

  if (value === undefined && schema.default !== undefined) {
    value = cloneValue(schema.default);
  }

  if (value === undefined) {
    return value;
  }

  if (!typeMatches(value, schema.type)) {
    issues.push({
      path,
      message: `expected ${schema.type ?? "value"}, got ${typeOf(value)}`,
    });
    return value;
  }

  if (schema.const !== undefined && value !== schema.const) {
    issues.push({ path, message: `expected value ${String(schema.const)}` });
  }

  if (schema.enum !== undefined && !schema.enum.includes(value)) {
    issues.push({ path, message: `expected one of ${schema.enum.map(String).join(", ")}` });
  }

  if (typeof value === "string") {
    if (schema.minLength !== undefined && value.length < schema.minLength) {
      issues.push({ path, message: `expected at least ${schema.minLength} characters` });
    }
    if (schema.pattern !== undefined && !new RegExp(schema.pattern).test(value)) {
      issues.push({ path, message: `value does not match pattern ${schema.pattern}` });
    }
  }

  if (typeof value === "number") {
    if (schema.minimum !== undefined && value < schema.minimum) {
      issues.push({ path, message: `expected value >= ${schema.minimum}` });
    }
    if (schema.maximum !== undefined && value > schema.maximum) {
      issues.push({ path, message: `expected value <= ${schema.maximum}` });
    }
  }

  if (Array.isArray(value) && schema.items) {
    const items = value;
    for (let index = 0; index < items.length; index += 1) {
      items[index] = applySchema(schema.items, items[index], `${path}[${index}]`, issues);
    }
  }

  if (isPlainObject(value)) {
    const object = value;
    const properties = schema.properties ?? {};

    for (const requiredKey of schema.required ?? []) {
      if (object[requiredKey] === undefined) {
        issues.push({
          path: childPath(path, requiredKey),
          message: "required field is missing",
        });
      }
    }

    for (const [key, childSchema] of Object.entries(properties)) {
      const childPathValue = childPath(path, key);
      if (object[key] === undefined) {
        const applied = applySchema(childSchema, undefined, childPathValue, issues);
        if (applied !== undefined) {
          object[key] = applied;
        }
        continue;
      }
      object[key] = applySchema(childSchema, object[key], childPathValue, issues);
    }

    for (const key of Object.keys(object)) {
      if (properties[key] !== undefined) continue;
      const additional = schema.additionalProperties;
      if (additional === false) {
        issues.push({
          path: childPath(path, key),
          message: "unknown field",
        });
      } else if (isPlainObject(additional)) {
        object[key] = applySchema(
          additional as JsonSchemaProperty,
          object[key],
          childPath(path, key),
          issues,
        );
      }
    }
  }

  return value;
}

/**
 * Validate input against a schema. Apply defaults to a deep clone.
 */
export function validateConfig<T>(
  schema: JsonSchema,
  input: unknown,
): { ok: true; value: T } | { ok: false; issues: ConfigIssue[] } {
  const issues: ConfigIssue[] = [];
  const source = input === undefined ? {} : cloneValue(input);
  const value = applySchema(schema, source, "$", issues);
  if (issues.length > 0) {
    return { ok: false, issues };
  }
  return { ok: true, value: value as T };
}

function deepFreeze<T>(value: T): T {
  if (value && typeof value === "object" && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const item of Object.values(value as Record<string, unknown>)) {
      deepFreeze(item);
    }
  }
  return value;
}

/**
 * Load and validate public shared config. No input returns all defaults.
 */
export function loadConfig(input: unknown = {}): SharedConfig {
  const result = validateConfig<SharedConfig>(sharedConfigSchema, input);
  if (!result.ok) {
    throw new ConfigValidationError(result.issues);
  }
  return deepFreeze(result.value);
}

const serverConfigBrand = Symbol("ServerConfig");

export type BrandedServerConfig = ServerConfig & {
  readonly [serverConfigBrand]: true;
};

/**
 * Load server config with provider credentials. Call only on the server.
 */
export function loadServerConfig(input: unknown = {}): BrandedServerConfig {
  const result = validateConfig<ServerConfig>(serverConfigSchema, input);
  if (!result.ok) {
    throw new ConfigValidationError(result.issues);
  }
  const value = result.value as ServerConfig;
  Object.defineProperty(value, serverConfigBrand, {
    value: true,
    enumerable: false,
  });
  deepFreeze(value);
  return value as BrandedServerConfig;
}

export function isServerConfig(value: unknown): value is BrandedServerConfig {
  return (
    typeof value === "object" &&
    value !== null &&
    (value as Record<symbol, unknown>)[serverConfigBrand] === true
  );
}

/**
 * Remove server-only provider data before a value reaches client code.
 */
export function toPublicConfig(config: ServerConfig | SharedConfig): SharedConfig {
  const {
    version,
    currency,
    locale,
    tokens,
    tokenAliases,
    tokenDiscovery,
    pagination,
    features,
    payments,
    ads,
  } = config;
  return deepFreeze({
    version,
    currency,
    locale,
    tokens: cloneValue(tokens),
    tokenAliases: cloneValue(tokenAliases),
    tokenDiscovery: cloneValue(tokenDiscovery),
    pagination: cloneValue(pagination),
    features: cloneValue(features),
    payments: cloneValue(payments),
    ads: cloneValue(ads),
  });
}

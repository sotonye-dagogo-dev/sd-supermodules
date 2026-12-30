import { describe, expect, it } from "vitest";
import {
  ConfigValidationError,
  loadConfig,
  loadServerConfig,
  sharedConfigSchema,
  toPublicConfig,
  validateConfig,
} from "../src/index.js";

describe("config system", () => {
  it("works with no config input", () => {
    const config = loadConfig();
    expect(config.version).toBe(1);
    expect(config.currency).toBe("NGN");
    expect(config.locale).toBe("en-NG");
    expect(config.tokens).toEqual({});
    expect(config.tokenAliases).toEqual({});
    expect(config.tokenDiscovery).toEqual({ enabled: true });
    expect(config.pagination.defaultPageSize).toBe(25);
    expect(config.features).toEqual({});
  });

  it("loads token aliases and discovery settings", () => {
    const config = loadConfig({
      tokenAliases: { "--color-primary": "--color-accent" },
      tokenDiscovery: { enabled: false },
    });
    expect(config.tokenAliases).toEqual({ "--color-primary": "--color-accent" });
    expect(config.tokenDiscovery).toEqual({ enabled: false });
  });

  it("uses the JSON Schema as the source of truth", () => {
    expect(sharedConfigSchema.properties?.currency?.default).toBe("NGN");
    const result = validateConfig(sharedConfigSchema, { currency: "USD" });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value).toMatchObject({ currency: "USD", locale: "en-NG" });
    }
  });

  it("reports the full path of a bad field", () => {
    expect(() => loadConfig({ tokens: { primary: 42 } })).toThrow(ConfigValidationError);
    try {
      loadConfig({ tokens: { primary: 42 } });
    } catch (error) {
      expect(error).toBeInstanceOf(ConfigValidationError);
      const configError = error as ConfigValidationError;
      expect(configError.issues[0]?.path).toBe("tokens.primary");
      expect(configError.message).toContain("tokens.primary");
    }
  });

  it("rejects unknown fields with a clear path", () => {
    try {
      loadConfig({ pagination: { defaultPageSize: 10, extra: true } });
      throw new Error("expected failure");
    } catch (error) {
      const configError = error as ConfigValidationError;
      expect(configError.issues[0]?.path).toBe("pagination.extra");
      expect(configError.issues[0]?.message).toBe("unknown field");
    }
  });

  it("validates pattern and range constraints", () => {
    const result = validateConfig(sharedConfigSchema, {
      currency: "naira",
      pagination: { defaultPageSize: 500 },
    });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.issues.map((issue) => issue.path)).toEqual([
        "currency",
        "pagination.defaultPageSize",
      ]);
    }
  });

  it("brands server config and strips providers and database for public config", () => {
    const server = loadServerConfig({
      providers: {
        paystack: { apiKey: "example-value", testMode: true },
      },
      database: {
        connectionString: "postgres://example:example@localhost:5432/example",
      },
    });
    expect(server.providers.paystack?.testMode).toBe(true);
    expect(server.database?.connectionString).toContain("localhost");
    const publicConfig = toPublicConfig(server);
    expect("providers" in publicConfig).toBe(false);
    expect("database" in publicConfig).toBe(false);
    expect(JSON.stringify(publicConfig)).not.toContain("postgres://");
    expect(JSON.stringify(publicConfig)).not.toContain("example-value");
    expect(Object.isFrozen(publicConfig)).toBe(true);
  });

  it("rejects server-only database config in public config", () => {
    expect(() =>
      loadConfig({ database: { connectionString: "postgres://localhost/example" } }),
    ).toThrow(ConfigValidationError);
  });
});

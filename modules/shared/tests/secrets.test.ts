import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";
import {
  createServerConfig,
  getProviderSecret,
  isClientSecretSafe,
  publicConfig,
  scanClientSource,
} from "../src/index.js";

describe("secrets rule", () => {
  it("requires a branded server config to read provider secrets", () => {
    const server = createServerConfig({
      providers: { paystack: { apiKey: "server-value" } },
    });
    expect(getProviderSecret(server, "paystack")).toBe("server-value");
    expect(() =>
      getProviderSecret({ providers: { paystack: { apiKey: "x" } } }, "paystack"),
    ).toThrow(/server-side config object/);
  });

  it("removes provider data from public config", () => {
    const server = createServerConfig({ providers: { ads: { apiKey: "server-value" } } });
    const client = publicConfig(server);
    expect(JSON.stringify(client)).not.toContain("server-value");
    expect("providers" in client).toBe(false);
  });

  it("blocks secret names and key formats in client source", () => {
    const secretLikeValue = ["sk", "live", "examplevalue"].join("_");
    const unsafe = [
      "const config = { apiKey: 'value' };",
      `const header = 'Bearer ${secretLikeValue}';`,
      "const webhookSecret = process.env.WEBHOOK_SECRET;",
    ].join("\n");
    const findings = scanClientSource(unsafe);
    expect(findings.length).toBeGreaterThanOrEqual(3);
    expect(findings.map((finding) => finding.rule)).toContain("secret-name");
    expect(findings.map((finding) => finding.rule)).toContain("secret-format");
    expect(isClientSecretSafe(unsafe)).toBe(false);
    expect(isClientSecretSafe("export const label = 'Sponsored';")).toBe(true);
  });

  it("finds no secret names in repo client files", () => {
    const root = join(import.meta.dirname, "..", "..", "..");
    const files: string[] = [];
    const walk = (directory: string): void => {
      for (const entry of readdirSync(directory)) {
        if (["node_modules", "dist", ".git", ".turbo", "coverage"].includes(entry)) continue;
        const full = join(directory, entry);
        const stat = statSync(full);
        if (stat.isDirectory()) {
          walk(full);
        } else if (/(^|\/)(client\/.*|.*\.client)\.[cm]?[jt]sx?$/.test(relative(root, full))) {
          files.push(full);
        }
      }
    };
    walk(root);
    for (const file of files) {
      expect(scanClientSource(readFileSync(file, "utf8")), file).toEqual([]);
    }
  });
});

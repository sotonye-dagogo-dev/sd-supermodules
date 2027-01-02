import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  PLAYGROUND_SCENARIOS,
  SAMPLE_IMAGE_PATHS,
  FAKE_HOUSE_ADS,
  PLAYGROUND_WALLET_USERS,
  SCENARIO_SCHEMA,
  getPlaygroundTheme,
  resolvePlaygroundTheme,
  scenarioIdsForApp,
  validateScenarioList,
  validateScenario,
} from "../src/index.js";

describe("playground scenarios", () => {
  it("validates every scenario with the local validator", () => {
    expect(validateScenarioList(PLAYGROUND_SCENARIOS)).toEqual([]);
    const modules = new Set(PLAYGROUND_SCENARIOS.map((scenario) => scenario.module));
    expect(modules).toEqual(new Set(["ads", "payments", "theming"]));
    expect(PLAYGROUND_SCENARIOS.length).toBeGreaterThanOrEqual(20);
  });

  it("rejects invalid scenarios", () => {
    expect(validateScenario({ id: "Bad Id", module: "other" }).length).toBeGreaterThan(0);
    expect(validateScenarioList([{ id: "one" }, { id: "one" }]).length).toBeGreaterThan(0);
  });

  it("keeps the JSON Schema file in sync with the code schema", () => {
    const file = readFileSync(new URL("../schemas/scenario.schema.json", import.meta.url), "utf8");
    const parsed = JSON.parse(file) as Record<string, unknown>;
    expect(parsed.required).toEqual([...(SCENARIO_SCHEMA.required as string[])]);
    expect(parsed.properties).toEqual(SCENARIO_SCHEMA.properties);
  });

  it("covers all required scenario groups", () => {
    const ids = new Set(PLAYGROUND_SCENARIOS.map((scenario) => scenario.id));
    for (const expectedId of [
      "ads-sponsored-label",
      "ads-consent-gate",
      "ads-house-fallback",
      "ads-empty-fill",
      "ads-consent-modes",
      "payments-paystack-success",
      "payments-wallet-actions",
      "payments-monnify-test-mode",
      "payments-webhook-replay",
      "payments-double-click",
      "payments-escrow-flow",
      "payments-bank-transfer-states",
      "payments-reconciliation",
      "theming-host-a",
      "theming-host-b",
    ]) {
      expect(ids.has(expectedId)).toBe(true);
    }
    expect(scenarioIdsForApp("cdn")).toContain("ads-cdn-pages");
    expect(scenarioIdsForApp("react")).toContain("payments-paystack-success");
  });
});

describe("fake themes and sample data", () => {
  it("has light and dark values for Host A and Host B", () => {
    for (const id of ["host-a", "host-b"] as const) {
      const theme = getPlaygroundTheme(id);
      expect(Object.keys(theme.light).length).toBeGreaterThanOrEqual(5);
      expect(Object.keys(theme.dark).length).toBeGreaterThanOrEqual(5);
      expect(Object.keys(theme.aliases).length).toBeGreaterThanOrEqual(5);
      expect(theme.light).not.toEqual(theme.dark);
    }
  });

  it("resolves alias values for Host A and Host B", () => {
    const hostA = resolvePlaygroundTheme(getPlaygroundTheme("host-a"), "light");
    expect(hostA.tokens["--color-primary"]).toBe("#0f6b5c");
    expect(hostA.tokens["--color-background"]).toBe("#f4efe4");
    expect(hostA.warnings).toEqual([]);

    const hostB = resolvePlaygroundTheme(getPlaygroundTheme("host-b"), "dark");
    expect(hostB.tokens["--color-primary"]).toBe("#c4b5fd");
    expect(hostB.tokens["--color-background"]).toBe("#0f0d24");
    expect(hostB.warnings).toEqual([]);
  });

  it("uses fake names and local image paths only", () => {
    for (const imagePath of SAMPLE_IMAGE_PATHS) {
      expect(imagePath.startsWith("/images/")).toBe(true);
      expect(imagePath).not.toContain("http");
      expect(imagePath).not.toContain("data:");
    }
    for (const ad of FAKE_HOUSE_ADS) {
      if (ad.creativeUrl !== undefined) {
        expect(ad.creativeUrl.startsWith("/images/")).toBe(true);
      }
      if (ad.targetUrl !== undefined) {
        expect(ad.targetUrl.startsWith("/")).toBe(true);
      }
    }
    for (const user of PLAYGROUND_WALLET_USERS) {
      expect(user.email.endsWith("@example.test")).toBe(true);
      expect(user.name.toLowerCase()).not.toContain("real");
    }
  });
});

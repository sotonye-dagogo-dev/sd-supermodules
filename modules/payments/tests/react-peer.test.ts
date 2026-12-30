import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { CheckoutSummary } from "../src/ui/index.js";

const root = join(import.meta.dirname, "..");

describe("React peer dependency", () => {
  it("declares React and React DOM as optional peers and keeps React 19 for tests", () => {
    const pkg = JSON.parse(readFileSync(join(root, "package.json"), "utf8")) as {
      dependencies?: Record<string, string>;
      peerDependencies?: Record<string, string>;
      peerDependenciesMeta?: Record<string, { optional?: boolean }>;
      devDependencies?: Record<string, string>;
    };
    expect(pkg.dependencies?.react).toBeUndefined();
    expect(pkg.dependencies?.["react-dom"]).toBeUndefined();
    expect(pkg.peerDependencies).toEqual({
      react: ">=18 <20",
      "react-dom": ">=18 <20",
    });
    expect(pkg.peerDependenciesMeta).toEqual({
      react: { optional: true },
      "react-dom": { optional: true },
    });
    expect(pkg.devDependencies?.react).toMatch(/^\^?19\./);
    expect(pkg.devDependencies?.["react-dom"]).toMatch(/^\^?19\./);
  });

  it("renders one component and imports React from the host without bundling it", () => {
    const markup = renderToStaticMarkup(
      createElement(CheckoutSummary, {
        amountMinor: 5000,
        currency: "NGN",
        state: "loading",
      }),
    );
    expect(markup).toContain("payments-checkout--loading");
    expect(markup).toContain("Loading checkout details");

    const built = readFileSync(join(root, "dist", "ui", "CheckoutSummary.js"), "utf8");
    expect(built).toMatch(/from "react\/jsx-runtime"/);
    expect(built).not.toContain("__REACT_DEVTOOLS_GLOBAL_HOOK__");
    expect(built).not.toContain("react.production.min");
    expect(built.length).toBeLessThan(50_000);
    const indexBuilt = readFileSync(join(root, "dist", "ui", "index.js"), "utf8");
    expect(indexBuilt).toMatch(/from ".\/CheckoutSummary.js"/);
  });
});

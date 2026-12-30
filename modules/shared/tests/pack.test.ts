import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const root = join(import.meta.dirname, "..");

describe("shared package pack list", () => {
  it("exports and packs the Tailwind v4 CSS file", () => {
    const pkg = JSON.parse(readFileSync(join(root, "package.json"), "utf8")) as {
      files?: string[];
      exports?: Record<string, unknown>;
    };
    expect(pkg.files).toContain("styles");
    expect(pkg.exports?.["./styles/tailwind-v4.css"]).toBe("./styles/tailwind-v4.css");

    const output = execFileSync("npm", ["pack", "--dry-run", "--json"], {
      cwd: root,
      encoding: "utf8",
    });
    const parsed = JSON.parse(output) as Array<{ files?: Array<{ path: string }> }>;
    const paths = (parsed[0]?.files ?? []).map((file) => file.path);
    expect(paths).toContain("styles/tailwind-v4.css");
  }, 60_000);
});

import { describe, expect, it } from "vitest";
import {
  buildTokensCss,
  createTailwindPreset,
  DEFAULT_TOKENS,
  loadConfig,
  mergeTokens,
  renderTokensCss,
  tailwindPreset,
} from "../src/index.js";

describe("design tokens", () => {
  it("renders default tokens as CSS variables", () => {
    const css = renderTokensCss();
    expect(css).toContain("--color-primary: #2563eb;");
    expect(css).toContain("--spacing-4: 16px;");
    expect(css.startsWith(":root {")).toBe(true);
  });

  it("applies host token overrides through config", () => {
    const base = buildTokensCss(loadConfig());
    const custom = buildTokensCss(loadConfig({ tokens: { "--color-primary": "#112233" } }));
    expect(base).toContain("--color-primary: #2563eb;");
    expect(custom).toContain("--color-primary: #112233;");
    expect(custom).not.toEqual(base);
  });

  it("normalizes token names without a leading prefix", () => {
    expect(mergeTokens({ "color-primary": "#000000" })["--color-primary"]).toBe("#000000");
    expect(DEFAULT_TOKENS["--color-success"]).toBe("#16a34a");
  });

  it("rejects unsafe token values", () => {
    expect(() => mergeTokens({ "--color-primary": "red; } body { display: none" })).toThrow(
      /unsafe character/,
    );
    expect(() => mergeTokens({ "--color-primary": "" })).toThrow(/must not be empty/);
  });

  it("ships a Tailwind preset that maps semantic names to CSS variables", () => {
    expect(tailwindPreset.theme.extend.colors.primary).toBe("var(--color-primary)");
    const preset = createTailwindPreset(loadConfig({ tokens: { "--color-primary": "#112233" } }));
    expect(preset.theme.extend.colors.primary).toBe("var(--color-primary)");
    expect(preset.theme.extend.spacing["4"]).toBe("var(--spacing-4)");
  });
});

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  buildTailwindThemeCss,
  buildThemeCss,
  buildTokensCss,
  createTailwindPreset,
  DARK_TOKENS,
  DEFAULT_TOKENS,
  LIGHT_TOKENS,
  loadConfig,
  mergeTokens,
  renderTailwindThemeCss,
  renderThemeCss,
  renderTokensCss,
  resolveThemeTokens,
  tailwindPreset,
  validateTokenAliases,
  type HostTokenSource,
  type TokenMap,
} from "../src/index.js";

function hostSource(entries: Record<string, string>): HostTokenSource {
  return {
    getPropertyValue(name: string): string {
      return entries[name] ?? "";
    },
  };
}

function relativeLuminance(hex: string): number {
  const value = hex.replace("#", "");
  const channels = [0, 2, 4].map((offset) => {
    const channel = Number.parseInt(value.slice(offset, offset + 2), 16) / 255;
    return channel <= 0.03928 ? channel / 12.92 : Math.pow((channel + 0.055) / 1.055, 2.4);
  });
  const [red = 0, green = 0, blue = 0] = channels;
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

function contrastRatio(first: string, second: string): number {
  const firstLuminance = relativeLuminance(first);
  const secondLuminance = relativeLuminance(second);
  const lighter = Math.max(firstLuminance, secondLuminance);
  const darker = Math.min(firstLuminance, secondLuminance);
  return (lighter + 0.05) / (darker + 0.05);
}

function tokenValue(tokens: Readonly<TokenMap>, name: string): string {
  const value = tokens[name];
  if (!value) {
    throw new Error(`Missing token ${name}`);
  }
  return value;
}

describe("design tokens", () => {
  it("renders default light tokens as CSS variables", () => {
    const css = renderTokensCss();
    expect(css).toContain("--color-primary: #2563eb;");
    expect(css).toContain("--spacing-4: 16px;");
    expect(css.startsWith(":root {")).toBe(true);
  });

  it("ships light and dark modes with all token scales", () => {
    const requiredScales = [
      "--color-",
      "--spacing-",
      "--radius-",
      "--font-",
      "--text-",
      "--motion-",
      "--elevation-",
    ];
    for (const scale of requiredScales) {
      expect(Object.keys(LIGHT_TOKENS).some((name) => name.startsWith(scale))).toBe(true);
      expect(Object.keys(DARK_TOKENS).some((name) => name.startsWith(scale))).toBe(true);
    }
    expect(Object.keys(LIGHT_TOKENS).sort()).toEqual(Object.keys(DARK_TOKENS).sort());
    expect(LIGHT_TOKENS["--color-background"]).toBe("#f8fafc");
    expect(DARK_TOKENS["--color-background"]).toBe("#0b1120");
  });

  it("renders light, system dark, explicit dark, and reduced motion CSS", () => {
    const css = renderThemeCss();
    expect(css).toContain(":root {");
    expect(css).toContain("@media (prefers-color-scheme: dark)");
    expect(css).toContain('[data-theme="dark"] {');
    expect(css).toContain("--color-background: #0b1120;");
    expect(css).toContain("@media (prefers-reduced-motion: reduce)");
    expect(css).toContain("--motion-duration-fast: 0ms;");
    expect(buildThemeCss(loadConfig())).toContain(DARK_TOKENS["--color-text-primary"] ?? "");
  });

  it("meets WCAG AA contrast in light and dark modes", () => {
    const pairs: Array<[string, string, number]> = [
      ["--color-text-primary", "--color-background", 4.5],
      ["--color-text-primary", "--color-surface", 4.5],
      ["--color-text-muted", "--color-background", 4.5],
      ["--color-text-muted", "--color-surface", 4.5],
      ["--color-primary", "--color-background", 4.5],
      ["--color-danger", "--color-background", 4.5],
      ["--color-success", "--color-background", 4.5],
      ["--color-warning", "--color-background", 4.5],
      ["--color-text-on-primary", "--color-primary", 4.5],
      ["--color-text-on-secondary", "--color-secondary", 4.5],
      ["--color-text-on-danger", "--color-danger", 4.5],
      ["--color-text-on-success", "--color-success", 4.5],
      ["--color-text-on-warning", "--color-warning", 4.5],
      ["--color-focus", "--color-surface", 3],
      ["--color-border", "--color-surface", 3],
    ];
    for (const modeTokens of [LIGHT_TOKENS, DARK_TOKENS]) {
      for (const [foreground, background, minimum] of pairs) {
        const ratio = contrastRatio(
          tokenValue(modeTokens, foreground),
          tokenValue(modeTokens, background),
        );
        expect(
          ratio,
          `${foreground} on ${background} must be at least ${minimum}:1`,
        ).toBeGreaterThanOrEqual(minimum);
      }
    }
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
    expect(DEFAULT_TOKENS["--color-success"]).toBe("#166534");
    expect(mergeTokens({ "--color-primary": "#112233" }, "dark")["--color-background"]).toBe(
      "#0b1120",
    );
  });

  it("rejects unsafe token values", () => {
    expect(() => mergeTokens({ "--color-primary": "red; } body { display: none" })).toThrow(
      /unsafe character/,
    );
    expect(() => mergeTokens({ "--color-primary": "" })).toThrow(/must not be empty/);
  });

  it("applies an alias from a host CSS variable", () => {
    const resolved = resolveThemeTokens({
      config: { tokenAliases: { "--color-primary": "--color-accent" } },
      hostStyles: hostSource({ "--color-accent": "#112233" }),
    });
    expect(resolved.tokens["--color-primary"]).toBe("#112233");
    expect(resolved.warnings).toEqual([]);
  });

  it("warns and falls back when an alias target is missing", () => {
    const resolved = resolveThemeTokens({
      config: { tokenAliases: { "color-primary": "color-accent" } },
      hostStyles: hostSource({}),
    });
    expect(resolved.tokens["--color-primary"]).toBe(LIGHT_TOKENS["--color-primary"]);
    expect(resolved.warnings[0]).toContain("--color-primary -> --color-accent");
    expect(
      validateTokenAliases({ "--color-primary": "--color-accent" }, hostSource({})),
    ).toHaveLength(1);
  });

  it("lets a discovered host variable win over the default and respects config overrides", () => {
    const hostStyles = hostSource({
      "--color-background": "#ffffff",
      "--color-primary": "#223344",
    });
    const discovered = resolveThemeTokens({ hostStyles });
    expect(discovered.tokens["--color-background"]).toBe("#ffffff");
    const configured = resolveThemeTokens({
      config: { tokens: { "--color-primary": "#334455" } },
      hostStyles,
    });
    expect(configured.tokens["--color-primary"]).toBe("#334455");
  });

  it("discovers dark mode tokens and honors the discovery switch", () => {
    const hostStyles = hostSource({ "--color-surface": "#101820" });
    const dark = resolveThemeTokens({ mode: "dark", hostStyles });
    expect(dark.mode).toBe("dark");
    expect(dark.tokens["--color-surface"]).toBe("#101820");
    expect(dark.tokens["--color-text-primary"]).toBe(DARK_TOKENS["--color-text-primary"]);

    const disabled = resolveThemeTokens({
      config: { tokenDiscovery: { enabled: false } },
      hostStyles,
    });
    expect(disabled.tokens["--color-surface"]).toBe(LIGHT_TOKENS["--color-surface"]);
  });

  it("ships a Tailwind v3 preset that maps semantic names to CSS variables", () => {
    expect(tailwindPreset.theme.extend.colors.primary).toBe("var(--color-primary)");
    expect(tailwindPreset.theme.extend.colors.border).toBe("var(--color-border)");
    const preset = createTailwindPreset(loadConfig({ tokens: { "--color-primary": "#112233" } }));
    expect(preset.theme.extend.colors.primary).toBe("var(--color-primary)");
    expect(preset.theme.extend.spacing["4"]).toBe("var(--spacing-4)");
    expect(preset.theme.extend.fontSize.base).toBe("var(--text-base)");
    expect(preset.theme.extend.boxShadow.sm).toBe("var(--elevation-1)");
  });

  it("ships a Tailwind v4 @theme CSS output that matches the generator", () => {
    const file = readFileSync(join(import.meta.dirname, "..", "styles", "tailwind-v4.css"), "utf8");
    expect(file).toContain("@theme {");
    expect(file).toContain("--color-primary: #2563eb;");
    expect(file).toContain("--spacing-4: 16px;");
    expect(file).toBe(buildTailwindThemeCss(loadConfig()));
    expect(renderTailwindThemeCss(mergeTokens({ "--color-primary": "#112233" }))).toContain(
      "--color-primary: #112233;",
    );
  });
});

import type { SharedConfig } from "../config/schema.js";

export type TokenMap = Record<string, string>;
export type TokenMode = "light" | "dark";

const sharedTokens: TokenMap = {
  "--spacing-1": "4px",
  "--spacing-2": "8px",
  "--spacing-3": "12px",
  "--spacing-4": "16px",
  "--spacing-6": "24px",
  "--spacing-8": "32px",
  "--spacing-12": "48px",
  "--spacing-16": "64px",
  "--radius-sm": "4px",
  "--radius-md": "8px",
  "--radius-lg": "12px",
  "--radius-full": "9999px",
  "--font-sans": "ui-sans-serif, system-ui, sans-serif",
  "--font-mono": "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace",
  "--text-xs": "12px",
  "--text-sm": "14px",
  "--text-base": "16px",
  "--text-lg": "18px",
  "--text-xl": "20px",
  "--text-2xl": "24px",
  "--text-3xl": "30px",
  "--text-4xl": "36px",
  "--leading-tight": "1.2",
  "--leading-normal": "1.5",
  "--leading-relaxed": "1.6",
  "--font-weight-regular": "400",
  "--font-weight-medium": "500",
  "--font-weight-semibold": "600",
  "--font-weight-bold": "700",
  "--tracking-tight": "-0.01em",
  "--tracking-normal": "0",
  "--tracking-wide": "0.05em",
  "--motion-duration-fast": "150ms",
  "--motion-duration-normal": "250ms",
  "--motion-duration-slow": "350ms",
  "--motion-duration-slower": "450ms",
  "--motion-easing-standard": "cubic-bezier(0.2, 0, 0, 1)",
  "--motion-easing-out": "ease-out",
  "--motion-easing-linear": "linear",
};

const lightTokens: TokenMap = {
  "--color-primary": "#2563eb",
  "--color-secondary": "#4f46e5",
  "--color-background": "#f8fafc",
  "--color-surface": "#ffffff",
  "--color-text-primary": "#0f172a",
  "--color-text-muted": "#475569",
  "--color-border": "#7c8ca3",
  "--color-focus": "#1d4ed8",
  "--color-danger": "#b91c1c",
  "--color-success": "#166534",
  "--color-warning": "#92400e",
  "--color-text-on-primary": "#ffffff",
  "--color-text-on-secondary": "#ffffff",
  "--color-text-on-danger": "#ffffff",
  "--color-text-on-success": "#ffffff",
  "--color-text-on-warning": "#ffffff",
  "--elevation-0": "none",
  "--elevation-1": "0 1px 2px rgb(15 23 42 / 0.08)",
  "--elevation-2": "0 4px 12px rgb(15 23 42 / 0.12)",
  "--elevation-3": "0 12px 32px rgb(15 23 42 / 0.18)",
};

const darkTokens: TokenMap = {
  "--color-primary": "#60a5fa",
  "--color-secondary": "#a5b4fc",
  "--color-background": "#0b1120",
  "--color-surface": "#111827",
  "--color-text-primary": "#f8fafc",
  "--color-text-muted": "#cbd5e1",
  "--color-border": "#64748b",
  "--color-focus": "#93c5fd",
  "--color-danger": "#f87171",
  "--color-success": "#4ade80",
  "--color-warning": "#fbbf24",
  "--color-text-on-primary": "#0b1120",
  "--color-text-on-secondary": "#0b1120",
  "--color-text-on-danger": "#0b1120",
  "--color-text-on-success": "#0b1120",
  "--color-text-on-warning": "#0b1120",
  "--elevation-0": "none",
  "--elevation-1": "0 1px 2px rgb(0 0 0 / 0.35)",
  "--elevation-2": "0 4px 12px rgb(0 0 0 / 0.45)",
  "--elevation-3": "0 12px 32px rgb(0 0 0 / 0.55)",
};

/**
 * Default light theme tokens. The host design system is authoritative and can
 * override these values through config or host CSS variables.
 */
export const LIGHT_TOKENS: Readonly<TokenMap> = Object.freeze({
  ...sharedTokens,
  ...lightTokens,
});

/**
 * Default dark theme tokens. The names match the light theme so hosts can
 * switch modes without changing component class names.
 */
export const DARK_TOKENS: Readonly<TokenMap> = Object.freeze({
  ...sharedTokens,
  ...darkTokens,
});

export const DEFAULT_TOKENS: Readonly<TokenMap> = LIGHT_TOKENS;

export const DEFAULT_TOKEN_ALIASES: Readonly<TokenMap> = Object.freeze({});

export function normalizeTokenName(name: string): string {
  const trimmed = name.trim();
  const withPrefix = trimmed.startsWith("--") ? trimmed : `--${trimmed}`;
  if (!/^--[a-zA-Z0-9][a-zA-Z0-9-]*$/.test(withPrefix)) {
    throw new Error(`Invalid token name: ${name}`);
  }
  return withPrefix;
}

function assertSafeTokenValue(name: string, value: string): void {
  if (value.trim().length === 0) {
    throw new Error(`Token ${name} must not be empty`);
  }
  if (/[;{}]/.test(value) || value.includes("\n")) {
    throw new Error(`Token ${name} contains an unsafe character`);
  }
}

function normalizedEntries(tokens: TokenMap): Array<readonly [string, string]> {
  return Object.entries(tokens)
    .map(([rawName, rawValue]) => {
      const name = normalizeTokenName(rawName);
      const value = rawValue.trim();
      assertSafeTokenValue(name, value);
      return [name, value] as const;
    })
    .sort(([left], [right]) => left.localeCompare(right));
}

function getThemeTokens(mode: TokenMode): TokenMap {
  return { ...(mode === "dark" ? DARK_TOKENS : LIGHT_TOKENS) };
}

export function mergeTokens(overrides: TokenMap = {}, mode: TokenMode = "light"): TokenMap {
  const merged = getThemeTokens(mode);
  for (const [rawName, rawValue] of Object.entries(overrides)) {
    const name = normalizeTokenName(rawName);
    const value = rawValue.trim();
    assertSafeTokenValue(name, value);
    merged[name] = value;
  }
  return merged;
}

export function renderTokensCss(tokens: TokenMap = DEFAULT_TOKENS, selector = ":root"): string {
  const lines = normalizedEntries(tokens).map(([name, value]) => `  ${name}: ${value};`);
  return `${selector} {\n${lines.join("\n")}\n}`;
}

/**
 * Build CSS variable output from config token overrides for the light theme.
 */
export function buildTokensCss(config: Pick<SharedConfig, "tokens">): string {
  return renderTokensCss(mergeTokens(config.tokens));
}

export interface RenderThemeCssOptions {
  selector?: string;
  darkSelector?: string;
  includeSystemDark?: boolean;
  includeReducedMotion?: boolean;
}

function indentCss(css: string, spaces = 2): string {
  const prefix = " ".repeat(spaces);
  return css
    .split("\n")
    .map((line) => `${prefix}${line}`)
    .join("\n");
}

/**
 * Build light and dark CSS variable output with a system dark rule, an
 * explicit data-theme selector, and a reduced motion fallback.
 */
export function renderThemeCss(
  config: Pick<SharedConfig, "tokens"> = { tokens: {} },
  options: RenderThemeCssOptions = {},
): string {
  const selector = options.selector ?? ":root";
  const darkSelector = options.darkSelector ?? '[data-theme="dark"]';
  const lightTokens = mergeTokens(config.tokens, "light");
  const darkTokens = mergeTokens(config.tokens, "dark");
  const blocks = [renderTokensCss(lightTokens, selector)];

  if (options.includeSystemDark ?? true) {
    const systemSelector = `${selector}:not([data-theme="light"])`;
    blocks.push(
      `@media (prefers-color-scheme: dark) {\n${indentCss(
        renderTokensCss(darkTokens, systemSelector),
      )}\n}`,
    );
  }

  blocks.push(renderTokensCss(darkTokens, darkSelector));

  if (options.includeReducedMotion ?? true) {
    blocks.push(
      `@media (prefers-reduced-motion: reduce) {\n  ${selector} {\n    --motion-duration-fast: 0ms;\n    --motion-duration-normal: 0ms;\n    --motion-duration-slow: 0ms;\n    --motion-duration-slower: 0ms;\n  }\n}`,
    );
  }

  return blocks.join("\n\n");
}

export function buildThemeCss(
  config: Pick<SharedConfig, "tokens"> = { tokens: {} },
  options: RenderThemeCssOptions = {},
): string {
  return renderThemeCss(config, options);
}

export interface HostTokenSource {
  getPropertyValue(name: string): string;
}

interface BrowserDocumentLike {
  documentElement?: unknown;
  defaultView?: {
    getComputedStyle?: (element: unknown) => HostTokenSource;
  } | null;
}

interface GlobalWithDocument {
  document?: BrowserDocumentLike;
  getComputedStyle?: (element: unknown) => HostTokenSource;
}

/**
 * Return the browser computed style source when the module runs in a page.
 * Server rendering and tests without a DOM get undefined.
 */
export function detectHostTokenSource(): HostTokenSource | undefined {
  const globalObject = globalThis as GlobalWithDocument;
  const documentValue = globalObject.document;
  const element = documentValue?.documentElement;
  if (!documentValue || !element) {
    return undefined;
  }
  const view =
    documentValue.defaultView ??
    (globalObject as { getComputedStyle?: (target: unknown) => HostTokenSource });
  const getter = view?.getComputedStyle ?? globalObject.getComputedStyle;
  if (!getter) {
    return undefined;
  }
  try {
    const style = getter.call(view, element);
    if (style && typeof style.getPropertyValue === "function") {
      return style;
    }
  } catch {
    return undefined;
  }
  return undefined;
}

function readHostToken(hostStyles: HostTokenSource, name: string): string | undefined {
  try {
    const value = hostStyles.getPropertyValue(name).trim();
    return value.length > 0 ? value : undefined;
  } catch {
    return undefined;
  }
}

export function normalizeAliasMap(aliases: TokenMap = {}): TokenMap {
  const normalized: TokenMap = {};
  for (const [rawTokenName, rawHostName] of Object.entries(aliases)) {
    normalized[normalizeTokenName(rawTokenName)] = normalizeTokenName(rawHostName);
  }
  return normalized;
}

/**
 * Return warnings for aliases whose host CSS variable has no value.
 */
export function validateTokenAliases(aliases: TokenMap, hostStyles?: HostTokenSource): string[] {
  const source = hostStyles ?? detectHostTokenSource();
  if (!source) {
    return [];
  }
  const normalized = normalizeAliasMap(aliases);
  const warnings: string[] = [];
  for (const [tokenName, hostName] of Object.entries(normalized)) {
    if (!readHostToken(source, hostName)) {
      warnings.push(`Token alias ${tokenName} -> ${hostName} has no host value.`);
    }
  }
  return warnings;
}

export interface ResolveThemeTokensOptions {
  config?: Partial<Pick<SharedConfig, "tokens" | "tokenAliases" | "tokenDiscovery">>;
  mode?: TokenMode;
  hostStyles?: HostTokenSource;
}

export interface ResolvedThemeTokens {
  mode: TokenMode;
  tokens: TokenMap;
  warnings: string[];
}

/**
 * Resolve theme tokens in this order: selected default mode, host CSS variable
 * discovery through aliases or matching name, then explicit config overrides.
 * Missing aliases warn and fall back to the default value.
 */
export function resolveThemeTokens(options: ResolveThemeTokensOptions = {}): ResolvedThemeTokens {
  const mode = options.mode ?? "light";
  const tokens = getThemeTokens(mode);
  const warnings: string[] = [];
  const aliases = normalizeAliasMap(options.config?.tokenAliases ?? {});
  const discoveryEnabled = options.config?.tokenDiscovery?.enabled ?? true;

  if (discoveryEnabled) {
    const hostStyles = options.hostStyles ?? detectHostTokenSource();
    if (hostStyles) {
      for (const tokenName of Object.keys(tokens)) {
        if (aliases[tokenName]) {
          continue;
        }
        const hostValue = readHostToken(hostStyles, tokenName);
        if (hostValue) {
          tokens[tokenName] = hostValue;
        }
      }
      for (const [tokenName, hostName] of Object.entries(aliases)) {
        const hostValue = readHostToken(hostStyles, hostName);
        if (hostValue) {
          tokens[tokenName] = hostValue;
        } else {
          const fallback = tokenName in tokens ? "Using the default." : "Ignoring the alias.";
          warnings.push(`Token alias ${tokenName} -> ${hostName} has no host value. ${fallback}`);
        }
      }
    }
  }

  for (const [rawName, rawValue] of Object.entries(options.config?.tokens ?? {})) {
    const name = normalizeTokenName(rawName);
    const value = rawValue.trim();
    assertSafeTokenValue(name, value);
    tokens[name] = value;
  }

  return { mode, tokens, warnings };
}

export interface TailwindPreset {
  theme: {
    extend: {
      colors: Record<string, string>;
      spacing: Record<string, string>;
      borderRadius: Record<string, string>;
      fontFamily: Record<string, string | string[]>;
      fontSize: Record<string, string>;
      boxShadow: Record<string, string>;
    };
  };
}

/**
 * Tailwind v3 preset. It maps semantic names to CSS variables so host token
 * overrides change values without changing class names.
 */
export function createTailwindPreset(
  config: Pick<SharedConfig, "tokens"> = { tokens: {} },
): TailwindPreset {
  mergeTokens(config.tokens);
  const color = (name: string): string => `var(--color-${name})`;
  return {
    theme: {
      extend: {
        colors: {
          primary: color("primary"),
          secondary: color("secondary"),
          background: color("background"),
          surface: color("surface"),
          "text-primary": color("text-primary"),
          "text-muted": color("text-muted"),
          border: color("border"),
          focus: color("focus"),
          danger: color("danger"),
          success: color("success"),
          warning: color("warning"),
          "text-on-primary": color("text-on-primary"),
          "text-on-secondary": color("text-on-secondary"),
          "text-on-danger": color("text-on-danger"),
          "text-on-success": color("text-on-success"),
          "text-on-warning": color("text-on-warning"),
        },
        spacing: {
          1: "var(--spacing-1)",
          2: "var(--spacing-2)",
          3: "var(--spacing-3)",
          4: "var(--spacing-4)",
          6: "var(--spacing-6)",
          8: "var(--spacing-8)",
          12: "var(--spacing-12)",
          16: "var(--spacing-16)",
        },
        borderRadius: {
          sm: "var(--radius-sm)",
          md: "var(--radius-md)",
          lg: "var(--radius-lg)",
          full: "var(--radius-full)",
        },
        fontFamily: {
          sans: ["var(--font-sans)"],
          mono: ["var(--font-mono)"],
        },
        fontSize: {
          xs: "var(--text-xs)",
          sm: "var(--text-sm)",
          base: "var(--text-base)",
          lg: "var(--text-lg)",
          xl: "var(--text-xl)",
          "2xl": "var(--text-2xl)",
          "3xl": "var(--text-3xl)",
          "4xl": "var(--text-4xl)",
        },
        boxShadow: {
          sm: "var(--elevation-1)",
          md: "var(--elevation-2)",
          lg: "var(--elevation-3)",
        },
      },
    },
  };
}

export const tailwindPreset = createTailwindPreset();

/**
 * Build a Tailwind v4 @theme block from module token values.
 */
export function renderTailwindThemeCss(tokens: TokenMap = DEFAULT_TOKENS): string {
  const lines = normalizedEntries(tokens).map(([name, value]) => `  ${name}: ${value};`);
  return `@theme {\n${lines.join("\n")}\n}\n`;
}

export function buildTailwindThemeCss(
  config: Pick<SharedConfig, "tokens"> = { tokens: {} },
): string {
  return renderTailwindThemeCss(mergeTokens(config.tokens));
}

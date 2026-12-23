import type { SharedConfig } from "../config/schema.js";

export type TokenMap = Record<string, string>;

/**
 * Neutral default tokens. Names follow the project design system document.
 */
export const DEFAULT_TOKENS: Readonly<TokenMap> = Object.freeze({
  "--color-primary": "#2563eb",
  "--color-secondary": "#4f46e5",
  "--color-background": "#f8fafc",
  "--color-surface": "#ffffff",
  "--color-text-primary": "#0f172a",
  "--color-text-muted": "#64748b",
  "--color-danger": "#dc2626",
  "--color-success": "#16a34a",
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
  "--font-sans": "ui-sans-serif, system-ui, sans-serif",
});

function normalizeTokenName(name: string): string {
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

export function mergeTokens(overrides: TokenMap = {}): TokenMap {
  const merged: TokenMap = { ...DEFAULT_TOKENS };
  for (const [rawName, rawValue] of Object.entries(overrides)) {
    const name = normalizeTokenName(rawName);
    const value = rawValue.trim();
    assertSafeTokenValue(name, value);
    merged[name] = value;
  }
  return merged;
}

export function renderTokensCss(tokens: TokenMap = DEFAULT_TOKENS, selector = ":root"): string {
  const entries = Object.entries(tokens)
    .map(([rawName, rawValue]) => {
      const name = normalizeTokenName(rawName);
      const value = rawValue.trim();
      assertSafeTokenValue(name, value);
      return [name, value] as const;
    })
    .sort(([left], [right]) => left.localeCompare(right));

  const lines = entries.map(([name, value]) => `  ${name}: ${value};`);
  return `${selector} {\n${lines.join("\n")}\n}`;
}

/**
 * Build CSS variable output from config token overrides.
 */
export function buildTokensCss(config: Pick<SharedConfig, "tokens">): string {
  return renderTokensCss(mergeTokens(config.tokens));
}

export interface TailwindPreset {
  theme: {
    extend: {
      colors: Record<string, string>;
      spacing: Record<string, string>;
      borderRadius: Record<string, string>;
      fontFamily: Record<string, string | string[]>;
    };
  };
}

/**
 * Tailwind preset maps semantic names to CSS variables.
 * Host token overrides change the variable values, not the class names.
 */
export function createTailwindPreset(
  config: Pick<SharedConfig, "tokens"> = { tokens: {} },
): TailwindPreset {
  const tokens = mergeTokens(config.tokens);
  const color = (name: string): string => {
    const tokenName = `--color-${name}`;
    return `var(${tokenName})`;
  };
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
          danger: color("danger"),
          success: color("success"),
        },
        spacing: {
          1: tokens["--spacing-1"] ? `var(--spacing-1)` : "4px",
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
        },
        fontFamily: {
          sans: ["var(--font-sans)"],
        },
      },
    },
  };
}

export const tailwindPreset = createTailwindPreset();

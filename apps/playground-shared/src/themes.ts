import {
  DARK_TOKENS,
  LIGHT_TOKENS,
  normalizeAliasMap,
  renderThemeCss,
  resolveThemeTokens,
  type TokenMap,
  type TokenMode,
} from "@sd-supermodules/shared";

export type PlaygroundThemeId = "default" | "host-a" | "host-b";

export interface PlaygroundHostTheme {
  readonly id: PlaygroundThemeId;
  readonly name: string;
  readonly description: string;
  readonly aliases: TokenMap;
  readonly light: TokenMap;
  readonly dark: TokenMap;
}

/**
 * Fake Host A theme. Host variable names use a warm canvas and ink palette.
 * Aliases connect module tokens to host variables for runtime discovery.
 */
const HOST_A_ALIASES: TokenMap = Object.freeze(
  normalizeAliasMap({
    "--color-primary": "--color-primary",
    "--color-surface": "--color-surface",
    "--color-background": "--color-canvas",
    "--color-text-primary": "--color-ink",
    "--color-text-muted": "--color-muted",
    "--color-border": "--color-line",
  }),
);

const HOST_A_LIGHT: TokenMap = Object.freeze({
  "--color-primary": "#0f6b5c",
  "--color-surface": "#fffdf8",
  "--color-canvas": "#f4efe4",
  "--color-ink": "#1c1917",
  "--color-muted": "#57534e",
  "--color-line": "#a8a29e",
});

const HOST_A_DARK: TokenMap = Object.freeze({
  "--color-primary": "#5eead4",
  "--color-surface": "#1f1a17",
  "--color-canvas": "#14110f",
  "--color-ink": "#f5f5f4",
  "--color-muted": "#d6d3d1",
  "--color-line": "#78716c",
});

/**
 * Fake Host B theme. Host variable names use accent, panel, and background.
 * Aliases connect module tokens to host variables for runtime discovery.
 */
const HOST_B_ALIASES: TokenMap = Object.freeze(
  normalizeAliasMap({
    "--color-primary": "--color-accent",
    "--color-surface": "--color-panel",
    "--color-background": "--color-bg",
    "--color-text-primary": "--color-fg",
    "--color-text-muted": "--color-subtle",
    "--color-border": "--color-stroke",
  }),
);

const HOST_B_LIGHT: TokenMap = Object.freeze({
  "--color-accent": "#7c3aed",
  "--color-panel": "#ffffff",
  "--color-bg": "#f5f3ff",
  "--color-fg": "#1e1b4b",
  "--color-subtle": "#4c1d95",
  "--color-stroke": "#8b5cf6",
});

const HOST_B_DARK: TokenMap = Object.freeze({
  "--color-accent": "#c4b5fd",
  "--color-panel": "#1e1b4b",
  "--color-bg": "#0f0d24",
  "--color-fg": "#f5f3ff",
  "--color-subtle": "#ddd6fe",
  "--color-stroke": "#a78bfa",
});

export const DEFAULT_PLAYGROUND_THEME: PlaygroundHostTheme = Object.freeze({
  id: "default",
  name: "Default module theme",
  description: "Uses the default shared tokens with no host aliases.",
  aliases: Object.freeze({}),
  light: LIGHT_TOKENS,
  dark: DARK_TOKENS,
});

export const HOST_A_THEME: PlaygroundHostTheme = Object.freeze({
  id: "host-a",
  name: "Host A",
  description: "Warm canvas and ink host theme with aliased variables.",
  aliases: HOST_A_ALIASES,
  light: HOST_A_LIGHT,
  dark: HOST_A_DARK,
});

export const HOST_B_THEME: PlaygroundHostTheme = Object.freeze({
  id: "host-b",
  name: "Host B",
  description: "Violet accent host theme with aliased variables.",
  aliases: HOST_B_ALIASES,
  light: HOST_B_LIGHT,
  dark: HOST_B_DARK,
});

export const PLAYGROUND_THEMES: readonly PlaygroundHostTheme[] = Object.freeze([
  DEFAULT_PLAYGROUND_THEME,
  HOST_A_THEME,
  HOST_B_THEME,
]);

export function getPlaygroundTheme(id: PlaygroundThemeId): PlaygroundHostTheme {
  const theme = PLAYGROUND_THEMES.find((item) => item.id === id);
  if (!theme) {
    throw new Error(`Unknown playground theme: ${id}`);
  }
  return theme;
}

export function hostThemeValues(theme: PlaygroundHostTheme, mode: TokenMode): TokenMap {
  return { ...(mode === "dark" ? theme.dark : theme.light) };
}

export function renderHostThemeCss(theme: PlaygroundHostTheme): string {
  const light = Object.entries(theme.light)
    .map(([name, value]) => `  ${name}: ${value};`)
    .join("\n");
  const dark = Object.entries(theme.dark)
    .map(([name, value]) => `  ${name}: ${value};`)
    .join("\n");
  return `:root[data-playground-theme="${theme.id}"] {\n${light}\n}\n\n:root[data-playground-theme="${theme.id}"][data-theme="dark"] {\n${dark}\n}`;
}

/**
 * Resolve module tokens from a fake host theme without a DOM. This uses the
 * shared alias and discovery rules with an in-memory host style source.
 */
export function resolvePlaygroundTheme(
  theme: PlaygroundHostTheme,
  mode: TokenMode,
): ReturnType<typeof resolveThemeTokens> {
  const values = hostThemeValues(theme, mode);
  return resolveThemeTokens({
    mode,
    config: { tokenAliases: theme.aliases, tokenDiscovery: { enabled: true } },
    hostStyles: {
      getPropertyValue(name: string): string {
        return values[name] ?? "";
      },
    },
  });
}

export function renderPlaygroundThemeCss(theme: PlaygroundHostTheme): string {
  return renderThemeCss({ tokens: {} }, { selector: `:root[data-playground-theme="${theme.id}"]` });
}

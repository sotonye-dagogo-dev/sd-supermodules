# Default Theme

The module default theme is a fallback. The host design system is the source of truth. Hosts override tokens through config, CSS variables, or aliases.

## Design choice

The palette uses the SaaS general recipe from the ai-system design pack as a starting point. It keeps the existing project primary blue and pairs it with calm slate surfaces. Light mode uses a pale slate background and white surfaces. Dark mode uses a deep navy background and raised slate surfaces.

The theme has two modes with the same token names. Components do not change class names when the mode changes. The default CSS output includes `:root`, a system dark media query, an explicit `[data-theme="dark"]` block, and a reduced motion rule.

## Token scales

| Scale     | Tokens                                                                                                                                                                                                                                                           |
| --------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Color     | `--color-primary`, `--color-secondary`, `--color-background`, `--color-surface`, `--color-text-primary`, `--color-text-muted`, `--color-border`, `--color-focus`, `--color-danger`, `--color-success`, `--color-warning`, and the five `--color-text-on-*` pairs |
| Spacing   | `--spacing-1` to `--spacing-16` on a 4px base                                                                                                                                                                                                                    |
| Radius    | `--radius-sm`, `--radius-md`, `--radius-lg`, `--radius-full`                                                                                                                                                                                                     |
| Type      | `--font-sans`, `--font-mono`, `--text-xs` to `--text-4xl`, line heights, weights, and tracking                                                                                                                                                                   |
| Motion    | `--motion-duration-fast` to `--motion-duration-slower` and three easing tokens                                                                                                                                                                                   |
| Elevation | `--elevation-0` to `--elevation-3`                                                                                                                                                                                                                               |

## Mode values

| Token                  | Light     | Dark      |
| ---------------------- | --------- | --------- |
| `--color-primary`      | `#2563eb` | `#60a5fa` |
| `--color-secondary`    | `#4f46e5` | `#a5b4fc` |
| `--color-background`   | `#f8fafc` | `#0b1120` |
| `--color-surface`      | `#ffffff` | `#111827` |
| `--color-text-primary` | `#0f172a` | `#f8fafc` |
| `--color-text-muted`   | `#475569` | `#cbd5e1` |
| `--color-border`       | `#7c8ca3` | `#64748b` |
| `--color-focus`        | `#1d4ed8` | `#93c5fd` |
| `--color-danger`       | `#b91c1c` | `#f87171` |
| `--color-success`      | `#166534` | `#4ade80` |
| `--color-warning`      | `#92400e` | `#fbbf24` |

The text-on-color tokens are white in light mode and the dark background color in dark mode. Each pair passes WCAG AA.

## Contrast results

These values come from the relative luminance formula in `ai-system/protocols/ui-quality-gate.md`. The test suite checks each pair on every run.

| Mode  | Pair                       | Colors                 | Ratio   |
| ----- | -------------------------- | ---------------------- | ------- |
| Light | Text primary on background | `#0f172a` on `#f8fafc` | 17.06:1 |
| Light | Text primary on surface    | `#0f172a` on `#ffffff` | 17.85:1 |
| Light | Text muted on background   | `#475569` on `#f8fafc` | 7.24:1  |
| Light | Text muted on surface      | `#475569` on `#ffffff` | 7.58:1  |
| Light | Primary on background      | `#2563eb` on `#f8fafc` | 4.94:1  |
| Light | Danger on background       | `#b91c1c` on `#f8fafc` | 6.18:1  |
| Light | Success on background      | `#166534` on `#f8fafc` | 6.81:1  |
| Light | Warning on background      | `#92400e` on `#f8fafc` | 6.78:1  |
| Light | Text on primary            | `#ffffff` on `#2563eb` | 5.17:1  |
| Light | Text on secondary          | `#ffffff` on `#4f46e5` | 6.29:1  |
| Light | Text on danger             | `#ffffff` on `#b91c1c` | 6.47:1  |
| Light | Text on success            | `#ffffff` on `#166534` | 7.13:1  |
| Light | Text on warning            | `#ffffff` on `#92400e` | 7.09:1  |
| Light | Focus ring on surface      | `#1d4ed8` on `#ffffff` | 6.70:1  |
| Light | Border on surface          | `#7c8ca3` on `#ffffff` | 3.42:1  |
| Dark  | Text primary on background | `#f8fafc` on `#0b1120` | 18.00:1 |
| Dark  | Text primary on surface    | `#f8fafc` on `#111827` | 16.96:1 |
| Dark  | Text muted on background   | `#cbd5e1` on `#0b1120` | 12.68:1 |
| Dark  | Text muted on surface      | `#cbd5e1` on `#111827` | 11.95:1 |
| Dark  | Primary on background      | `#60a5fa` on `#0b1120` | 7.41:1  |
| Dark  | Danger on background       | `#f87171` on `#0b1120` | 6.81:1  |
| Dark  | Success on background      | `#4ade80` on `#0b1120` | 10.81:1 |
| Dark  | Warning on background      | `#fbbf24` on `#0b1120` | 11.28:1 |
| Dark  | Text on primary            | `#0b1120` on `#60a5fa` | 7.41:1  |
| Dark  | Text on secondary          | `#0b1120` on `#a5b4fc` | 9.45:1  |
| Dark  | Text on danger             | `#0b1120` on `#f87171` | 6.81:1  |
| Dark  | Text on success            | `#0b1120` on `#4ade80` | 10.81:1 |
| Dark  | Text on warning            | `#0b1120` on `#fbbf24` | 11.28:1 |
| Dark  | Focus ring on surface      | `#93c5fd` on `#111827` | 9.84:1  |
| Dark  | Border on surface          | `#64748b` on `#111827` | 3.73:1  |

## Host aliases and discovery

Hosts can map module tokens to host CSS variables with `tokenAliases`. For example, `--color-primary` can map to `--color-accent`. Runtime discovery reads host CSS variables in the browser. It uses the alias target when one exists and the matching module token name when no alias exists. A missing alias target adds a warning and keeps the default value. Explicit config `tokens` override discovery values.

## UI quality gate

Mode: static. The runner has no browser tool. Scope: token definitions, generated CSS, and theme documentation.

| Check                 | Status                                                  | Notes                                                                                                                                                          |
| --------------------- | ------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Contrast math         | passed                                                  | Every text pair is at least 4.5:1. Focus and border pairs are at least 3:1.                                                                                    |
| Token use             | passed                                                  | Raw color values appear only in token definitions and the `@theme` token block. No hardcoded font-family, spacing, or transition values appear outside tokens. |
| Focus order in markup | not-applicable (no markup or components in this change) | The theme provides a focus color token.                                                                                                                        |
| Reduced motion        | passed                                                  | `renderThemeCss` adds a `prefers-reduced-motion: reduce` rule that sets motion durations to `0ms`.                                                             |
| Responsive rules      | not-applicable (token scales only, no layout rules)     | No fixed widths, `100vw`, or layout grids exist in this change.                                                                                                |
| Content honesty       | passed                                                  | The theme adds no copy, metrics, or claims.                                                                                                                    |

Verdict: ship. A live pass still needs a browser.

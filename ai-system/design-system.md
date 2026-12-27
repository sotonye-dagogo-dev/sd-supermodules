# Design System

> **Metadata**
> - last-updated-by: cloud-session (execute-feature B1 to B.D)
> - last-verified-against-code: 2026-12-27
> - staleness-policy: re-verify if UI components or styling dependencies change

> **Overview:** Visual language, component patterns, and UX principles. UI components read CSS variables (design tokens). The host design system is authoritative. The module default theme is a fallback.

---

## Visual Language

### Colour Palette (Design Tokens)

The default theme has light and dark modes with the same token names. The palette starts from the SaaS general recipe in the ai-system design pack.

| Token | Light | Dark | Usage |
| --- | --- | --- | --- |
| `--color-primary` | `#2563eb` | `#60a5fa` | Buttons, links, primary calls to action |
| `--color-secondary` | `#4f46e5` | `#a5b4fc` | Accents, highlights |
| `--color-background` | `#f8fafc` | `#0b1120` | Page background |
| `--color-surface` | `#ffffff` | `#111827` | Cards, modals, containers |
| `--color-text-primary` | `#0f172a` | `#f8fafc` | Main body text |
| `--color-text-muted` | `#475569` | `#cbd5e1` | Labels, captions |
| `--color-border` | `#7c8ca3` | `#64748b` | Control boundaries and dividers |
| `--color-focus` | `#1d4ed8` | `#93c5fd` | Focus rings |
| `--color-danger` | `#b91c1c` | `#f87171` | Errors, destructive actions |
| `--color-success` | `#166534` | `#4ade80` | Confirmations, success states |
| `--color-warning` | `#92400e` | `#fbbf24` | Warnings |

Each color pair uses `--color-text-on-primary`, `--color-text-on-secondary`, `--color-text-on-danger`, `--color-text-on-success`, or `--color-text-on-warning` for text on a solid fill.

### Scale Values

- Spacing: 4px base with tokens from `--spacing-1` at 4px to `--spacing-16` at 64px.
- Radius: `--radius-sm` 4px, `--radius-md` 8px, `--radius-lg` 12px, `--radius-full` 9999px.
- Type: `--font-sans`, `--font-mono`, `--text-xs` 12px to `--text-4xl` 36px, line heights, weights, and tracking.
- Motion: `--motion-duration-fast` 150ms, `--motion-duration-normal` 250ms, `--motion-duration-slow` 350ms, `--motion-duration-slower` 450ms.
- Elevation: `--elevation-0` to `--elevation-3`.

### Contrast Results

All text pairs meet WCAG AA at 4.5:1 or more in light and dark modes. Focus rings and borders meet 3:1 or more. The full result table lives in `modules/shared/docs/default-theme.md`. Tests in `modules/shared/tests/tokens.test.ts` check each pair on every run.

### Token Source

- Default tokens are in `modules/shared/src/tokens/tokens.ts`. Status: `verified-in-code`.
- `renderThemeCss` outputs `:root`, a system dark media query, a `[data-theme="dark"]` block, and a reduced motion rule. Status: `verified-in-code`.
- Hosts override values through shared config `tokens`, `tokenAliases`, or runtime CSS variable discovery. Status: `verified-in-code`.
- The v3 Tailwind preset is `createTailwindPreset`. Status: `verified-in-code`.
- The v4 Tailwind `@theme` output is `modules/shared/styles/tailwind-v4.css` and `buildTailwindThemeCss`. Status: `verified-in-code`.
- The module default theme is a fallback. Hosts keep their own design system as the authority. Status: `owner-confirmed` from the directive set.

---

## Component Patterns

- UI components consume CSS variables so host applications can re-theme them without class changes.
- Interactive elements include clear focus rings and accessibility attributes.
- Native ad components carry a clear `Sponsored` label.
- Component styles do not repeat raw color, spacing, or font values outside the token block.
- Motion uses token durations. A `prefers-reduced-motion: reduce` rule sets motion durations to `0ms`.
- Payments checkout and wallet components live in `modules/payments/src/ui/` and styles in `modules/payments/styles/payments.css`. They use shared token variables only. Status: `verified-in-code`.
- The payments UI static gate passed contrast math, token use, focus order, reduced motion, and responsive rules. A live browser pass remains open. Status: `verified-in-code`.
- Ads native renderers live in `modules/ads/src/ui/` and admin pages in `modules/ads/src/admin/ui/` with styles in `modules/ads/styles/ads.css`. They use shared token variables only, reserve slot space in every state, and show the configurable `Sponsored` label. Status: `verified-in-code`.
- The ads UI static gate passed contrast math, token use, focus-visible rules, reduced motion, and responsive rules. Its spec is `modules/ads/docs/ui-spec.md`. A live browser pass remains open. Status: `verified-in-code`.

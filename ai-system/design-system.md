# Design System

> **Metadata**
> - last-updated-by: cloud-session (corrective directive)
> - last-verified-against-code: 2026-12-23
> - staleness-policy: re-verify if UI components or styling dependencies change

> **Overview:** Visual language, component patterns, and UX principles. UI components read CSS variables (design tokens). The current token set is neutral until the owner supplies the source design system.

---

## Visual Language

### Colour Palette (Design Tokens)

| Token | Value | Usage |
|-------|-------|-------|
| `--color-primary` | `#2563eb` | Buttons, links, primary CTAs |
| `--color-secondary` | `#4f46e5` | Accents, highlights |
| `--color-background` | `#f8fafc` | Page background |
| `--color-surface` | `#ffffff` | Cards, modals, containers |
| `--color-text-primary` | `#0f172a` | Main body text |
| `--color-text-muted` | `#64748b` | Labels, captions |
| `--color-danger` | `#dc2626` | Errors, destructive actions |
| `--color-success` | `#16a34a` | Confirmations, success states |

### Spacing Scale
4px base unit: 4px, 8px, 12px, 16px, 24px, 32px, 48px, 64px.

### Token Source
- Default tokens are in `modules/shared/src/tokens/tokens.ts`. Status: `verified-in-code`.
- Hosts override values through shared config `tokens`. Status: `verified-in-code`.
- The Tailwind preset maps semantic names to CSS variables. Status: `verified-in-code`.
- The owner design system source is unknown. Open question 1 in `analysis/open-questions.md`.

---

## Component Patterns

- UI components consume CSS variables so host applications can re-theme them without class changes.
- Interactive elements include clear focus rings and accessibility attributes.
- Native ad components carry a clear `Sponsored` label.

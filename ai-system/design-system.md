# Design System

> **Metadata**
> - last-updated-by: bootstrap-project.md
> - last-verified-against-code: 2026-12-21
> - staleness-policy: re-verify if UI components or styling dependencies change

> **Overview:** Visual language, component patterns, and UX principles. UI components read CSS variables (design tokens).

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

---

## Component Patterns

- UI components consume CSS variables so host applications can re-theme them effortlessly.
- Interactive elements include clear focus rings and accessibility attributes.

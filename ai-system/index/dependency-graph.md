# Dependency Graph

> **Metadata**
> - last-updated-by: bootstrap-project.md
> - last-verified-against-code: 2026-12-21
> - staleness-policy: auto-regenerable

> **Overview:** Maps how modules depend on each other.

---

## Module Dependency Map

```
Host Project
  → Module Adapters (Next.js / Angular / HTTP API)
      → Module Cores (Ads / Data Kit / Payments)
          → Shared Base (Config, Tokens, Events, Ledger)
              → Host Storage & External Providers
```

## External Dependencies
- `turbo`: Monorepo build and task runner (^1.10.0)
- `typescript`: Type checking (^5.0.0)

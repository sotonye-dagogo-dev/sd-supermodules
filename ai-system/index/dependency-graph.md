# Dependency Graph

> **Metadata**
> - last-updated-by: cloud-session (execute-feature C1 to C.D, sync-context, and update-ai-system)
> - last-verified-against-code: 2026-12-27
> - staleness-policy: auto-regenerable

> **Overview:** Maps how modules depend on each other.

---

## Module Dependency Map

```
Host Project
  → Module Adapters (Next.js / Angular / HTTP API / CDN script)
      → Module Cores (Ads / Data Kit / Payments)
          → Shared Base (Config, Tokens, Events, Ledger, Providers, Storage)
              → Host Storage & External Providers
```

## Package Dependencies

| Package | Depends on |
| --- | --- |
| `@sd-supermodules/shared` | none |
| `@sd-supermodules/ads` | `@sd-supermodules/shared`, `react`, `react-dom` |
| `@sd-supermodules/payments` | `@sd-supermodules/shared`, `react`, `react-dom` |
| `@sd-supermodules/data-kit-client` | `@sd-supermodules/shared`; generated from local `openapi.json` by `scripts/generate-client.mjs` with root Prettier dev dependency |
| `sd-supermodules-data-kit` (Python) | no runtime dependencies in v1 core; optional Polars for Parquet, DuckDB and pandas for benchmarks, and pandas export only |

## External Dependencies

- `turbo`: monorepo build and task runner (2.11.17).
- `typescript`: type checking (5.9.3).
- `eslint`: lint (9.39.5).
- `prettier`: format (3.10.3).
- `vitest`: TypeScript tests (3.2.7).
- `react` and `react-dom`: payments and ads UI components and server render tests (19.3.1). `@types/react` and `@types/react-dom` are dev dependencies.
- `@changesets/cli`: versioning (2.31.1).
- `ruff`: Python lint and format (0.17.8).
- `pytest`: Python tests (9.2.0).
- `actionlint`: workflow lint (downloaded on demand by `scripts/actionlint.sh`).
- `gitleaks`: secret scan (8.24.3 in CI and pre-commit; 8.30.1 was used for the local scans; not a package dependency).
- Provider HTTP calls use built-in `fetch` and `AbortController`. No provider SDK or database dependency was added.

# Dependency Graph

> **Metadata**
> - last-updated-by: cloud-session (execute-feature playground directive P1a to P.Final, sync-context, and update-ai-system)
> - last-verified-against-code: 2027-01-02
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
| `@sd-supermodules/ads` | `@sd-supermodules/shared`; optional peers `react` and `react-dom` `>=18 <20` |
| `@sd-supermodules/payments` | `@sd-supermodules/shared`, `pg`; optional peers `react` and `react-dom` `>=18 <20` |
| `@sd-supermodules/data-kit-client` | `@sd-supermodules/shared`; generated from local `openapi.json` by `scripts/generate-client.mjs` with root Prettier dev dependency |
| `sd-supermodules-data-kit` (Python) | no runtime dependencies in v1 core; optional Polars for Parquet, DuckDB and pandas for benchmarks, and pandas export only |
| `@sd-supermodules/playground-shared` | `@sd-supermodules/shared`; private workspace, never published |
| `@sd-supermodules/playground-react` | `@sd-supermodules/ads`, `@sd-supermodules/ads/ui`, `@sd-supermodules/payments/browser`, `@sd-supermodules/shared`, `@sd-supermodules/playground-shared`, `react`, `react-dom`; private workspace, Vite build |
| `@sd-supermodules/playground-cdn` | `@sd-supermodules/ads` build artifact and `@sd-supermodules/playground-shared` data at build time; private workspace, plain JavaScript app |
| `@sd-supermodules/playground-tests` | Playwright and axe against built static apps; private workspace, never published |

## External Dependencies

- `turbo`: monorepo build and task runner (2.11.17).
- `typescript`: type checking (5.9.3).
- `eslint`: lint (9.39.5).
- `prettier`: format (3.10.3).
- `vitest` and `@vitest/coverage-v8`: TypeScript tests (5.1.2).
- `react` and `react-dom`: optional peer dependencies `>=18 <20` for payments and ads UI components; React 19.3.1 and `@types/react` and `@types/react-dom` stay dev dependencies for builds and render tests.
- `@changesets/cli`: versioning (2.31.1).
- `ruff`: Python lint and format (0.17.8).
- `pytest`: Python tests (9.2.0).
- `actionlint`: workflow lint (downloaded on demand by `scripts/actionlint.sh`).
- `gitleaks`: secret scan (8.24.3 in CI, pre-commit, and local scans; not a package dependency).
- Provider HTTP calls use built-in `fetch` and `AbortController`. No provider SDK was added. `pg` and `@types/pg` are the only database dependencies, used by the Postgres reference adapter.
- `vite` and `@vitejs/plugin-react`: React playground build and preview dev dependencies.
- `@playwright/test` and `@axe-core/playwright`: browser and accessibility test dev dependencies.
- Private `apps/*` packages are ignored by Changesets and skipped by `scripts/release-dry-run.mjs`. No app package is published.

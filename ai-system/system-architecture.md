# System Architecture

> **Metadata**
> - last-updated-by: cloud-session (execute-feature playground directive P1a to P.Final, sync-context, and update-ai-system)
> - last-verified-against-code: 2027-01-02
> - staleness-policy: re-verify before trusting if any architecture-affecting commits have been made since last-verified-against-code

> **Overview:** How the system is structured - layers, modules, data flow, and configuration. Agents designing or changing structure must read this first.

---

## Architecture Diagram

```
Host Project (Next.js / Angular / Python / etc.)
        ↓
   Module Adapter (Stack-specific wrapper)
        ↓
   Module Core (Pure business logic, zero framework/UI dependencies)
        ↓
   Shared Base (Config schema, tokens, ledger contract, events, storage interfaces)
        ↓
   Host-supplied Storage & External Providers (Paystack, AdSense, DuckDB)
```

---

## Module Breakdown

| Module | Responsibility | Key Files | Dependencies |
|--------|---------------|-----------|--------------|
| ads | Multi-source ad slots, fill engine, house, AdSense, Ad Manager, and fake providers, consent gate, targeting, frequency caps, tracking, HTTP and Next.js adapters, CDN script, storage, native UI, and admin pages | `modules/ads/PRD.md`, `modules/ads/src/`, `modules/ads/migrations/`, `modules/ads/docs/` | shared, React for UI |
| data-kit | Deterministic file loaders, profiler, pipeline, chart specs, rule-based commentary, CSV, Excel, and HTML exports, CLI, HTTP API with optional bearer auth and opt-in CORS, OpenAPI, and generated TypeScript client. No AI, network call, or owned database in v1. | `modules/data-kit/PRD.md`, `modules/data-kit/core-py/`, `modules/data-kit/src/`, `modules/data-kit/docs/`, `modules/data-kit/samples/` | shared for TypeScript config; optional Polars, DuckDB, pandas engines |
| payments | Provider-neutral payments, Paystack and test-mode Monnify adapters, webhook pipeline, double-entry ledger, wallets, holds, escrow, fees, reconciliation, checkout, HTTP and Next.js adapters, and React UI | `modules/payments/PRD.md`, `modules/payments/src/`, `modules/payments/migrations/`, `modules/payments/docs/` | shared, React for UI |
| shared | Config, design tokens, event/ledger contracts, provider interface, storage interfaces, secret rules, contract harness | `modules/shared/README.md`, `modules/shared/src/`, `modules/shared/styles/tailwind-v4.css` | none |
| playground | Private static browser apps for UI acceptance tests: shared scenarios and fake themes, React app, plain CDN app, Playwright and axe suite | `apps/playground-shared/`, `apps/playground-react/`, `apps/playground-cdn/`, `apps/playground-tests/`, `docs/playground.md` | shared, ads, payments, React, Vite, Playwright, axe |

---

## Data Flow

### Standard Request Flow

Host application imports a module adapter, passes config and storage, invokes module functions, and renders UI components with shared design tokens.

### Provider and Storage Flow

Host project supplies server settings through the branded server config object. Modules never store secrets and never hold customer funds. Provider adapters use one interface. The Paystack adapter supports initialize, verify, transfer, and raw-body webhook checks. The Monnify adapter supports initialize, verify, and raw-body webhook checks in test mode only. Storage adapters use repository interfaces. Hosts run the reference migrations. Webhooks pass through signature checks, replay protection, and reconciliation. The payments money module keeps all amounts as integer minor units. It rejects floats, negatives, and unknown currencies. NGN is the default currency.

The payments core also provides `LedgerService` and wallet operations, holds and escrow, configured fee and commission rules, the `BankTransferService` proof state machine, `reconcilePayments`, and `CheckoutService`. Framework-neutral handlers live in `modules/payments/src/http.ts` and the Next.js `Request` and `Response` adapter lives in `modules/payments/src/adapters/next.ts` with no Next.js package import. Checkout and wallet UI components live in `modules/payments/src/ui/` and read shared token CSS from `modules/payments/styles/payments.css`. Reference payments migrations live in `modules/payments/migrations/` for SQL and Prisma, with a Drizzle note in `modules/payments/docs/migrations.md`. No custody moves into the kit.

The payments package also exposes `@sd-supermodules/payments/browser` for browser apps. It exports money, ledger, wallet, escrow, checkout, bank transfer, reconciliation, UI, and the memory storage adapter. Browser-facing services use `sha256Hex` and `randomUUID` from `browser-runtime.ts`. Signature checks, provider adapters, webhooks, and contract code keep `node:crypto`. The Postgres adapter keeps `pg`. The main `.` entry stays backward compatible.

The playground layer has four private `apps/*` workspaces. `playground-shared` holds scenarios, a JSON Schema and local validator, Host A and B themes, sample data, and the checklist generator. `playground-react` runs ads, payments, and theming with fake local providers, in-memory storage, and module UI components. `playground-cdn` loads the built `modules/ads/dist/cdn/sd-ads-cdn.js` file with a same-origin fetch shim and three static pages. `playground-tests` runs Playwright and axe at 375 x 812 and 1280 x 800, blocks outside-origin requests, and prints an honest skip list when no browser exists. The apps have no backend, no secrets, and no real provider script. Private app packages are ignored by Changesets and skipped by the release dry run.

The ads core provides the slot contract from `modules/ads/schemas/ad-slot.schema.json`, the fill engine in `modules/ads/src/fill.ts`, house, AdSense, Ad Manager, and fake providers under `modules/ads/src/providers/`, the consent gate in `modules/ads/src/consent.ts`, targeting and frequency caps, viewability and click tracking in `modules/ads/src/tracking.ts`, and ad storage in `modules/ads/src/repositories.ts`. It never edits network ad code and checks consent before any third-party script loads. Framework-neutral handlers live in `modules/ads/src/http.ts`, the Next.js `Request` and `Response` adapter lives in `modules/ads/src/adapters/next.ts` with no Next.js package import, and the CDN script is in `modules/ads/src/cdn.ts`. Native renderers live in `modules/ads/src/ui/` and admin pages in `modules/ads/src/admin/ui/` with shared token CSS in `modules/ads/styles/ads.css`. Reference ads migrations live in `modules/ads/migrations/` for SQL and Prisma. The module owns no database and no advertiser flow. The self-serve flow is v2.

The data kit core lives in `modules/data-kit/core-py/src/sd_data_kit/`. `engine.py` is the internal engine boundary. Polars is the default for in-memory work when installed, DuckDB handles large files and SQL, pandas is export only, and the pure Python engine is the fallback. Optional engines load lazily and raise `engine_unavailable` when missing. `loaders.py` streams CSV, JSON, and JSONL, reads Excel with the standard library, and reads Parquet through optional Polars. `profile.py`, `pipeline.py`, `charts.py`, `commentary.py`, and `export.py` provide the deterministic v1 core. Commentary uses JSON data templates in `templates/commentary_en.json` and makes no AI, RAG, or network call. HTML reports use inline SVG charts and host token variables. `api.py` uses the standard-library `ThreadingHTTPServer` with upload limits, file checks, a row scope hook, and an optional bounded memory store that is off by default. OpenAPI is generated from the route table into `modules/data-kit/openapi.json`, and `modules/data-kit/src/generated.ts` is generated from that document. The kit owns no database and writes no API upload to disk.

### CI and Release Flow

The workflows in `.github/workflows/` run Node and Python jobs, contract tests, secret scan, workflow lint, and the writing check. A staged `ci/ci.yml` adds the Postgres 16 integration service, the audit step, Playwright browser install, and `npm run test:playground`. The owner copies it into `.github/workflows/` and removes `ci/` because agents cannot edit `.github/workflows/`. Release runs Changesets in dry-run mode until the owner enables publish. Private `apps/*` packages are ignored and skipped by `scripts/release-dry-run.mjs`. The repository has the Cloudflare Pages build commands and static header files ready; the owner connects the two Pages projects.

---

## Configuration Points

| Config Key | Purpose | Location | Default |
|-----------|---------|----------|---------|
| `currency` | Default ISO currency code | shared config | `NGN` |
| `locale` | Default locale | shared config | `en-NG` |
| `tokens` | Host token overrides | shared config | light theme values applied by mode |
| `tokenAliases` | Map module token names to host CSS variables | shared config | empty |
| `tokenDiscovery` | Read host CSS variables at runtime and fall back to defaults | shared config | `{ enabled: true }` |
| `pagination.defaultPageSize` | Default page size | shared config | 25 |
| `payments.defaultProvider` | Default payment provider | shared config | `paystack` |
| `payments.providerModes` | Test or live mode per provider | shared config | test mode for `paystack` and `monnify` |
| `payments.currencies` | Enabled payment currencies | shared config | `["NGN"]` |
| `payments.bankTransferFallbackEnabled` | Bank transfer proof fallback switch | shared config | true |
| `payments.feeRules` | Fixed or basis-point fee rules in integer units | shared config | empty |
| `payments.commissionBps` | Marketplace commission in basis points | shared config | 0 |
| `payments.wallet.allowOverdraft` | Allow wallet overdraft up to the configured limit | shared config | false |
| `payments.wallet.maxOverdraftMinor` | Maximum overdraft in integer minor units | shared config | 0 |
| `ads.sourceOrder` | Ad provider fill order | shared config | `["house"]` |
| `ads.fillTimeoutMs` | Per-source fill timeout | shared config | 2000 |
| `ads.label` | Native ad label | shared config | `Sponsored` |
| `ads.consent` | Consent cookie name and category | shared config | `cookieConsent`, `ads` |
| `ads.tracking` | Viewability and batching settings | shared config | 50 percent, 1000 ms |
| `ads.frequencyCaps` | Viewer and session caps | shared config | empty |
| `ads.fallback` | House fallback and ad-block fallback switch | shared config | enabled |
| `ads.networkPolicy` | Network policy settings | shared config | empty |
| `ads.slotMappings` | Map host slot ids to network unit ids | shared config | empty |
| `providers` | Server provider settings and secrets | server config only | empty |
| `features` | Feature switches | shared config | empty |

The shared tokens and config code lives in `modules/shared/src/tokens/tokens.ts`, `modules/shared/src/config/schema.ts`, and `modules/shared/src/config/loader.ts`. The token layer provides light and dark default themes, token resolution with aliases and runtime host discovery, a Tailwind v3 preset, and Tailwind v4 `@theme` CSS output that ships through the package `files` and export map. The default theme notes and contrast results live in `modules/shared/docs/default-theme.md`. Server-only database config is stripped from public config. Storage interfaces and contracts include `withTransaction`; the Postgres reference adapter lives in `modules/payments/src/adapters/postgres/`. Shared, payments, and ads reference migrations align tables and columns, and `modules/shared/docs/migrations.md` records trigger and overdraft guidance.

The data kit reads settings from Python arguments, request bodies, `ApiConfig`, `LoadLimits`, and shared host config. The HTTP API reads one optional bearer token from `SD_DATA_KIT_TOKEN`; other core settings read no environment variables. Source credentials stay in host server config. The API defaults to a 5 MB upload cap, accepted CSV, JSON, JSONL, NDJSON, XLSX, and Parquet extensions, storage off, loopback binding, no bearer token for local use, no CORS headers, and a row scope hook supplied by the host. A non-loopback bind without a token refuses to start unless `--insecure` is passed. The generated TypeScript client defaults to `http://localhost:8000` and accepts an injected fetch function.

---

## Tech Stack

| Layer | Technology | Version |
|-------|-----------|---------|
| Monorepo Manager | Turbo | 2.11.17 |
| Language | TypeScript | 5.9.3 |
| Runtime | Node.js | 24.24.0, engines >=20 |
| Package Manager | npm | 11.21.3 |
| Python Core | Python | 3.14.4, requires >=3.11 |
| Testing | Vitest, pytest | 3.2.7, 9.2.0 |
| Lint and Format | ESLint, Prettier, Ruff | 9.39.5, 3.10.3, 0.17.8 |
| Release | Changesets | 2.31.1 |

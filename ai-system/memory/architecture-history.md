# Architecture History

> **Metadata**
> - last-updated-by: cloud-session (execute-feature C1 to C.D)
> - last-verified-against-code: 2026-12-27
> - staleness-policy: historical entries do not go stale - only the current architecture (in system-architecture.md) needs re-verification

> **Overview:** Chronological record of how the system architecture has evolved. Useful for understanding why things are structured the way they are, and for identifying patterns in how the codebase has grown.

---

## History

### 2026-12-26 - Directive 0 shared theme and token layer

**State:**
The shared package has light and dark default themes with color, spacing, radius, type, motion, and elevation tokens. Shared config adds `tokenAliases` and `tokenDiscovery`. Token resolution applies defaults, then host CSS discovery or aliases, then explicit config overrides. Tailwind v3 preset output stays. A Tailwind v4 `@theme` CSS file is generated from the same tokens. The writing check skips missing optional folders.

**Rationale:**
The host design system stays authoritative while modules need a safe fallback. Two Tailwind outputs avoid breaking v3 hosts. The config schema stays the source of truth for defaults and validation.

**Implications:**
- Hosts can adopt the default theme with overrides or runtime discovery.
- Contrast tests guard the default theme values.
- Package manifests still do not list `styles/` in `files`. The Tailwind v4 CSS file is a repo reference output until the owner approves a manifest change.

### 2026-12-26 - Payments money module

**State:**
The payments package has a pure money module at `modules/payments/src/money.ts`. It uses a fixed currency table with minor-unit scales and NGN as the default. It provides major and minor unit conversion, NGN kobo helpers, rounding, bounds checks, and frozen money records. Provider code is not part of this step.

**Rationale:**
All payment and ledger code must agree on one integer minor-unit representation. A fixed table makes unknown currencies fail early. Decimal string scaling avoids float errors in conversion.

**Implications:**
- Provider adapters and ledger services should call these helpers instead of local multiply or divide logic.
- Supported currency changes are code changes to the registry, not free-form config values.

### 2026-12-26 - Payment provider adapters

**State:**
The payments package has Paystack and Monnify adapters under `modules/payments/src/providers/`. Both implement the shared `ProviderAdapter` interface and use a small HTTP helper with a 15 second timeout, injected fetch, and typed errors. Paystack supports initialize, verify, transfer, raw-body webhook signature check, and charge, transfer, and dedicated account events. Monnify supports initialize, verify, raw-body webhook signature check, and `SUCCESSFUL_TRANSACTION` in test mode only. Tests use fake HTTP and run the shared provider contract.

**Rationale:**
Host repos need one provider shape and consistent failure handling. Test mode only for Monnify follows the PRD and avoids live transactions before owner confirmation.

**Implications:**
- Task A3 can build the webhook pipeline on these signature checks and parsers.
- Task A9 should replace the temporary Monnify metadata fields for secret key and contract code with shared payments config.
- Provider adapters call money helpers for all unit conversion and never log or return provider credentials.

### 2026-12-26 - Payments v1 core, adapters, UI, and migrations

**State:**
The payments module now has a provider-neutral v1 core on top of the shared config, ledger, event, provider, and storage contracts. It includes `LedgerService` and wallet operations, holds and escrow, fee and commission rules, a webhook pipeline with replay log and retry backoff, `BankTransferService`, `reconcilePayments`, `CheckoutService`, storage repositories with an in-memory adapter, reference SQL and Prisma migrations, shared `payments` config, framework-neutral HTTP handlers, a Next.js Request and Response adapter, React UI components with token CSS, and parity docs. The provider holds the money and the kit keeps the ledger.

**Rationale:**
Hosts need one payments core without database, secret, or custody ownership. Idempotency keys and replay guards keep webhook and ledger operations safe under retries. Reference migrations and storage interfaces let hosts use their own database tools. Static UI checks and token-only CSS keep the UI portable while a browser is unavailable.

**Implications:**
- Payments code depends on the shared ledger and config contracts. Hosts must apply the reference migrations.
- Monnify stays test mode only. No Angular adapter exists in this slice.
- React 19 and React DOM 19 are payments workspace dependencies for UI builds and render tests.
- Live browser UI verification remains open until a browser is available.

### 2026-12-27 - Ads v1 core, providers, adapters, UI, and migrations

**State:**
The ads module now has a v1 core on top of the shared config, event, provider, and storage contracts. It includes the slot JSON Schema, a fill engine with timeouts and all-skipped handling, house, AdSense, Ad Manager, and fake providers, a consent gate with Along cookie and category adapters, targeting, frequency caps, viewability and click tracking with batching, storage repositories with an in-memory adapter, reference SQL and Prisma migrations, framework-neutral HTTP handlers, a Next.js Request and Response adapter, a CDN script with viewport lazy load, React native renderers for five placements, admin pages with a host role guard and audit log, and host docs.

**Rationale:**
Hosts need one ad slot contract across stacks without owning ad logic or a database. The consent gate must sit before any third-party script load. Network ad code must stay unchanged. Reference migrations and repository interfaces let hosts keep their own database tools. Static UI checks and token-only CSS keep the UI portable while no browser is available.

**Implications:**
- Ads code depends on the shared config, event, provider, and storage contracts. Hosts must apply the reference migrations.
- Self-serve native ads and the Angular adapter stay v2 and were not built.
- React 19 and React DOM 19 are ads workspace dependencies for UI builds and render tests.
- Live browser UI verification remains open until a browser is available.

### 2026-12-27 - Data kit v1 core, CLI, API, and generated client

**State:**
The data kit now has a deterministic Python core behind an internal engine boundary, with lazy optional Polars, DuckDB, pandas export only, and a pure Python fallback. It includes path and stream loaders, profiler, JSON Schema validated pipeline, chart specs in `sd-chart-spec/1`, rule-based commentary with JSON templates, CSV, Excel, and HTML exports, CLI commands, and a standard-library HTTP API with OpenAPI from route code, upload limits, file checks, no storage by default, optional memory store, and a row scope hook. The TypeScript client is generated from `openapi.json` and tested against a mock server. PDF is marked v1.1.

**Rationale:**
Directive C requires a standalone data tool with no AI, RAG, network call, or owned database. Optional engines keep installs small, the own chart format avoids a UI chart dependency, and the standard-library server matches the small v1 route set without an ASGI stack.

**Implications:**
- v1 has no event sources, Angular component, web component, database adapter, or REST adapter. Those stay v2. AI and RAG stay v3.
- Parquet loading needs optional Polars. The pure Python engine is the fallback for other work.
- The API keeps uploads out of disk storage. Hosts can enable the bounded memory store or keep sending files per request.

### 2027-01-02 - Playground apps, browser-safe payments entry, and CDN artifact

**State:**
The repo adds four private `apps/*` workspaces. `playground-shared` is framework-free data and helpers. `playground-react` is a Vite and React static app. `playground-cdn` is a plain HTML, CSS, and JavaScript static app that copies the built ads CDN script. `playground-tests` is a Playwright and axe suite. Payments adds a `./browser` entry with a browser-safe runtime helper. Ads adds a CDN build artifact with neutral same-origin endpoints.

**Rationale:**
The owner needs a live UI acceptance test for ads and payments without real providers, secrets, or a backend. Browser safety needs a structural entry point and bundle check. The CDN playground must load the real built ads script, not a source copy.

**Implications:**
- `node:crypto` stays in signature, provider, webhook, and contract code. `pg` stays in the Postgres adapter only.
- Cloudflare Pages files and build commands are in the repo. The owner connects the projects.
- `ci/ci.yml` is staged with Playwright install and `npm run test:playground`.
- Live browser tests now run in Chromium; the owner manual pass on Cloudflare preview URLs remains open.

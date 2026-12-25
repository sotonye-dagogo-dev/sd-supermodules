# Directive Set Plan: Fixes and Build Slice 1

> **Metadata**
>
> - last-updated-by: cloud-session (plan-feature)
> - last-verified-against-code: 2026-12-25
> - staleness-policy: re-verify when the directive set or module structure changes

> **Overview:** Planning output for `sd-supermodules Directive Set Fixes and Build Slice 1.md`. Planning only. No module code is changed by this plan.

---

## Feature Summary

The directive set has four parts. Directive 0 makes fixes before build. Directive A builds payments v1. Directive B builds ads v1. Directive C builds data-kit v1.

Run Directive 0 first. Merge it. Then run A, B, and C in parallel, one per assistant run. Each directive uses its own branch. Shared changes go through small `shared:` pull requests.

This plan records the impact analysis, task order, risks, and QA plan for that work.

## Scope and Current State

- Directive 0 owns shared tokens and config, the design document, the payments and ads PRDs, the Crellab and Transact Store analysis files, and `analysis/open-questions.md`.
- Directive A owns `modules/payments/**`.
- Directive B owns `modules/ads/**`.
- Directive C owns `modules/data-kit/**`.
- `modules/shared` holds the shared config schema, token loader, event contract, ledger contract, provider interface, storage interfaces, and contract harness.
- Current shared tokens are one neutral light set in `modules/shared/src/tokens/tokens.ts`. There is no dark mode, no alias map, no runtime discovery, and no Tailwind v4 output.
- Current payments code has a skeleton, webhook parsing and replay helpers, and sanitized replay fixtures. The ledger and provider contracts live in shared.
- Current ads code has a slot descriptor and impression event skeleton.
- Current data-kit code has a TypeScript client skeleton, Python profile, commentary, and chart helpers, and an engine benchmark. The engine boundary, loaders, transforms, CLI, HTTP API, and client generation are not built.
- Framework metadata now matches the real upstream `4.2.1` release. The template update applied the upstream UI quality gate and tool registry changes.

## Affected Modules and Files

| Area | Files or folders | Directive |
| --- | --- | --- |
| Shared tokens and config | `modules/shared/src/tokens/`, `modules/shared/src/config/`, `modules/shared/tests/` | 0 |
| Shared docs | `modules/shared/docs/default-theme.md`, `modules/shared/README.md`, `docs/adoption.md` | 0, A |
| Design docs | `ai-system/design-system.md`, `ai-system/system-architecture.md` | 0 |
| PRDs and analysis | `modules/payments/PRD.md`, `modules/ads/PRD.md`, `modules/data-kit/PRD.md`, `analysis/Crellab.md`, `analysis/Transact-Store.md`, `analysis/open-questions.md` | 0 |
| Payments | `modules/payments/src/`, `modules/payments/tests/`, `modules/payments/docs/`, `modules/payments/README.md` | A |
| Ads | `modules/ads/src/`, `modules/ads/tests/`, `modules/ads/docs/`, `modules/ads/README.md` | B |
| Data kit | `modules/data-kit/core-py/`, `modules/data-kit/src/`, `modules/data-kit/tests/`, `modules/data-kit/docs/`, `modules/data-kit/README.md` | C |
| Status docs | `docs/status.md`, module PRD change logs | 0, A, B, C |

The directive allows new files in the module folders. Keep the shared base backward compatible until all modules pass their tests.

## Architecture Impact

Directive 0 changes the shared base. Add these capabilities to `modules/shared`:

1. A default theme with light and dark modes. It includes color, spacing, radius, type, motion, and elevation tokens.
2. A host token alias map. A module token name maps to a host CSS variable name.
3. Runtime host token discovery. Read host CSS variables in the browser and use the default theme when a token has no value.
4. Alias validation. Warn when an alias points to a missing variable.
5. Tailwind output for v3 and v4. Keep the v3 preset. Add a generated CSS output with an `@theme` block for v4.

Directive A adds a provider-neutral payments core. Use the shared provider, storage, ledger, event, and server config contracts. Add provider adapters, a webhook pipeline, ledger and wallet services, a bank transfer state machine, reconciliation, a checkout service, reference migrations, config, HTTP and Next.js adapters, and UI components.

Directive B adds a slot contract and a fill engine. Use the shared provider, storage, event, and config contracts. Add house, AdSense, Ad Manager, and fake providers, React renderers, a consent gate, tracking, controls, HTTP and CDN adapters, migrations, an admin surface, and docs.

Directive C adds a Python engine boundary. Use Polars for in-memory work and DuckDB for large files and SQL. pandas stays an export path. Add loaders, profiler, cleaning pipeline, chart specs, rule-based commentary, exports, CLI, HTTP API, and a TypeScript client. v1 has no AI call and no network call.

### Required Architecture Doc Updates

- `ai-system/system-architecture.md`: add token aliases, runtime discovery, Tailwind v4 output, new module key files, new adapters, and config points.
- `ai-system/design-system.md`: replace the neutral token values with the default light and dark theme, add the spacing, radius, type, motion, and elevation scales, and record contrast results.
- `modules/payments/PRD.md`, `modules/ads/PRD.md`, `modules/data-kit/PRD.md`: update the change log when a fact changes. Record each disagreement between myharvesthub and Crellab in the payments PRD change log.
- `docs/adoption.md`: add a v3 preset section and a v4 `@theme` section, plus token alias examples.
- `docs/status.md`: record completed directives and open owner items.

## UI and UX Alignment

- The host design system stays authoritative. The module default theme is a fallback only.
- Use the ai-system design pack at `ai-system/skills/packs/design/` and `ai-system/protocols/ui-quality-gate.md`.
- The default theme must meet WCAG AA for text contrast in light and dark mode.
- Native ads show a `Sponsored` label. Network ad code is never edited.
- The checkout and wallet UI, native ad components, and ads admin pages use shared tokens.
- Target breakpoints for UI checks: mobile 360px, tablet 768px, desktop 1280px.
- Accessibility targets: WCAG AA text contrast, visible focus order, labeled form fields, reduced motion support, alt text, and reserved ad space.
- Gate mode: static by default. `detect_environment` reports no browser in this runner. Run live mode when `browser.available: true` is reported. Directive 0.2, A11, B4, and B10 run this gate.

## Risks and Edge Cases

- Shared changes can break all modules. Run the full suite after each shared task.
- Aliases can point to missing host variables. Return a warning and fall back to the default value.
- Runtime discovery can fail when CSS is not readable. Treat that as no host override and keep the default.
- Contrast values can regress when tokens change. Keep contrast tests and record the values.
- Tailwind v4 syntax can break v3 users. Keep two separate outputs and test both.
- Provider signature rules must be checked against provider docs and host code. Never copy from memory.
- Webhook and ledger operations must stay atomic and idempotent. Replays must not post twice.
- The payments module must not take custody. Any custody drift is a release blocker.
- Moniepoint (Monnify) stays `test mode only` until the owner confirms a live transaction.
- Ads consent must block third-party scripts before consent. A missing gate is a release blocker.
- Ads network policy limits placement and density. Never promise revenue before the readiness checklist is green.
- Data-kit v1 must not call AI or the network. Keep a test that proves no AI import and no network call.
- Large files must stream or scan lazily. Add size limits and clear errors.
- Commentary must be deterministic. Use data templates and snapshot tests.
- Prior decisions: the module owns no database. The host runs migrations. Secrets come from server config only.
- Open questions stay with the owner. Use the directive default and record the item in `analysis/open-questions.md`.

## QA Plan

### Change Tiers and Gates

| Work type | Tier | Gates |
| --- | --- | --- |
| Docs and planning only | 0 | Writing check, Prettier format check, link check if present |
| Shared tokens and config, module code, migrations | 2 or 3 | `npm ci`, format check, lint, typecheck, build, unit tests, contract tests, workflow lint, secret scan, writing check |
| Shared package width change | 3 | Same as above plus full suite and release dry run |
| Python data-kit changes | 3 | All Node gates plus Ruff lint, Ruff format check, pytest, and the engine benchmark when engine code changes |
| UI files | 2 or 3 | Same as code gates plus `protocols/ui-quality-gate.md` static checks, or live checks when a browser is available |

### Commands

- Restore: `npm ci`; install Python test tools with `python3 -m pip install pytest ruff` if missing.
- Format: `npm run format:check && npm run format:python`.
- Lint: `npm run lint`.
- Typecheck: `npm run typecheck`.
- Build: `npm run build`.
- Unit tests: `npm run test`.
- Contract tests: `npm run test:contract`.
- Workflow lint: `npm run lint:workflows`.
- Secret scan: `gitleaks detect --source . --no-git --redact` and `gitleaks git --redact`.
- Release dry run: `npm run release:dry`.
- UI gate: static checks from `protocols/ui-quality-gate.md`; live mode only if `detect_environment` reports a browser.
- Engine benchmark: `python3 modules/data-kit/benchmarks/engine_benchmark.py`.

All providers use fake HTTP in tests. No test calls a live provider.

## Task Plan

The task ids follow the directive. Sizes are XS, S, M, L, or XL. A task marked "split" is too large for one safe session and must keep the listed parts.

### Directive 0: Fixes Before Build

| Id | Size | Task | Depends on | Main files | Done when |
| --- | --- | --- | --- | --- | --- |
| 0.1 | XS | Confirm framework `4.2.1` content and record the result | none | `VERSION`, `ai-context.md`, `CHANGELOG.md`, `analysis/open-questions.md` | Metadata matches the upstream `4.2.1` patch. Close the framework source question if confirmed. |
| 0.2 | L | Build the default theme with light and dark modes | 0.1 | `modules/shared/src/tokens/`, `modules/shared/tests/`, `modules/shared/docs/default-theme.md`, `ai-system/design-system.md` | Token scales exist for color, spacing, radius, type, motion, and elevation. Contrast results pass WCAG AA. UI quality gate static checks pass. |
| 0.3 | L | Add host token aliases and runtime discovery | 0.2 | `modules/shared/src/tokens/`, `modules/shared/src/config/`, `modules/shared/tests/` | Alias map, runtime discovery, missing-alias warning, and tests for alias applied, alias missing, host override wins, and dark mode pass. |
| 0.4 | M | Add Tailwind v4 output and keep the v3 preset | 0.2 | `modules/shared/src/tokens/`, `modules/shared/tests/`, `docs/adoption.md` | v3 preset and v4 `@theme` CSS output both exist. Tests read both outputs. Adoption guide covers both versions. |
| 0.5 | S | Rename the payments provider to adapter id `monnify` | 0.1 | `modules/payments/PRD.md`, `analysis/Crellab.md` | Docs use adapter id `monnify`, label `Moniepoint (Monnify)`, and status `test mode only`. The owner question stays open. |
| 0.6 | S | Update the ads PRD reference base | 0.1 | `modules/ads/PRD.md` | myharvesthub code is the v1 and v2 base. Along is greenfield and the pilot. Transact Store reboot is a greenfield consumer. |
| 0.7 | S | Mark Transact Store analysis as skipped | 0.1 | `analysis/Transact-Store.md`, three PRDs | Analysis states skipped, reboot planned, no analysis needed. Access request is removed. Adoption order is updated in all three PRDs. |
| 0.8 | S | Clean up open questions | 0.5, 0.6, 0.7 | `analysis/open-questions.md` | Close design system source, Along ad status, and Transact Store access. Keep the listed owner items. |
| 0.D | S | Run Directive 0 QA and update status | 0.2 to 0.8 | `docs/status.md` | Full tier 3 gates pass. Directive 0 done-when list is met. |

### Directive A: Payments v1

| Id | Size | Task | Depends on | Main files | Done when |
| --- | --- | --- | --- | --- | --- |
| A1 | M | Money module in integer minor units | 0 | `modules/payments/src/money.ts`, tests | NGN kobo helpers, multi-currency, rejection of floats, negatives, and unknown currencies pass rounding and bounds tests. |
| A2a | M | Paystack adapter | A1 | `modules/payments/src/providers/paystack.ts`, tests | Initialize, verify, raw-body webhook signature check, transfer, and dedicated account events pass the shared provider contract with fake HTTP. |
| A2b | M | Monnify adapter in test mode only | A1 | `modules/payments/src/providers/monnify.ts`, tests | Initialize, verify, webhook check, and `SUCCESSFUL_TRANSACTION` pass the provider contract with fake HTTP. Interface matches provider docs and host code. |
| A3 | L | Webhook pipeline and replay log | A1, A2a, A2b | `modules/payments/src/webhook*`, `tests/fixtures/`, tests | Raw body read, signature verify, parse, replay guard, route, transaction, record result, status code, retry backoff, and replay log pass tests with failed and duplicate fixtures. |
| A4a | L | Ledger service, chart of accounts, and wallet operations | A1 | `modules/payments/src/ledger*`, `wallet*`, tests | Accounts for user wallet, merchant wallet, platform revenue, provider clearing, and escrow holding. Top-up, spend, transfer, withdrawal request, and settlement work with idempotency keys. |
| A4b | L | Holds, escrow, fee rules, and overdraft control | A4a | `modules/payments/src/escrow*`, `fees*`, tests | Hold, release, partial release, and refund work. Fee and commission rules come from config. Overdraft is denied by default and allowed by config flag. |
| A4c | M | Ledger invariant test suite | A4a, A4b | `modules/payments/tests/` | Tests cover debits equal credits, append only, balance equals sum of entries, no negative balance, idempotent retry, and concurrent spend. |
| A5 | M | Bank transfer fallback state machine | A4a | `modules/payments/src/bank-transfer.ts`, tests | Pending, acknowledged, verified, and rejected states match myharvesthub. Proof records use the storage interface. Allowed and forbidden transitions are tested. |
| A6 | M | Reconciliation job | A4a, A4c | `modules/payments/src/reconciliation.ts`, tests | Ledger and provider records compare in minor units. A mismatch report and event are produced. A mismatch never edits the ledger. |
| A7 | M | Checkout service | A2a, A2b, A3, A4b, A5, A9 | `modules/payments/src/checkout.ts`, tests | One entry point creates payment, picks provider from config, returns provider action, confirms on webhook or verify, posts ledger entries, and emits events. |
| A8 | L | Storage repositories and reference migrations | A4a, A5 | `modules/payments/src/repositories*`, SQL and Prisma files, docs | Repositories and reference SQL and Prisma migrations exist for payments, wallets, holds, processed webhook events, proof of transfer, and withdrawal requests. Drizzle note exists. |
| A9 | M | Payments config section | A1, A4b | `modules/shared/src/config/`, `modules/payments/`, tests | Shared schema has provider choice, test or live mode per provider, fee rules, currencies, fallback flag, and wallet rules. Secrets stay in server config. |
| A10 | M | HTTP handler set and Next.js adapter | A3, A7, A8, A9 | `modules/payments/src/http*`, `adapters/next*`, tests | Framework-neutral handlers and a Next.js route adapter pass tests. No Angular adapter in this slice. |
| A11a | S | Checkout and wallet UI spec | A7, A9 | `modules/payments/docs/ui-spec.md` | Props and states are defined: loading, empty, pending, success, failure, retry. Tokens and accessibility targets are named. |
| A11b | L | Checkout and wallet React components | A1 to A10, A11a | `modules/payments/src/ui/`, tests | Components use shared tokens and match the spec states. UI quality gate static checks pass. |
| A12 | M | Parity test list | A7, A10, A11b | `modules/payments/docs/parity.md`, `modules/payments/PRD.md` | Every host behavior to match is listed with host file evidence. PRD change log records every disagreement between myharvesthub and Crellab. |
| A.D | S | Run Directive A QA and update status | A1 to A12 | `docs/status.md`, PRD change log | Full tier 3 gates pass. Custody rule is checked. Monnify stays test mode only. |

### Directive B: Ads v1

| Id | Size | Task | Depends on | Main files | Done when |
| --- | --- | --- | --- | --- | --- |
| B1 | S | Slot contract JSON Schema | 0 | `modules/ads/src/slot*`, schema file, tests | Slot id, placement type, size hints, targeting context, and states are defined. Placement types cover feed post, comment item, gallery or product card, banner, and sidebar. |
| B2 | M | Fill engine | B1 | `modules/ads/src/fill*`, tests | Waterfall order, timeout per source, provider failure, fallback, and empty result pass tests. |
| B3a | M | House ads provider | B1 | `modules/ads/src/providers/house.ts`, tests | Reads ads through storage. Fields match myharvesthub: creative, link, placements, schedule, status, priority, targeting. Contract tests pass. |
| B3b | M | AdSense and Ad Manager providers | B1, B5 | `modules/ads/src/providers/adsense.ts`, `ad-manager.ts`, tests | Scripts load only after consent. Network code is never edited. Space is reserved. Slot mapping comes from config. Fake HTTP tests pass. |
| B3c | S | Fake ads provider | B1 | `modules/ads/src/providers/fake.ts`, tests | Deterministic fake provider passes the shared provider contract. No network call runs in tests. |
| B4 | L | Native React renderers | B1, B3a | `modules/ads/src/ui/`, tests | Components cover five placement types. Each reads shared tokens, shows a `Sponsored` label from config, and meets WCAG AA. UI quality gate static checks pass. |
| B5 | M | Consent gate and host adapter | B1 | `modules/ads/src/consent*`, docs, tests | No third-party script loads before its category is allowed. Adapter supports Along single-cookie pattern and category consent. GDPR and NDPR notes exist. |
| B6 | M | Impression and click tracking | B1, B2 | `modules/ads/src/tracking*`, tests | Viewability is 50 percent visible for 1 second by config. One impression per ad per page view. Click events exist. Dedupe key, batching, and retry work. |
| B7 | M | Frequency caps, targeting, and ad-block fallback | B2, B6 | `modules/ads/src/controls*`, tests | Per user and session caps work with client storage and optional server check. Targeting covers page, category, and locale. Ad-block falls back to house ads. |
| B8 | L | Fill and event HTTP API, CDN script, Next.js adapter | B2, B6, B7 | `modules/ads/src/http*`, `cdn*`, `adapters/next*`, tests | Fill, event intake, and house ad listing handlers work. Small CDN script mounts slots from config. Next.js adapter exists. No other stack in this slice. |
| B9 | M | Ads storage repositories and reference migrations | B1, B6, B7 | `modules/ads/src/repositories*`, SQL and Prisma files | Repositories and reference migrations exist for house ads, slots, events, and daily report rollups. |
| B10 | L | Basic admin pages | B8, B9 | `modules/ads/src/admin/`, tests | List and edit house ads, list slots, and show a simple report by slot and day. Role checks use a host guard interface. UI quality gate static checks pass. |
| B11 | S | Revenue readiness doc | B1 | `modules/ads/docs/revenue-readiness.md` | Checklist exists per host: content volume, traffic, privacy and policy pages, consent, AdSense state, `ads.txt`, and Ad Manager account. Notes state approval rules. |
| B12 | S | Along pilot guide | B8 | `modules/ads/docs/pilot-along.md` | Steps add a first feed slot and comment slot in Along. No Along file changes. |
| B.D | S | Run Directive B QA and update status | B1 to B12 | `docs/status.md`, PRD change log | Full tier 3 gates pass. No live network tests. Self-serve flow is not built. |

### Directive C: Data Kit v1

| Id | Size | Task | Depends on | Main files | Done when |
| --- | --- | --- | --- | --- | --- |
| C1 | M | Engine boundary | 0 | `modules/data-kit/core-py/src/sd_data_kit/engine*`, tests | Engine interface hides Polars, DuckDB, and pandas. Polars is default in memory. DuckDB handles large files and SQL. pandas is export only. Benchmark reruns if engine code changes and results go in PRD. |
| C2 | L | Loaders with streaming and size limits | C1 | `modules/data-kit/core-py/src/sd_data_kit/loaders*`, tests | CSV, Excel, JSON, and Parquet load from path or stream. Encoding and delimiter detection work. Bad files give clear errors. Size limit is config. Large files stream or scan lazily. |
| C3 | M | Profiler and typed report | C1 | `modules/data-kit/core-py/src/sd_data_kit/profile.py`, schema, tests | Per-column stats and dataset stats exist: type, missing, unique, min, max, mean, median, stdev, quantiles, top values, date range, row count, duplicates, memory estimate. Output matches typed JSON schema. |
| C4 | L | Cleaning and transform pipeline | C1 | `modules/data-kit/core-py/src/sd_data_kit/pipeline*`, schema, tests | JSON or YAML steps validate by JSON Schema. Steps cover drop duplicates, fill missing, cast, rename, filter, derive, join, group and aggregate. Each step logs changes. Dry run works. |
| C5 | M | Chart specs and suggestions | C3 | `modules/data-kit/core-py/src/sd_data_kit/charts.py`, tests | Chart spec format choice is recorded in PRD with reason. Auto-suggest covers histogram, bar by category, line over time, and scatter for correlated pairs. |
| C6 | L | Rule-based commentary engine | C3, C4 | `modules/data-kit/core-py/src/sd_data_kit/commentary.py`, templates, tests | Insight types include trend, seasonality, outliers, missing data, correlations, skew, top and bottom categories, concentration, and quality warnings. Output is deterministic and ranked. Templates are data files. No cause claims. Snapshot and edge-case tests pass. |
| C6t | S | No-network and no-AI proof test | C6 | `modules/data-kit/core-py/tests/` | Test proves no network call and no AI import in v1 core. |
| C7 | M | Exports | C3, C4, C5, C6 | `modules/data-kit/core-py/src/sd_data_kit/export*`, tests | CSV, Excel, and HTML report with charts and commentary work. PDF is built through HTML if a small dependency works, else marked v1.1 in PRD. |
| C8 | M | CLI | C1 to C7 | `modules/data-kit/core-py/src/sd_data_kit/cli*`, tests | `profile`, `clean`, `report`, and `suggest-charts` work with file input, folder output, help text, and exit codes. |
| C9 | L | HTTP API | C1 to C7 | `modules/data-kit/core-py/src/sd_data_kit/api*`, OpenAPI, tests | FastAPI or equal choice is recorded. Endpoints cover upload, profile, pipeline, commentary, chart specs, and report download. OpenAPI comes from code. Upload limits, file checks, no storage by default, and row scope hook work. |
| C10 | M | Generated TypeScript client | C9 | `modules/data-kit/src/`, package, tests | Client is generated from OpenAPI into `@sd-supermodules/data-kit-client`. Tests use a mock server. |
| C11 | M | Docs and sample datasets | C8, C9, C10 | `modules/data-kit/docs/`, `modules/data-kit/README.md` | Quick start covers CLI and API. Config reference exists. Three sample datasets have expected output. PRD change log is current. |
| C.D | S | Run Directive C QA and update status | C1 to C11 | `docs/status.md`, PRD change log | Full tier 3 gates pass, including Ruff, pytest, and benchmark if engine changed. Commentary snapshots pass. |

### Order and Merge Rules

1. Directive 0 merges first. No A, B, or C work starts before it merges.
2. A, B, and C run in parallel on separate branches after Directive 0 merges.
3. Shared changes outside Directive 0 use small `shared:` pull requests.
4. Each directive updates its module PRD change log and `docs/status.md`.
5. Each pull request runs the full local QA gates before review.
6. Pull the latest `develop` after each merge.

## Assumptions Made

- The upstream `ai-system-template` `4.2.1` release is the real source for the version metadata. The template update in this session applied it.
- The runner has no browser. UI checks use static mode unless `detect_environment` reports a browser.
- The module default theme is a fallback. Host CSS variables override it.
- Owner questions stay open when the directive gives a safe default. Log them in `analysis/open-questions.md`.
- Directive 0.5 text names adapter id `monnify` and label `Moniepoint (Monnify)`. The payments provider link stays `test mode only` until the owner confirms a live transaction.

## Open Questions to Keep

- License holder and copyright name.
- Package names and scope.
- Monnify naming check with the owner dashboard.
- myharvesthub canonical repository.
- Sanitized webhook samples.
- CI workflow copy by the owner.
- Live provider access and approvals that the directive keeps open.

The directive closes these items during 0.8: design system source (the design pack is now the fallback), Along ad status (code has none; owner confirms not live), and Transact Store access (analysis is skipped).

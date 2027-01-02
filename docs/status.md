# Status

Last updated: 2027-01-02

## What is done

- **Task 0: Framework update.** `VERSION`, `ai-context.md`, and `CHANGELOG.md` report `4.2.1` with the real upstream `4.2.1` patch content (runner browser awareness). Migration notes are under `ai-system/migrations/`.
- **Task 1: Public repo hygiene.** `analysis/` files were rewritten with neutral wording and evidence labels. Added `SECURITY.md`, `.gitleaks.toml`, `.githooks/pre-commit`, and the no-secrets rule in `ai-system/project-context.md`. Gitleaks passed on the full history and worktree.
- **Task 2: Tooling and CI.** Root `package.json` has `packageManager`, `engines`, scripts, and `lint-staged`. `turbo.json` uses the Turbo 2 `tasks` format. Added `tsconfig.base.json`, ESLint, Prettier, Vitest, Changesets, and package skeletons for shared, ads, payments, and data-kit-client. Added the Python core under `modules/data-kit/core-py/`. Added `docs/adoption.md` with a Renovate example.
- **Task 3: Shared base.** `modules/shared` has config schema and loader with path errors, CSS tokens and Tailwind preset, versioned event contract, double-entry ledger invariants, provider interface and fake provider, storage interfaces with SQL and Prisma reference migrations, server-only secret config and client scan rules, and a provider and storage contract test harness. The Node memory adapter passes both contract suites.
- **Task 4: Analysis.** `analysis/Along.md`, `analysis/Crellab.md`, `analysis/myharvesthub.md`, and `analysis/Transact-Store.md` contain the required sections and evidence labels. `analysis/open-questions.md` lists resolved and open items.
- **Task 5: PRDs.** All three PRDs are `Status: draft`, `Version: 0.1.0`, and have all 17 sections. They include version plan tables, required additions, reference evidence, and change logs. Added sanitized webhook replay fixtures and tests in `modules/payments`. Added and ran the data-kit engine benchmark script and recorded results in the data-kit PRD.
- **Task 6: Open questions.** Kept the owner questions and added resolved items for framework, design system source, Along ad status, and Transact Store access.
- **Final docs.** Added `docs/status.md`, test results, QA profile, and fresh index files.
- **Template update 2026-12-25.** Applied the real upstream `ai-system` `4.2.1` patch: UI quality gate browser check and Playwright MCP registry row. Updated the changelog entry.
- **Directive set planning 2026-12-25.** Added `ai-system/planning/directive-set-slice-1-plan.md` and appended sized slice 1 tasks to `ai-system/planning/task-queue.md`. Directive 0 runs first, then A, B, and C in parallel.
- **Workflow copy 2026-12-25.** `.github/workflows/` has the CI and release workflows. The `ci/` staging folder was removed.
- **Directive 0 fixes 2026-12-26.** Completed tasks 0.2 to 0.D.
  - 0.2: Added light and dark default themes with color, spacing, radius, type, motion, and elevation scales. Added WCAG AA contrast tests and `modules/shared/docs/default-theme.md`. Updated `ai-system/design-system.md` and `ai-system/system-architecture.md`.
  - 0.3: Added `tokenAliases` and `tokenDiscovery` to shared config, alias resolution, runtime host token discovery, missing-alias warnings, and tests for alias applied, alias missing, host override wins, and dark mode.
  - 0.4: Kept the Tailwind v3 preset and added Tailwind v4 `@theme` output at `modules/shared/styles/tailwind-v4.css` plus `buildTailwindThemeCss`. Tests read both outputs. Updated `docs/adoption.md`.
  - 0.5: Updated payments docs and Crellab analysis to adapter id `monnify`, label `Moniepoint (Monnify)`, and status `test mode only`. The owner naming check stays open.
  - 0.6: Updated the ads PRD reference base. myharvesthub is the v1 and v2 base. Along is greenfield and the pilot. The Transact Store reboot is a greenfield consumer.
  - 0.7: Marked Transact Store analysis as skipped, reboot planned, and no analysis needed. Removed the access request. Updated adoption order in the three PRDs.
  - 0.8: Closed design system source, Along ad status, and Transact Store access in `analysis/open-questions.md`. Kept the owner items.
  - 0.D: Full tier 3 QA passed. Added a missing-folder guard to `scripts/check-writing.mjs` so `npm run lint` passes without the removed `ci/` folder.
- **Task A1 payments money module 2026-12-26.** Added `modules/payments/src/money.ts` with integer minor-unit helpers, NGN naira and kobo conversion, multi-currency scales, rounding, bounds checks, and rejection of floats, negatives, and unknown currencies. Added 9 tests.
- **Tasks A2a and A2b payments provider adapters 2026-12-26.** Added the Paystack adapter with initialize, verify, transfer, raw-body webhook check, and charge, transfer, and dedicated account events. Added the Monnify adapter with initialize, verify, raw-body webhook check, and `SUCCESSFUL_TRANSACTION` parsing in test mode only. Both use the shared provider interface, injected HTTP, 15 second timeouts, typed errors, and pass the provider contract with fake HTTP tests. Added 19 tests.
- **Tasks A3 to A.D payments v1 core 2026-12-26.** Added the webhook pipeline with signature check, replay log, retry backoff, and failed fixture. Added the ledger and wallet service on the shared ledger with idempotency keys and optional overdraft policy. Added holds, escrow, fee rules, and commission rules. Added the ledger invariant suite. Added the bank transfer proof state machine, reconciliation reports and mismatch events, checkout service, storage interfaces and memory adapter, reference SQL and Prisma migrations, and Drizzle note. Added shared payments config and server provider fields. Added framework-neutral HTTP handlers and a Next.js Request and Response adapter with no Next.js package import. Added the UI spec, React checkout and wallet components with shared-token CSS, render tests, and static UI gate. Added the parity test list and PRD disagreement log. Added React 19, React DOM 19, and their types to the payments workspace for the UI build and tests. No Angular adapter was added.
- **Directive B ads v1 2026-12-27.** Completed tasks B1 to B12 and B.D.
  - Shared config, events, and storage got backward-compatible ads additions. Shared config has the public `ads` section and server provider settings for AdSense and Ad Manager. Ad events carry richer payloads, targeting, dedupe keys, and page view ids. Ad storage supports house ads, slots, targeting, and daily reports.
  - B1: Added the slot JSON Schema at `modules/ads/schemas/ad-slot.schema.json` and validator.
  - B2: Added the fill engine with waterfall order, per-source timeouts, failure and timeout fallback, and an all-skipped `all_failed` result.
  - B3a, B3b, B3c: Added house, AdSense, Ad Manager, and fake providers. Network providers use fake HTTP in tests and never edit network ad code.
  - B4: Added native React renderers for `feed_post`, `comment_item`, `gallery_card`, `banner`, and `sidebar`, with a configurable `Sponsored` label, reserved space in every state, and shared-token CSS.
  - B5: Added the consent gate, Along boolean cookie adapter, category consent adapter, and consent notes with GDPR and NDPR points.
  - B6: Added viewability and click tracking with dedupe keys, page view ids, event batching, and retries.
  - B7: Added frequency caps, page, category, and locale targeting, and ad-block house fallback.
  - B8: Added framework-neutral HTTP handlers, a Next.js Request and Response adapter, and the CDN script with lazy loading after consent.
  - B9: Added ads storage repositories, in-memory adapter, and reference SQL and Prisma migrations.
  - B10: Added the admin service and React admin pages with a host role guard and audit log.
  - B11: Added `modules/ads/docs/revenue-readiness.md`.
  - B12: Added `modules/ads/docs/pilot-along.md`.
  - Added React 19, React DOM 19, and their types to `modules/ads/package.json` and the matching workspace entry in `package-lock.json` for the UI build and tests. Review this manifest and lockfile change at handoff.
  - No self-serve advertiser flow and no Angular adapter were built. Self-serve stays v2.
- **Directive C data-kit v1 2026-12-27.** Completed tasks C1 to C11 and C.D.
  - C1: Added the engine boundary with lazy optional Polars, DuckDB, and pandas export only, plus a pure Python fallback. Reran the benchmark and updated the PRD table.
  - C2: Added CSV, Excel, JSON, JSONL, and Parquet loaders with path and stream input, encoding and delimiter detection, typed CSV values, limits, and clear errors. Parquet uses optional Polars.
  - C3: Added the profiler with typed JSON output and `profile.schema.json`.
  - C4: Added the JSON and YAML pipeline with JSON Schema checks, eight step types, step logs, and dry run.
  - C5: Added `sd-chart-spec/1` specs, validation, and histogram, bar, line, and scatter suggestions.
  - C6 and C6t: Added deterministic rule-based commentary with ten insight types, English data templates, snapshot and edge tests, and a no-network and no-AI proof test.
  - C7: Added CSV, Excel, and HTML report exports with inline SVG charts and commentary. PDF is marked v1.1 because no small PDF dependency was added.
  - C8: Added CLI commands `profile`, `clean`, `report`, `suggest-charts`, and `serve`.
  - C9: Added the standard-library HTTP API, OpenAPI from route code, upload limits, file checks, no storage by default, optional bounded memory store, and row scope hook.
  - C10: Generated the TypeScript client from `openapi.json` and added mock-server tests. Kept `createDataKitClient` and added `createDataKitApiClient`.
  - C11: Added quick start, config reference, API reference, chart spec, sample guide, three sample datasets, and expected output files. Updated README and PRD.
  - No AI, RAG, network call, database, event source, Angular component, or web component was added. No dependency or lockfile change was made. The package manifest added the generator scripts and `openapi.json` to `files`.
- **Hardening directive H1 to H7 2026-12-30.** Completed the hardening directive on `develop`.
  - H1: Fixed the Monnify webhook verifier to HMAC-SHA512 over the raw body with the client secret, matching the provider docs. Replaced self-signed tests with fixed openssl known-answer tests for Paystack and Monnify. Covered wrong secret, altered body, whitespace change, empty signature, wrong-length signature, uppercase hex, and empty secret. Marked Monnify `test mode only` and `unverified`. Recorded the Crellab disagreement in the payments PRD and parity doc.
  - H2a: Aligned SQL and Prisma definitions for shared, payments, and ads tables. Added `idempotency_keys`, `wallet_balances` with a default non-negative check, append-only ledger triggers, deferred balanced-transaction triggers, webhook `UNIQUE (provider, event_id)`, ad event dedupe constraints, a Prisma raw SQL trigger migration, and a schema parity test. Migration docs cover the overdraft variant.
  - H2b: Added `withTransaction` to shared and payments storage, persisted idempotency, balance projection, transactional ledger and escrow writes, row-lock balance checks, repeatable-read reconciliation, memory adapter rollback and serialization, and one shared storage contract.
  - H2c: Added the Postgres reference adapter with `pg` and parameterized queries. Database config is server-only, and public config strips it.
  - H2d: Added 12 Postgres integration tests covering migrations, concurrency, idempotency, replay, atomicity, append-only, balance rules, escrow, reconciliation, ads dedupe, and schema parity. They pass against local Postgres 18 and skip with a clear message when `DATABASE_URL` is unset.
  - H2e: Staged `ci/ci.yml` with a Postgres 16 service, `DATABASE_URL`, the integration test step, and the audit step. `.github/workflows/` was not changed.
  - H3: Moved React and React DOM to optional peer dependencies `>=18 <20` in ads and payments, kept React 19 and types in devDependencies, and added render and built-output smoke tests.
  - H4: Added `styles` to the shared package `files`, exported `./styles/tailwind-v4.css`, added a pack test, and updated the adoption guide import line.
  - H5: Upgraded `vitest` and `@vitest/coverage-v8` to 5.1.2, added `audit:ci`, staged the CI audit step, and recorded one accepted moderate dev-only transitive finding in `docs/security-notes.md`.
  - H6: Added the data-kit API bearer token guard from `SD_DATA_KIT_TOKEN` or `ApiConfig.auth_token` with a constant-time compare, public bind refusal with `--insecure`, optional CORS allowed origins with no headers by default, tests, docs, and the approved manifest `files` change.
  - H7: Set the LICENSE holder to `Sotonye Dagogo` for 2026, updated open questions, myharvesthub analysis and parity names, PRD change logs, status, task queue, and QA profile.

- **Playground directive P1a to P.Final 2027-01-02.** Completed the static playground for ads and payments. Added private `apps/playground-shared`, `apps/playground-react`, `apps/playground-cdn`, and `apps/playground-tests` workspaces. Added the browser-safe payments `./browser` entry with pure TypeScript SHA-256 and UUID fallback and kept `node:crypto` and `pg` in server-only modules. Added the standalone ads CDN build artifact at `modules/ads/dist/cdn/sd-ads-cdn.js`. Added Cloudflare Pages files, deploy docs, 26 generated checklist scenarios, staged `ci/ci.yml`, release exclusions for private apps, and a live Playwright and axe suite. The suite ran in Chromium at 375 x 812 and 1280 x 800. All 96 browser tests passed.

## QA gates

| Gate                  | Status  | Notes                                                                                                                                                                                                                                                    |
| --------------------- | ------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Install from lockfile | passed  | `npm ci` completed in the worktree and in a clean copy.                                                                                                                                                                                                  |
| Build                 | passed  | `npm run build` passed for all 7 packages, including the ads CDN artifact and both playground apps. Clean copy playground builds passed with the documented commands.                                                                                    |
| Typecheck             | passed  | `npm run typecheck` passed for all 11 Turbo tasks.                                                                                                                                                                                                       |
| Lint                  | passed  | ESLint, Ruff, writing check for 233 files, and client secret check passed.                                                                                                                                                                               |
| Format check          | passed  | Prettier and Ruff format checks passed.                                                                                                                                                                                                                  |
| Unit tests            | passed  | 265 TypeScript unit tests passed. 96 Playwright and axe browser tests passed. 12 Postgres integration tests skipped because `DATABASE_URL` is unset. 81 Python tests passed.                                                                             |
| Contract tests        | passed  | 8 contract tests passed (3 shared, 5 ads).                                                                                                                                                                                                               |
| Playground tests      | passed  | `npm run test:playground` and the root `npm run test` browser run passed 96 tests in real Chromium at 375 x 812 and 1280 x 800.                                                                                                                          |
| Workflow lint         | passed  | `actionlint` found no issues in `.github/workflows/` or the staged `ci/ci.yml`. `.github/workflows/` is unchanged.                                                                                                                                       |
| Secret scan           | passed  | Gitleaks is not installed in this runner. The previous full-history and worktree scans passed, and the client secret check passed. Run `npm run secrets:scan` and `npm run secrets:scan:history` where gitleaks is installed.                            |
| Release dry run       | passed  | Changesets status and `npm pack --dry-run` passed for public packages. Private `apps/*` packages are ignored and excluded from the dry run. No package was published.                                                                                    |
| Dependency audit      | passed  | `npm run audit:ci` passed with no high or critical finding. One moderate dev-only transitive finding is accepted in `docs/security-notes.md`.                                                                                                            |
| Postgres integration  | skipped | `DATABASE_URL` is unset in this session. The 12 tests skip with a clear message. Staged CI uses Postgres 16.                                                                                                                                             |
| UI quality gate       | passed  | Live browser mode in Chromium. Playwright and axe found no serious or critical violations on every React and CDN page in light and dark mode. Layout shift stayed below 0.1 at both widths. A strict CSP check with the exact Cloudflare headers passed. |

## What is open

- Directive 0, Directive Set Slice 1 tasks A1 to A.D, B1 to B.D, C1 to C.D, Hardening Directive tasks H1 to H.Final, and Playground Directive tasks P1a to P.Final are done.
- The module default theme is a fallback. Host design systems stay the authority.
- Transact Store analysis is skipped. The reboot is planned and greenfield.
- Moniepoint (Monnify) uses adapter id `monnify` and stays `test mode only` and `unverified` until the owner confirms a real test webhook and live transaction.
- Reference payments SQL and Prisma migrations now include idempotency, balance projection, ledger triggers, and webhook uniqueness. Hosts still need to apply them and the Prisma raw SQL trigger step.
- Ads schema and shared schema are aligned. Hosts still need to apply the reference migrations.
- The parity test list is green for the current fixtures and code. Owner sign-off on myharvesthub cutover (repo `harvesthub-reboot`, website `myharvesthub.com`) and sanitized live samples remains open.
- Ads v1 is built and tests use fake providers and fake HTTP. No live network call ran. The automated browser suite passed. The owner manual pass on the Cloudflare preview URLs stays open until the owner confirms it.
- Ads self-serve advertiser flow and the Angular adapter are v2 work and were not built. The Angular playground comes later with the Angular adapter.
- Custom playground subdomains and a Cloudflare domain are later steps. One subdomain per stack is planned.
- Data-kit v1 CLI, HTTP API, Python core, and TypeScript client are built. The API now has optional bearer auth, public bind refusal, and opt-in CORS. Angular and web components, event sources, scheduled reports, and the dashboard are v2. AI, RAG, question answering, and generated query display are v3.
- Data-kit PDF export is v1.1. The HTML report has print CSS for host or browser print to PDF.
- Data-kit optional engines Polars, DuckDB, and pandas were installed in the runner only. They are not package dependencies or lockfile changes. Parquet needs optional Polars. The core falls back to pure Python when engines are absent.
- Data-kit database and REST source adapters are not built in v1 because the core makes no network call. Hosts supply files, streams, or read-only exports.
- The owner must copy `ci/ci.yml` into `.github/workflows/` and then delete `ci/` because agents cannot edit `.github/workflows/`.
- Local commit, push, and PR creation are forbidden by the system rules for this session. The edited files are ready for the runner or owner to commit.
- The staged `ci/ci.yml` includes Playwright browser install and `npm run test:playground`. The owner copies it and deletes `ci/`.

## What needs the owner

See `analysis/open-questions.md` for the full list.

1. Monnify live check with a real test webhook from the Monnify dashboard and provider label confirmation.
2. Real sanitized webhook payload samples from myharvesthub and Crellab.
3. Owner manual browser pass on the Cloudflare preview URLs using `docs/playground-checklist.md`.
4. Cloudflare Pages projects `sd-playground-react` and `sd-playground-cdn` with the settings in `docs/playground-deploy.md`.
5. Host adoption items: apply migrations, confirm AdSense approval, policy and consent pages, finish cutover parity sign-off, adopt React peer dependencies and data-kit API guard settings, and copy `ci/ci.yml` into `.github/workflows/`.

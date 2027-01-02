# Development History

> **Metadata**
>
> - last-updated-by: cloud-session (execute-feature C1 to C.D)
> - last-verified-against-code: 2026-12-27
> - staleness-policy: historical entries do not go stale

> **Overview:** Chronological log of completed development work. Each sprint ends with a summary entry. Agents add entries after completing tasks. Useful for understanding what has been built, when decisions were made, and what patterns have emerged.

---

## Entry Format

```
## [Date] - [Sprint or Session Title]

**Summary:**
[2-4 sentence overview of what was accomplished]

**Completed:**
- [task 1]
- [task 2]

**Key Changes:**
- [important architectural or behavioural change]

**Next Sprint Focus:**
[What comes next]
```

---

## History

---

## [DATE] - Project Initialization

**Summary:**
Project repository created and ai-system documentation structure initialized. Bootstrap prompt run to establish initial architecture understanding. Task queue populated with first sprint tasks.

**Completed:**

- ai-system directory created with all template files
- Initial project scan completed

**Key Changes:**

- None yet - project start

**Next Sprint Focus:**
Begin first development tasks from task-queue.md

---

## [2026-12-23] - Corrective Directive Pass

**Summary:**
Completed the corrective directive for hygiene, tooling, shared base, evidence-based analysis, draft PRDs, and status docs. All local QA gates passed after a clean `npm ci` install. CI workflow templates are staged under `ci/` because the runner does not commit `.github/workflows/`.

**Completed:**

- Framework metadata moved to 4.2.1 and migration notes moved under `ai-system/migrations/`.
- Added secret scan config, pre-commit hook, security policy, and no-secrets project rule.
- Added Turbo 2 tasks, base TypeScript config, ESLint, Prettier, Vitest, Changesets, package skeletons, Python core, and adoption guide.
- Built shared base: config, tokens, events, ledger, providers, storage interfaces, migrations, secret rules, and contract harness.
- Rewrote analysis files for Along, Crellab, myharvesthub, and Transact Store access list with evidence labels.
- Rewrote three PRDs as draft 0.1.0 with version plans and required additions.
- Added sanitized webhook replay fixtures and tests. Ran data-kit engine benchmark and recorded results.
- Updated open questions, status, QA profile, test results, and index docs.

**Key Changes:**

- Shared config schema and loader are the base for module config.
- Server config is branded and stripped from public config.
- Ledger and provider/storage contract tests now exist with a Node memory adapter.
- Analysis and PRD claims use only `owner-confirmed`, `verified-in-code`, and `unverified`.
- Workflow templates live in `ci/` for owner copy.

**Next Sprint Focus:**
Owner copy of CI workflows, Transact Store access, and Phase 2 module builds.

---

## [2026-12-25] - Template Update and Directive Set Plan

**Summary:**
Applied the real upstream `ai-system` `4.2.1` patch and prepared the plan for the directive set fixes and slice 1 builds. Verified all local gates that can run in the headless runner.

**Completed:**

- Applied upstream `4.2.1` changes to `ai-system/protocols/ui-quality-gate.md`, `ai-system/tools/registry.md`, and the `CHANGELOG.md` entry.
- Wrote the planning artifact `ai-system/planning/directive-set-slice-1-plan.md`.
- Appended sized tasks for Directive 0, A, B, and C to `ai-system/planning/task-queue.md`.
- Refreshed the index files, QA profile, test results, and status docs for the removed `ci/` folder and the new plan.

**Key Changes:**

- Frameworks docs now match real upstream `4.2.1` content.
- Directive 0 runs first, then payments, ads, and data-kit v1 builds run in parallel.
- `scripts/check-writing.mjs` fails when `ci/` is absent. The fix is open for owner review.

**Next Sprint Focus:**
Run Directive 0 fixes, then start Directives A, B, and C.

---

## [2026-12-26] - Directive 0 Fixes

**Summary:**
Completed Directive 0 tasks 0.2 to 0.8 and 0.D. Shared config and tokens now provide a light and dark default theme, host token aliases, runtime discovery, missing-alias warnings, a Tailwind v3 preset, and Tailwind v4 `@theme` output. PRDs, analysis, status, and open questions now match the directive. Full tier 3 QA passed.

**Completed:**

- Added light and dark default themes with color, spacing, radius, type, motion, and elevation tokens. Added WCAG AA contrast tests and `modules/shared/docs/default-theme.md`.
- Added `tokenAliases` and `tokenDiscovery` to shared config, token resolution, and tests for alias applied, alias missing, host override wins, and dark mode.
- Kept the Tailwind v3 preset and added generated Tailwind v4 CSS output at `modules/shared/styles/tailwind-v4.css`. Updated `docs/adoption.md` for both versions.
- Updated payments and Crellab docs to adapter id `monnify`, label `Moniepoint (Monnify)`, and `test mode only`.
- Updated the ads PRD reference base and adoption order in all three PRDs.
- Marked Transact Store analysis skipped with a planned reboot. Closed resolved items in `analysis/open-questions.md`.
- Added a missing-folder guard to `scripts/check-writing.mjs` so lint passes after `ci/` removal.
- Updated status, task queue, QA profile, test results, architecture, design, indexes, memory, and session logs.

**Key Changes:**

- Token precedence is default mode, host CSS discovery or aliases, then explicit config `tokens`.
- The module default theme is a fallback. Host design systems stay authoritative.
- The shared package manifest does not list `styles/` in `files`. The Tailwind v4 CSS file is a repo reference output until the owner approves a manifest change.

**Next Sprint Focus:**
Directive Set Slice 1 tasks A (payments v1), B (ads v1), and C (data-kit v1) after Directive 0 merges. Owner answers for open questions.

---

## [2026-12-26] - Task A1 Payments Money Module

**Summary:**
Completed Directive Set Slice 1 task A1. The payments package now has a money module that stores integer minor units, converts NGN naira and kobo, supports a fixed multi-currency table, and rejects floats, negatives, unsafe integers, and unknown currencies. Full QA passed.

**Completed:**

- Added `modules/payments/src/money.ts` with `toMinorUnits`, `fromMinorUnits`, `nairaToKobo`, `koboToNaira`, `createMoney`, `assertMinorUnits`, the currency registry, and `MoneyError`.
- Exported the money module from `modules/payments/src/index.ts` and kept `DEFAULT_CURRENCY` as `NGN`.
- Added 9 tests in `modules/payments/tests/money.test.ts` for conversion, half-up rounding, multi-currency scales, bounds, floats, negatives, and unknown currencies.
- Updated payments docs, status, task queue, indexes, test results, QA profile, architecture, decisions, and session log.

**Key Changes:**

- Money conversion uses decimal string scaling to avoid binary float rounding errors.
- Supported currencies have explicit minor-unit scales: 2 for NGN, USD, EUR, GBP, GHS, KES, ZAR, CAD, AUD, CNY, and INR; 0 for XOF and JPY; 3 for KWD and BHD.
- Minor-unit APIs reject non-integers, negatives, and unsafe integers. Major-unit conversion rounds half up.

**Next Sprint Focus:**
Tasks A2a and A2b: Paystack and Monnify provider adapters with contract tests. Directive B and C tasks remain separate branches.

---

## [2026-12-26] - Tasks A2a and A2b Payment Provider Adapters

**Summary:**
Completed Directive Set Slice 1 tasks A2a and A2b. The payments package now has Paystack and Monnify provider adapters on the shared provider interface with fake HTTP tests, raw-body signature checks, timeouts, typed errors, and contract checks. Monnify stays test mode only. Full QA passed.

**Completed:**

- Added provider helpers for HTTP requests, timeouts, response validation, and timing safe signature comparison under `modules/payments/src/providers/`.
- Added `createPaystackAdapter` with `initialize`, `verify`, `transfer`, `verify-webhook`, and `parse-webhook` operations.
- Added `createMonnifyAdapter` with `initialize`, `verify`, `verify-webhook`, and `parse-webhook` operations, token caching, major and minor unit conversion, and a test mode lock.
- Exported both adapters from `modules/payments/src/index.ts`.
- Added fake HTTP tests for both adapters and ran the shared provider contract against each supported operation.
- Updated payments docs, status, task queue, indexes, test results, QA profile, architecture, decisions, and history.

**Key Changes:**

- Both adapters return typed error codes with retry flags. Network errors, timeouts, rate limits, and provider 5xx responses are retryable.
- Paystack signs webhooks with HMAC SHA512 over the raw body. Monnify signs with SHA512 of the secret key followed by the raw body.
- Monnify reads its secret key from `metadata.secretKey` then `webhookSecret`, and its contract code from `metadata.contractCode`, until task A9 adds shared payments config.

**Next Sprint Focus:**
Task A3 webhook pipeline and replay log, and task A4a ledger service. Directive B and C tasks remain separate branches.

---

## [2026-12-26] - Tasks A3 to A.D Payments v1 Core

**Summary:**
Completed Directive Set Slice 1 tasks A3, A4a, A4b, A4c, A5, A6, A7, A8, A9, A10, A11a, A11b, A12, and A.D. The payments package now provides the full provider-neutral v1 flow: webhook pipeline and replay log, double-entry ledger and wallet service, holds and escrow, fee and commission rules, ledger invariants, bank transfer proof state machine, reconciliation, checkout, storage repositories and reference migrations, shared config, HTTP and Next.js adapters, UI components, and parity docs. Full tier 3 QA and the UI static gate passed.

**Completed:**

- Added the webhook pipeline with raw-body signature checks, parse, replay guard, route dispatch, retry backoff, and failed and duplicate fixture tests.
- Added `LedgerService` with chart accounts, idempotency keys, top-up, spend, transfer, withdrawal request, settlement, and optional overdraft policy.
- Added holds, escrow, fee rules, commission rules, and the ledger invariant suite.
- Added `BankTransferService` proof states and transitions, `reconcilePayments`, and `CheckoutService` with provider selection, fallback, confirmation, ledger posting, and events.
- Added payments storage interfaces, in-memory adapter, reference SQL and Prisma migrations, and Drizzle notes.
- Added public `payments` config and server provider settings to shared config and tests.
- Added framework-neutral HTTP handlers and a Next.js Request and Response adapter with no Next.js package import.
- Added the UI spec and React components with shared-token CSS, render tests, and static UI gate.
- Added parity docs and PRD change log entries. Updated status, task queue, project plan, architecture, design system, indexes, test plan, test results, QA profile, decisions, lessons, and session log.

**Key Changes:**

- Money and ledger values stay in integer minor units. Holds and escrow settle through the shared ledger. The provider holds the money and the kit keeps the ledger.
- Moniepoint (Monnify) stays test mode only. No Angular adapter was added in this slice.
- React 19, React DOM 19, and their types were added to the payments workspace manifest with a matching lockfile update for the UI build and render tests.
- UI checks ran in static mode because the runner has no browser. A live browser pass stays open.

**Next Sprint Focus:**
Directive B ads v1 and Directive C data-kit v1 tasks. Owner sign-off on payments parity cutover and open questions remain.

---

## [2026-12-27] - Tasks B1 to B.D Ads v1

**Summary:**
Completed Directive Set Slice 1 tasks B1, B2, B3a, B3b, B3c, B4, B5, B6, B7, B8, B9, B10, B11, B12, and B.D. The ads package now provides the full v1 flow: slot JSON Schema, fill engine, house, AdSense, Ad Manager, and fake providers, consent gate and adapters, targeting, frequency caps, tracking, HTTP and Next.js adapters, CDN script, storage repositories and reference migrations, native React renderers, admin pages, revenue readiness doc, and Along pilot guide. Full tier 3 QA and the UI static gate passed.

**Completed:**

- Added shared ads config, richer ad events, and ad storage contract additions with tests.
- Added the slot JSON Schema and validator, the fill engine with waterfall order and timeouts, and the all-skipped `all_failed` result.
- Added house, AdSense, Ad Manager, and fake providers with fake HTTP and provider contract tests.
- Added native React renderers for five placement types with a configurable `Sponsored` label, reserved space in every state, and shared-token CSS.
- Added the consent gate, Along boolean cookie adapter, category consent adapter, and GDPR and NDPR notes.
- Added viewability and click tracking with dedupe keys, page view ids, event batching, and retries.
- Added frequency caps, page, category, and locale targeting, and ad-block house fallback.
- Added HTTP handlers, a Next.js adapter with no Next.js package import, and the CDN script with lazy loading after consent.
- Added ads storage repositories, an in-memory adapter, and reference SQL and Prisma migrations.
- Added the admin service and React admin pages with a host role guard and audit log.
- Added `modules/ads/docs/revenue-readiness.md` and `modules/ads/docs/pilot-along.md`. Rewrote `modules/ads/README.md`.
- Updated status, task queue, project plan, architecture, design system, indexes, test plan, test results, QA profile, decisions, lessons, and session log.

**Key Changes:**

- Network ad code is never edited. Consent is checked before any third-party script loads.
- Native ads always carry a configurable `Sponsored` label and reserve space in every state.
- Self-serve native ads and the Angular adapter stay v2 and were not built.
- React 19, React DOM 19, and their types were added to the ads workspace manifest and lockfile for UI builds and render tests.
- UI checks ran in static mode because the runner has no browser. A live browser pass stays open.

**Next Sprint Focus:**
Directive C data-kit v1 tasks. Owner sign-off on ads manifest review, payments parity cutover, readme readiness checklist, and open questions remain.

---

## [2026-12-27] - Tasks C1 to C.D Data Kit v1

**Summary:**
Completed Directive Set Slice 1 tasks C1, C2, C3, C4, C5, C6, C6t, C7, C8, C9, C10, C11, and C.D. The data kit now provides the standalone v1 flow: engine boundary, loaders, typed profiler, JSON and YAML pipeline, `sd-chart-spec/1` charts, deterministic rule-based commentary with templates, CSV, Excel, and HTML exports, CLI, standard-library HTTP API with OpenAPI, generated TypeScript client, docs, and three sample datasets with expected output. PDF is marked v1.1. Full tier 3 QA passed.

**Completed:**

- Added the engine boundary with lazy optional Polars, DuckDB, pandas export only, and a pure Python fallback. Reran the benchmark and updated the PRD table.
- Added path and stream loaders for CSV, Excel, JSON, JSONL, and Parquet with encoding and delimiter detection, typed CSV values, limits, and clear errors.
- Added the profiler with typed JSON output and JSON Schema.
- Added the pipeline with JSON Schema checks, eight step types, step logs, and dry run.
- Added chart spec builders, validation, text summaries, and deterministic suggestions.
- Added deterministic commentary with ten insight types, English JSON templates, ranking, snapshot tests, edge tests, and a no-network and no-AI proof test.
- Added CSV, Excel, and HTML report exports with inline SVG charts, comments, tokens, and print CSS.
- Added CLI commands `profile`, `clean`, `report`, `suggest-charts`, and `serve`.
- Added the standard-library HTTP API with upload limits, file checks, no storage by default, optional bounded memory store, row scope hook, and OpenAPI from route code.
- Generated the TypeScript client from `openapi.json` and added mock-server tests while keeping `createDataKitClient`.
- Added quick start, config reference, API reference, chart spec, sample guide, three sample datasets, and expected output files.
- Updated PRD, docs status, task queue, project plan, architecture, test plan, test results, QA profile, decisions, lessons, indexes, history, and session log.

**Key Changes:**

- The standalone core makes no AI, RAG, network, or database call. Optional engines load lazily.
- Chart specs use the own format `sd-chart-spec/1` with an accessible flag and text summary.
- The API uses `ThreadingHTTPServer` and generates OpenAPI from route code. The generated client is checked for drift.
- PDF is marked v1.1. No dependency or lockfile change was made.
- v2 event sources, Angular and web components, and v3 AI and RAG were not built.

**Next Sprint Focus:**
Owner review of manifest and generate-script additions, PDF v1.1 and v2 UI work, data-kit v2 event sources and dashboard, and open owner questions.

---

## [2026-12-30] - Hardening Directive H1 to H.Final

**Summary:**
Completed hardening directive tasks H1, H2a to H2e, H3, H4, H5, H6, H7, and H.Final on `develop`. Fixed Monnify webhook verification and added known-answer tests. Added durable schema, transactions, a Postgres reference adapter, and 12 integration tests. Staged CI with a Postgres 16 service and audit step. Moved React to optional peers, shipped the Tailwind v4 CSS file, upgraded Vitest, recorded the audit risk, guarded the data-kit HTTP API, and applied owner housekeeping decisions. Full QA passed.

**Completed:**

- H1: Monnify HMAC-SHA512 raw-body verification with constant-time compare and fixed openssl known-answer tests for Monnify and Paystack. Marked Monnify `test mode only` and `unverified` and recorded the Crellab disagreement.
- H2a: Added `idempotency_keys`, `wallet_balances`, append-only ledger triggers, deferred balanced-transaction triggers, webhook uniqueness, ads dedupe constraints, Prisma raw SQL triggers, migration docs, and schema parity tests.
- H2b: Added `withTransaction` to shared and payments storage with transactional ledger, escrow, idempotency, balance row-lock checks, repeatable-read reconciliation, memory adapter rollback and serialization, and shared contracts.
- H2c: Added the `pg` Postgres reference adapter with parameterized queries and server-only database config stripped from public config.
- H2d: Added 12 gated Postgres integration tests. They passed against local Postgres 18 and skip cleanly without `DATABASE_URL`.
- H2e: Staged `ci/ci.yml` with Postgres 16 service, `DATABASE_URL`, integration test, and audit steps. `.github/workflows/` unchanged.
- H3: React and React DOM are optional peer dependencies `>=18 <20` in ads and payments; React 19 and types stay dev dependencies; smoke tests pass.
- H4: Shared package ships `styles/tailwind-v4.css` with export entry, pack test, and adoption import line.
- H5: Upgraded `vitest` and `@vitest/coverage-v8` to 5.1.2, added `audit:ci`, and recorded the accepted moderate dev-only finding in `docs/security-notes.md`.
- H6: Added data-kit API bearer token guard, public bind refusal with `--insecure`, optional CORS allowed origins, tests, warning docs, and the approved manifest change.
- H7: Applied LICENSE holder `Sotonye Dagogo` for 2026, updated open questions, myharvesthub repo and website names, security notes, PRD logs, status, task queue, and QA profile.

**Key Changes:**

- Ledger postings, balance projection, and idempotency writes share one storage transaction with a row lock on the wallet balance row.
- Default wallet balances cannot go below zero in the database. The overdraft variant is documented.
- Only authorized dependency changes were made: `pg`, `@types/pg`, patched `vitest` and `@vitest/coverage-v8`, and the React optional peer move.
- Postgres integration tests require `DATABASE_URL`; local QA used Postgres 18 and staged CI uses Postgres 16.
- The data-kit API refuses a non-loopback bind without a token unless `--insecure` is passed.
- `ci/ci.yml` is staged for the owner because agents cannot edit `.github/workflows/`.

**Next Sprint Focus:**
Owner copies `ci/ci.yml`, runs host migrations and Prisma trigger step, confirms Monnify with a real test webhook, provides real sanitized webhook samples, schedules a live browser UI pass, and handles host adoption items.

---

## [2027-01-02] - Playground Directive P1a to P.Final

**Summary:**
Completed the playground directive on `develop`. Added two static playground apps, a framework-free shared scenarios package, a browser-safe payments entry, the ads CDN build artifact, Cloudflare Pages files and docs, release exclusions, and a live Playwright and axe suite. Ran full QA and a clean-copy build check.

**Completed:**

- P1a and P1b: Added `apps/playground-shared` with a typed 26-scenario list, JSON Schema and local validator, Host A and Host B themes with light and dark values and aliases, fake sample data and local SVG images, a checklist generator, and the instance contract README. Regenerated `docs/playground-checklist.md`.
- P2a: Added `modules/payments/src/browser.ts` and `browser-runtime.ts` with pure TypeScript SHA-256 and UUID fallback. Added known-answer tests and bundle checks. Kept `node:crypto` in signature, provider, webhook, and contract code and `pg` in the Postgres adapter. Updated the PRD and open questions.
- P3a: Added `modules/ads/scripts/build-cdn.mjs` to emit `dist/cdn/sd-ads-cdn.js` with neutral same-origin endpoints. Added the artifact test and recorded the module change.
- P2b to P2d: Built the React playground with Ads, Payments, Theming, and Events and ledger tabs, fake providers, memory state, controls, layout shift meter, theme previews, ledger check, reconciliation, reset, Cloudflare files, banner, and bundle safety tests. Fixed layout shift by waiting for stylesheets before render.
- P3b: Built the plain CDN playground with blog, feed, and gallery pages, copied built CDN script, same-origin fetch shim, controls, theme switch, event log, reset, Cloudflare files, and banner.
- P4a and P4b: Added Playwright and axe tests at 375 x 812 and 1280 x 800 with an outside-origin guard, screenshots, and an honest skip fallback. Staged `ci/ci.yml` with Playwright browser install and `npm run test:playground`. `.github/workflows/` unchanged.
- P5: Added root playground build scripts, `docs/playground-deploy.md`, `_headers`, `robots.txt`, React `_redirects`, and banner text. Checked strict CSP with the exact headers in Chromium.
- P6: Added `docs/playground.md` and linked the playground from ads and payments READMEs.
- P7: Updated PRDs and change logs, open questions, status, task queue, QA profile, test plan, `docs/status.md`, `.changeset/config.json`, and `scripts/release-dry-run.mjs` to exclude private apps.
- P.Final: Ran full QA and a clean-copy `npm ci` plus both playground builds. The live browser suite passed 96 tests. Updated indexes, architecture, project plan, decisions, history, and lessons.

**Key Changes:**

- Browser-facing payments services use `sha256Hex` and `randomUUID` from `browser-runtime.ts`. The main payments entry stays unchanged.
- The ads CDN playground uses the built artifact, not a source copy.
- `vite`, `@vitejs/plugin-react`, `@playwright/test`, and `@axe-core/playwright` are the only new dependencies. React stays 19.3.1.
- Private `apps/*` packages are excluded from Changesets and release dry run.
- Strict CSP passed in Chromium with the module inline style values. Keep the check when browser or React versions change.

**Next Sprint Focus:**
Owner copies `ci/ci.yml`, creates the two Cloudflare Pages projects with the documented settings, runs `docs/playground-checklist.md` on phone and desktop, and decides the later Angular playground and custom subdomains.

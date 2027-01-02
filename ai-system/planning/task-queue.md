# Development Task Queue

> **Metadata**
> - last-updated-by: cloud-session (execute-feature playground directive P1a to P.Final)
> - last-verified-against-code: 2027-01-02
> - last-synced: 2027-01-02
> - staleness-policy: re-verify before each session

> **Overview:** Sprint-level task queue.

---

## Current Sprint

| Size | Task | Status |
|------|------|--------|
| [M] | Implement shared base configuration and token loader | [x] |
| [M] | Implement ledger, event, provider, storage, secret rules, and contract harness in shared | [x] |
| [S] | Add tooling, CI templates, Changesets, and Python core skeleton | [x] |
| [M] | Complete evidence-based analysis and open questions | [x] |
| [M] | Complete draft PRDs for ads, data-kit, and payments | [x] |
| [S] | Record QA gates, test results, status, and sync docs | [x] |
| [L] | Copy `ci/` workflows into `.github/workflows/` (owner action due runner rule) | [x] |
| [L] | Apply host migrations for payments, wallets, holds, and replay log in host projects | [ ] |
| [L] | Build ads v1 fill engine, AdSense, Ad Manager, tracking, consent, dashboard, and adapters | [x] |
| [L] | Build data-kit v1 CLI, HTTP API, pipeline, exports, and row scoping | [x] |
| [L] | Build payments v1 Paystack adapter, bank transfer flow, wallets, reconciliation, and UI | [x] |

---

## Directive Set Slice 1 Tasks

Plan details, file lists, risks, and QA plan: `ai-system/planning/directive-set-slice-1-plan.md`.
Directive 0 merged. Tasks A1 to A.D, B1 to B.D, and C1 to C.D are complete.

| Id | Size | Task | Depends on | Status |
| --- | --- | --- | --- | --- |
| 0.1 | [XS] | Confirm framework `4.2.1` content and record result | none | [x] |
| 0.2 | [L] | Build default theme with light and dark modes and contrast notes | 0.1 | [x] |
| 0.3 | [L] | Add host token aliases, runtime discovery, and alias warning | 0.2 | [x] |
| 0.4 | [M] | Add Tailwind v4 `@theme` output, keep v3 preset, add tests and adoption guide | 0.2 | [x] |
| 0.5 | [S] | Rename payments provider docs to adapter id `monnify` with label `Moniepoint (Monnify)` | 0.1 | [x] |
| 0.6 | [S] | Update ads PRD reference base for myharvesthub, Along, and Transact Store | 0.1 | [x] |
| 0.7 | [S] | Mark Transact Store analysis skipped and update adoption order in three PRDs | 0.1 | [x] |
| 0.8 | [S] | Clean up open questions to the directive list | 0.5, 0.6, 0.7 | [x] |
| 0.D | [S] | Run Directive 0 QA and update status | 0.2 to 0.8 | [x] |
| A1 | [M] | Payments money module in integer minor units | 0 | [x] |
| A2a | [M] | Paystack provider adapter and contract tests | A1 | [x] |
| A2b | [M] | Monnify test-mode provider adapter and contract tests | A1 | [x] |
| A3 | [L] | Webhook pipeline, retry, replay guard, and fixtures | A1, A2a, A2b | [x] |
| A4a | [L] | Ledger service, chart of accounts, and wallet operations | A1 | [x] |
| A4b | [L] | Holds, escrow, fee rules, and overdraft control | A4a | [x] |
| A4c | [M] | Ledger invariant test suite | A4a, A4b | [x] |
| A5 | [M] | Bank transfer fallback state machine | A4a | [x] |
| A6 | [M] | Reconciliation job and mismatch report | A4a, A4c | [x] |
| A7 | [M] | Checkout service entry point | A2a, A2b, A3, A4b, A5, A9 | [x] |
| A8 | [L] | Payments storage repositories and reference SQL and Prisma migrations | A4a, A5 | [x] |
| A9 | [M] | Payments config section in shared schema | A1, A4b | [x] |
| A10 | [M] | Payments HTTP handler set and Next.js adapter | A3, A7, A8, A9 | [x] |
| A11a | [S] | Checkout and wallet UI spec | A7, A9 | [x] |
| A11b | [L] | Checkout and wallet React components using shared tokens | A1 to A10, A11a | [x] |
| A12 | [M] | Payments parity test list and PRD disagreement log | A7, A10, A11b | [x] |
| A.D | [S] | Run Directive A QA and update status | A1 to A12 | [x] |
| B1 | [S] | Ads slot contract JSON Schema | 0 | [x] |
| B2 | [M] | Ads fill engine with waterfall order and timeouts | B1 | [x] |
| B3a | [M] | House ads provider and contract tests | B1 | [x] |
| B3b | [M] | AdSense and Ad Manager providers with consent gate | B1, B5 | [x] |
| B3c | [S] | Fake ads provider for tests | B1 | [x] |
| B4 | [L] | Native React renderers for five placement types | B1, B3a | [x] |
| B5 | [M] | Consent gate, Along cookie adapter, and GDPR and NDPR notes | B1 | [x] |
| B6 | [M] | Impression and click tracking with dedupe and batching | B1, B2 | [x] |
| B7 | [M] | Frequency caps, targeting, and ad-block fallback | B2, B6 | [x] |
| B8 | [L] | Ads HTTP API, CDN script, and Next.js adapter | B2, B6, B7 | [x] |
| B9 | [M] | Ads storage repositories and reference migrations | B1, B6, B7 | [x] |
| B10 | [L] | Ads basic admin pages with host role guard | B8, B9 | [x] |
| B11 | [S] | Ads revenue readiness doc | B1 | [x] |
| B12 | [S] | Along pilot guide | B8 | [x] |
| B.D | [S] | Run Directive B QA and update status | B1 to B12 | [x] |
| C1 | [M] | Data-kit engine boundary and benchmark rerun if engine changes | 0 | [x] |
| C2 | [L] | Data-kit loaders with streaming, encoding, and size limits | C1 | [x] |
| C3 | [M] | Data-kit profiler and typed JSON report | C1 | [x] |
| C4 | [L] | Data-kit cleaning and transform pipeline with dry run | C1 | [x] |
| C5 | [M] | Data-kit chart specs and auto-suggest | C3 | [x] |
| C6 | [L] | Rule-based commentary engine with data templates | C3, C4 | [x] |
| C6t | [S] | Data-kit no-network and no-AI proof test | C6 | [x] |
| C7 | [M] | Data-kit CSV, Excel, and HTML report exports | C3, C4, C5, C6 | [x] |
| C8 | [M] | Data-kit CLI commands `profile`, `clean`, `report`, `suggest-charts` | C1 to C7 | [x] |
| C9 | [L] | Data-kit HTTP API with OpenAPI, upload limits, and row scope hook | C1 to C7 | [x] |
| C10 | [M] | Generated TypeScript client with mock server tests | C9 | [x] |
| C11 | [M] | Data-kit docs and three sample datasets | C8, C9, C10 | [x] |
| C.D | [S] | Run Directive C QA and update status | C1 to C11 | [x] |

---

## Hardening Directive Tasks

Plan details, impact analysis, risks, and QA plan: `ai-system/planning/hardening-plan.md`.
Run H1 and H2 first. H2 may use a separate branch from H1. Run H3 to H6 after H1 and H2 merge. Run H7 last. Run H.Final after H7. Use one pull request per task. Never edit `.github/workflows/`.

| Id | Size | Task | Depends on | Status |
| --- | --- | --- | --- | --- |
| H1 | [M] | Fix Monnify webhook signature and add independent known-answer tests for Monnify and Paystack | none | [x] |
| H2a | [L] | Add idempotency, balance projection, append-only and balanced ledger triggers, webhook unique key, ads dedupe alignment, Prisma raw SQL, and schema parity test | none | [x] |
| H2b | [L] | Add `withTransaction` boundary and shared contract for memory and Postgres adapters, including persisted idempotency and row-lock balance check | H2a | [x] |
| H2c | [L] | Build Postgres reference adapter with `pg` and server-only database config | H2a, H2b | [x] |
| H2d | [L] | Add Postgres integration tests for migrations, concurrency, idempotency, replay, atomicity, append-only, balance rule, escrow, reconciliation, ads dedupe, and schema parity | H2a, H2b, H2c | [x] |
| H2e | [S] | Stage `ci/ci.yml` with Postgres 16 service, `DATABASE_URL`, and integration test step | H2d | [x] |
| H3 | [M] | Move React and React DOM to optional peer dependencies `>=18 <20` in ads and payments | H1, H2e | [x] |
| H4 | [S] | Add shared `styles` to package `files` and export `./styles/tailwind-v4.css` | H1, H2e | [x] |
| H5 | [M] | Patch `vitest` and `@vitest/coverage-v8`, run audit, add `audit:ci`, update QA profile, stage CI audit step, record accepted risks | H1, H2e | [x] |
| H6 | [M] | Add optional data-kit bearer token guard, public bind refusal with `--insecure`, CORS allowed origins option, tests, docs, and approved manifest change | H1, H2e | [x] |
| H7 | [S] | Apply owner decisions, update LICENSE, open questions, analysis, parity, security notes, PRDs, status, task queue, and QA profile | H1, H2a, H2b, H2c, H2d, H2e, H3, H4, H5, H6 | [x] |
| H.Final | [M] | Run full hardening QA, verify final done checklist, and write handoff summary | H1, H2a, H2b, H2c, H2d, H2e, H3, H4, H5, H6, H7 | [x] |

**Done when:**

- **H1:** Provider docs and Crellab handler are checked and recorded. Monnify signature rule matches the docs. Known-answer tests use hard-coded expected signatures from an external tool. Wrong secret, altered body, whitespace change, empty signature, and wrong-length signature cases pass. Monnify is marked `test mode only` and `unverified`. An open question asks for a real test webhook.
- **H2a:** SQL and Prisma define the same tables and columns for each module. Migrations reapply safely. Triggers block ledger update and delete. The deferred check fails unbalanced commits. The webhook unique key exists. Ads dedupe is aligned. The schema parity test passes.
- **H2b:** The memory adapter passes the shared transaction, idempotency, concurrency, replay, and rollback contract. Ledger and escrow use the storage transaction and persisted idempotency. Same key and same hash returns the first result. Same key and a different hash returns `idempotency_conflict`. The row lock choice is recorded in the payments PRD.
- **H2c:** The adapter implements the repository interfaces and `withTransaction`. It uses parameterized queries only. It reads the connection string from the host config object. `publicConfig` strips the database config. Library code reads no environment variable. Only `pg` and `@types/pg` are added and the lockfile is updated.
- **H2d:** All 12 integration cases pass against Postgres 16 when `DATABASE_URL` is set. Tests skip with a clear message when it is unset. Tests use no live provider.
- **H2e:** `ci/ci.yml` keeps the current Node and Python jobs, adds a Postgres 16 service and an integration step, and passes workflow lint. `.github/workflows/` is unchanged.
- **H3:** React 19 and both type packages stay in dev dependencies. Both peers are marked optional. `npm ci`, build, tests, and the UI smoke test pass. Built output imports React and does not bundle a second copy. `npm pack --dry-run` lists no React in dependencies. README and PRD change logs are updated.
- **H4:** The `npm pack --dry-run --json` test lists `styles/tailwind-v4.css`. The export resolves. The adoption guide shows the package import line.
- **H5:** `npm ci`, build, lint, typecheck, tests, and `npm run audit:ci` pass, or each remaining high finding has a written reason in `docs/security-notes.md`. The audit step is in staged `ci/ci.yml`. Only authorized dependency changes occur.
- **H6:** No token on loopback works. No token on a public host refuses. `--insecure` permits it. Wrong token gets 401. Correct token works. No CORS header appears by default. An allowed origin gets the CORS header. Warning docs and the PRD manifest approval are updated. Node and Python gates pass.
- **H7:** LICENSE holder is Sotonye Dagogo for 2026. Open questions are closed and kept as directed. The myharvesthub repo and website names are corrected. Security notes include the H2 and H5 choices. PRD change logs, status, task queue, and QA profile are updated.
- **H.Final:** Full local QA and `audit:ci` pass. Postgres tests run when `DATABASE_URL` is set, or the handoff states why not. Final done checks pass. The handoff lists tasks done, gate results, Postgres results, decisions, dependency changes, and open owner items.

---

## Playground Directive Tasks

Plan details, impact analysis, browser safety risks, UI gate mode, and QA plan: `ai-system/planning/playground-plan.md`.
Run P1a then P1b. Run P2a first for browser safety. Run P2b and P3a/P3b in parallel, then P2c and P2d. Run P4a, P4b, P5, P6, P7, then P.Final. Use one pull request per task. Never edit `.github/workflows/`.

| Id | Size | Task | Depends on | Status |
| --- | --- | --- | --- | --- |
| P1a | [M] | Build shared scenarios, JSON Schema, fake Host A and B themes, and sample data in `apps/playground-shared` | none | [x] |
| P1b | [S] | Add checklist generator and instance contract README in `apps/playground-shared` | P1a | [x] |
| P2a | [L] | Audit package exports and add browser-safe payments `./browser` entry, browser runtime helper, tests, PRD change log, and open questions | P1a | [x] |
| P2b | [L] | Build React app shell, Ads tab, Theming tab, event log, layout shift meter, and reset | P1b, P2a | [x] |
| P2c | [L] | Build React Payments tab with fake providers, webhook simulation label, escrow, bank transfer states, ledger, and reconciliation | P1b, P2a, P2b | [x] |
| P2d | [S] | Verify React bundle safety, 375 and 1280 widths, and UI gate | P2b, P2c | [x] |
| P3a | [S] | Add built ads CDN script artifact from `createAdCdnScript`, tests, PRD change log, and open questions | P1a | [x] |
| P3b | [M] | Build CDN playground app with blog, feed, and gallery pages, controls, event log, and fake providers | P1b, P3a | [x] |
| P4a | [L] | Add Playwright and axe suite, outside-origin guard, screenshots, honest skips, and root `test:playground` | P2d, P3b | [x] |
| P4b | [S] | Stage CI job in `ci/ci.yml` to install Playwright browsers and run playground tests | P4a | [x] |
| P5 | [M] | Add Cloudflare Pages build scripts, deploy doc, `_headers`, `robots.txt`, `_redirects`, and test banner | P2d, P3b | [x] |
| P6 | [S] | Write `docs/playground.md` and link playground from ads and payments READMEs | P5 | [x] |
| P7 | [S] | Update PRDs, open questions, status, QA profile, task queue, and release exclusions for `apps/*` | P5, P6 | [x] |
| P.Final | [M] | Run full playground QA, verify final done check, and write handoff summary | P1a, P1b, P2a, P2b, P2c, P2d, P3a, P3b, P4a, P4b, P5, P6, P7 | [x] |

**Done when:**

- **P1a:** The scenario schema validates all ads, payments, and theming scenarios. Host A and Host B themes have light and dark values and alias maps. Sample data uses fake names and no remote images. The package has no framework code.
- **P1b:** The generator writes `docs/playground-checklist.md` from scenario data. `apps/playground-shared/README.md` lists mount points, event log hook, reset hook, and theme hook for a new stack instance.
- **P2a:** `modules/payments` exports `./browser` with money, ledger, wallet, escrow, checkout, bank transfer, reconciliation, UI, and memory adapter, and without signature verification or Postgres. Ads exports are audited. Bundle guard and known-answer hash tests pass. Every module change is recorded in the payments PRD change log and open questions.
- **P2b:** The React app has the top bar, test banner, tabs, five placements in mocks, ad controls, local fake network unit label, event log, layout shift meter, reset, and theme comparison. All ads and theming scenarios run.
- **P2c:** All payments scenarios run with fake Paystack and test-mode-only fake Monnify. The webhook simulation shows "Signature check is covered by the unit tests." Ledger balance, escrow, bank transfer states, double-click idempotency, and reconciliation mismatch report work. Module UI components are used.
- **P2d:** Built React output has no `node:crypto`, `pg`, `node:buffer`, `node:assert`, or postgres adapter. The app works at 375 px and 1280 px. UI gate results are recorded with the mode used.
- **P3a:** The ads build writes a standalone CDN file from `createAdCdnScript`. The artifact test passes. The ads PRD change log and open questions record the build change.
- **P3b:** The CDN app build copies the real built ads file. Blog, feed, and gallery pages mount slots from config. Consent, ad-block, theme, reset, event log, local fake network, and banner work. No outside request occurs. The README states payments CDN is out of scope.
- **P4a:** Tests cover every P4 check at 375 and 1280 widths, fail on an outside-origin request, save screenshots, and print a clear skip list when `browser.available` is false. Root `test:playground` exists.
- **P4b:** `ci/ci.yml` installs Playwright browsers and runs `npm run test:playground`. Workflow lint passes. `.github/workflows/` is unchanged.
- **P5:** `build:playground-react` and `build:playground-cdn` build dependencies first. Both apps build from a clean clone with documented commands. Headers, robots, redirects, and banner are in output. Any CSP conflict is flagged.
- **P6:** `docs/playground.md` covers purpose, local run, tests, scenarios, and stack instance steps. Ads and payments READMEs link the playground as UI acceptance test.
- **P7:** PRDs record the playground acceptance test and module changes. Open questions add Angular later, custom subdomains later, and keep the live browser pass open. Status, task queue, and QA profile are updated. Changesets and release dry run ignore `apps/*`.
- **P.Final:** Clean clone builds, bundle scans, outside-origin checks, deploy file checks, banner checks, and release exclusion pass. Browser tests pass or skip honestly with details. Handoff lists tasks, gates, browser run and skip details, module changes, dependency changes, and owner items.

---

## Completed This Sprint

| Task | Completed |
|------|-----------|
| Bootstrap project and create module PRDs | 2026-12-21 |
| Corrective directive Tasks 0 to 6 and `docs/status.md` | 2026-12-23 |
| Template update to real upstream `4.2.1` and directive set slice 1 plan | 2026-12-25 |
| Directive 0 fixes, tasks 0.2 to 0.8 and 0.D | 2026-12-26 |
| Task A1 payments money module | 2026-12-26 |
| Tasks A2a and A2b payments provider adapters | 2026-12-26 |
| Tasks A3 to A.D payments v1 core, config, HTTP, UI, parity, and QA | 2026-12-26 |
| Tasks B1 to B.D ads v1 core, providers, consent, tracking, UI, adapters, storage, admin, docs, and QA | 2026-12-27 |
| Tasks C1 to C.D data-kit v1 core, CLI, API, client, docs, samples, and QA | 2026-12-27 |
| Hardening directive tasks H1 to H.Final: webhook HMAC fix, schemas, transactions, Postgres adapter and integration tests, staged CI, React peers, Tailwind CSS pack, dependency audit, API guard, housekeeping, and QA | 2026-12-30 |
| Playground directive tasks P1a to P.Final: shared scenarios, browser-safe payments entry, React and CDN playgrounds, Playwright and axe suite, Cloudflare files, docs, module changes, release exclusions, and QA | 2027-01-02 |

# Status

Last updated: 2026-12-27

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

## QA gates

| Gate                  | Status          | Notes                                                                                                                                                                                             |
| --------------------- | --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Install from lockfile | passed          | `npm ci` completed from the lockfile.                                                                                                                                                             |
| Build                 | passed          | `npm run build` in all 4 packages.                                                                                                                                                                |
| Typecheck             | passed          | `npm run typecheck` in all 4 packages.                                                                                                                                                            |
| Lint                  | passed          | ESLint, Ruff, writing check (224 files), and client secret check passed.                                                                                                                          |
| Format check          | passed          | Prettier and Ruff format checks passed.                                                                                                                                                           |
| Unit tests            | passed          | 234 TypeScript tests and 74 Python tests passed. Shared 44 tests across 8 files, payments 94 across 15 files, ads 89 across 13 files, data-kit client 7 across 2 files. Python core has 74 tests. |
| Contract tests        | passed          | 3 shared contract tests and 5 ads contract tests passed. Payments adapters run the provider contract inside their 19 provider tests.                                                              |
| Workflow lint         | passed          | `actionlint` found no issues in `.github/workflows/`.                                                                                                                                             |
| Secret scan           | passed          | Gitleaks 8.30.1 found no leaks in 18 commits or the worktree.                                                                                                                                     |
| Release dry run       | passed          | Changesets status and `npm pack --dry-run` passed. No package was published.                                                                                                                      |
| UI quality gate       | passed (static) | No app UI files were added by Directive C. The HTML report has static accessibility checks in Python tests. Payments and ads static UI checks still pass; a live browser pass remains open.       |

## What is open

- Directive 0 tasks are done. Directive Set Slice 1 tasks A1 to A.D, B1 to B.D, and C1 to C.D are done.
- The module default theme is a fallback. Host design systems stay the authority.
- Transact Store analysis is skipped. The reboot is planned and greenfield.
- Moniepoint (Monnify) uses adapter id `monnify` and stays `test mode only` until the owner confirms a live transaction.
- Reference payments SQL and Prisma migrations cover payments, wallets, holds, processed webhook events, transfer proofs, and withdrawal requests. Hosts still need to apply them.
- Reference ads SQL and Prisma migrations live under `modules/ads/migrations/`. Hosts still need to apply them.
- The parity test list is green for the current fixtures and code. Owner sign-off on myharvesthub cutover and sanitized live samples remains open.
- Ads v1 is built and tests use fake providers and fake HTTP. No live network call ran. A live browser UI pass remains open.
- Ads self-serve advertiser flow and the Angular adapter are v2 work and were not built.
- Data-kit v1 CLI, HTTP API, Python core, and TypeScript client are built. Angular and web components, event sources, scheduled reports, and the dashboard are v2. AI, RAG, question answering, and generated query display are v3.
- Data-kit PDF export is v1.1. The HTML report has print CSS for host or browser print to PDF.
- Data-kit optional engines Polars, DuckDB, and pandas were installed in the runner only. They are not package dependencies or lockfile changes. Parquet needs optional Polars. The core falls back to pure Python when engines are absent.
- Data-kit database and REST source adapters are not built in v1 because the core makes no network call. Hosts supply files, streams, or read-only exports.
- The shared package manifest does not list `styles/` in `files`. The Tailwind v4 CSS file is a repo reference output until the owner approves a manifest change.
- React 19, React DOM 19, and their types were added to `modules/ads/package.json` and `package-lock.json` for the ads UI build and render tests. Review this manifest and lockfile change before merge.
- Local commit, push, and PR creation are forbidden by the system rules for this session. The edited files are ready for the runner or owner to commit.

## What needs the owner

See `analysis/open-questions.md` for the full list.

1. Copyright holder in `LICENSE`.
2. npm and PyPI package names or scopes.
3. Moniepoint (Monnify) naming check with the provider dashboard and approval for live access.
4. Confirmation that `sotonye-dagogo-dev/harvesthub-reboot` is the canonical myharvesthub repo.
5. Sanitized real webhook payload samples from myharvesthub and Crellab.
6. AdSense approval, policy pages, and consent pages for each host.
7. CI workflow ownership and future `.github/workflows/` changes.
8. Approval for the React 19 and React DOM 19 additions to the ads workspace manifest and lockfile.

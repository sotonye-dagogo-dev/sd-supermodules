# Development Task Queue

> **Metadata**
> - last-updated-by: cloud-session (execute-feature C1 to C.D, sync-context, and update-ai-system)
> - last-verified-against-code: 2026-12-27
> - last-synced: 2026-12-27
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

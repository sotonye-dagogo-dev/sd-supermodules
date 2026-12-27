# Repository Map

> **Metadata**
> - last-updated-by: cloud-session (execute-feature C1 to C.D, sync-context, and update-ai-system)
> - last-verified-against-code: 2026-12-27
> - staleness-policy: auto-regenerable

> **Overview:** One line per directory and key file.

---

| Path | Purpose | Owner Module |
| --- | --- | --- |
| `ai-context.md` | 30-second project orientation | `ai-system` |
| `analysis/` | Evidence-based host repo analysis and open questions | `ai-system` |
| `.github/workflows/` | CI, release, and agent runner workflows copied by the owner | `ai-system` |
| `docs/adoption.md` | Host install, config, theme CSS, Tailwind v3 and v4, aliases, migrations, and Renovate example | `shared` |
| `docs/status.md` | Current done, open, owner needs, and QA status | `ai-system` |
| `modules/ads/` | Ads package: slot schema, fill engine, providers, consent, targeting, tracking, repositories, HTTP and Next.js adapters, CDN script, native UI, admin pages, styles, reference migrations, docs, PRD, tests, and README | `ads` |
| `modules/data-kit/` | Data kit Python core, CLI, HTTP API, OpenAPI, generated TypeScript client, JSON Schemas, docs, three sample datasets with expected output, PRD, benchmark, and tests | `data-kit` |
| `modules/payments/` | Payments package: money, providers, webhook pipeline, ledger, wallets, escrow, bank transfer, reconciliation, checkout, HTTP and Next.js adapters, React UI, migrations, docs, PRD, and tests | `payments` |
| `modules/shared/` | Shared base source, tests, default theme docs, Tailwind v4 CSS output, reference migrations, and README | `shared` |
| `scripts/` | Writing check, client secret check, workflow lint, hooks setup, and release dry run | `ai-system` |
| `ai-system/migrations/` | Framework migration notes moved out of repo root | `ai-system` |
| `ai-system/testing/qa-profile.md` | Environment and gate facts | `ai-system` |
| `ai-system/testing/test-results.md` | Latest test run snapshot | `ai-system` |
| `ai-system/index/state.md` | Current project state | `ai-system` |
| `ai-system/planning/directive-set-slice-1-plan.md` | Plan for the directive set fixes and slice 1 builds | `ai-system` |
| `ai-system/system-architecture.md` | System architecture and layers | `ai-system` |
| `ai-system/project-context.md` | Project goals and constraints | `ai-system` |

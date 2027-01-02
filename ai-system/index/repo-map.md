# Repository Map

> **Metadata**
> - last-updated-by: cloud-session (execute-feature playground directive P1a to P.Final, sync-context, and update-ai-system)
> - last-verified-against-code: 2027-01-02
> - staleness-policy: auto-regenerable

> **Overview:** One line per directory and key file.

---

| Path | Purpose | Owner Module |
| --- | --- | --- |
| `ai-context.md` | 30-second project orientation | `ai-system` |
| `analysis/` | Evidence-based host repo analysis and open questions | `ai-system` |
| `.github/workflows/` | CI, release, and agent runner workflows copied by the owner | `ai-system` |
| `ci/ci.yml` | Staged CI workflow with Postgres 16 service, Playwright browser install, `npm run test:playground`, and dependency audit step for owner copy into `.github/workflows/` | `ai-system` |
| `docs/adoption.md` | Host install, config, theme CSS, Tailwind v3 and v4 package import, aliases, migrations, and Renovate example | `shared` |
| `docs/security-notes.md` | Accepted dependency audit risk and H2 database design choices | `ai-system` |
| `docs/status.md` | Current done, open, owner needs, and QA status | `ai-system` |
| `docs/playground.md` | Playground purpose, local run, tests, scenarios, browser safety, deploy link, and new stack instance steps | `ai-system` |
| `docs/playground-deploy.md` | Cloudflare Pages project settings, headers, CSP check note, owner steps, and custom subdomain note | `ai-system` |
| `docs/playground-checklist.md` | Generated 26-scenario manual checklist for the owner phone and desktop pass | `ai-system` |
| `apps/playground-shared/` | Private framework-free package: scenarios, JSON Schema, local validator, Host A and B themes, sample data, images, checklist generator, and instance contract | `playground` |
| `apps/playground-react/` | Private Vite and React app with Ads, Payments, Theming, and Events and ledger tabs, fake providers, memory state, layout shift meter, Cloudflare files, and tests | `playground` |
| `apps/playground-cdn/` | Private plain HTML, CSS, and JavaScript app with blog, feed, and gallery pages, local fetch shim, controls, event log, copied ads CDN artifact, Cloudflare files, and tests | `playground` |
| `apps/playground-tests/` | Private Playwright and axe suite at 375 x 812 and 1280 x 800, outside-origin guard, screenshots, honest skip fallback, and static server helpers | `playground` |
| `modules/ads/` | Ads package: slot schema, fill engine, providers, consent, targeting, tracking, repositories, HTTP and Next.js adapters, CDN script and built `dist/cdn/sd-ads-cdn.js` artifact, native UI, admin pages, styles, reference migrations, docs, PRD, tests, and README | `ads` |
| `modules/data-kit/` | Data kit Python core, CLI, HTTP API, OpenAPI, generated TypeScript client, JSON Schemas, docs, three sample datasets with expected output, PRD, benchmark, and tests | `data-kit` |
| `modules/ads/src/` | Ads package core | `ads` |
| `modules/payments/` | Payments package: money, providers, webhook pipeline, ledger, wallets, escrow, bank transfer, reconciliation, checkout, browser-safe `./browser` entry with TypeScript SHA-256 and UUID fallback, PostgreSQL reference adapter, HTTP and Next.js adapters, React UI, migrations, docs, PRD, and tests | `payments` |
| `modules/shared/` | Shared base source, tests, default theme docs, Tailwind v4 CSS output, reference migrations, and README | `shared` |
| `scripts/` | Writing check, client secret check, workflow lint, hooks setup, and release dry run | `ai-system` |
| `ai-system/migrations/` | Framework migration notes moved out of repo root | `ai-system` |
| `ai-system/testing/qa-profile.md` | Environment and gate facts | `ai-system` |
| `ai-system/testing/test-results.md` | Latest test run snapshot | `ai-system` |
| `ai-system/index/state.md` | Current project state | `ai-system` |
| `ai-system/planning/directive-set-slice-1-plan.md` | Plan for the directive set fixes and slice 1 builds | `ai-system` |
| `ai-system/system-architecture.md` | System architecture and layers | `ai-system` |
| `ai-system/project-context.md` | Project goals and constraints | `ai-system` |

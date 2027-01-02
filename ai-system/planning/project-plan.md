# Project Plan

> **Metadata**
> - last-updated-by: cloud-session (execute-feature playground directive P1a to P.Final, sync-context, and update-ai-system)
> - last-verified-against-code: 2027-01-02
> - staleness-policy: re-verify if project scope or phase changes

> **Overview:** High-level feature checklist organized by development phase for `sd-supermodules`.

---

## Phase 1 - Foundation & Bootstrap
- [x] Repository structure and monorepo conventions established
- [x] AI system v4 integration and project bootstrap completed
- [x] Module PRDs created for ads, data-kit, and payments, then rewritten as complete drafts
- [x] Shared base implementation: config, tokens, events, ledger contract, provider interface, storage interface, secret rules, contract harness
- [x] Tooling, package skeletons, Python core skeleton, Changesets, and CI templates
- [x] Evidence-based analysis for Along, Crellab, myharvesthub, and Transact Store access list
- [x] Open questions updated
- [x] Directive 0 fixes: default light and dark theme, token aliases and discovery, Tailwind v3 and v4 output, PRD reference updates, and open question cleanup

## Phase 2 - Core Modules
- [x] Payments v1: Paystack and test-mode Monnify adapters, bank transfer flow, webhook pipeline, ledger, wallets, holds, escrow, fees, reconciliation, checkout, storage and migrations, config, HTTP and Next.js adapters, UI, and parity list
- [x] Ads v1: fill engine, AdSense, Ad Manager, house ads, tracking, consent, labels, dashboard, adapters, storage, and docs
- [x] Data-kit v1: load, clean, profile, chart, deterministic commentary, export, CLI, HTTP API, TS client, row scoping
- [x] Playground directive: shared scenarios, React and CDN playgrounds, browser-safe payments entry, ads CDN artifact, Cloudflare files, Playwright and axe suite, docs, release exclusions, and staged CI
- [ ] Ads v2: self-serve native ads, advertiser accounts, campaigns, moderation, budgets, targeting, reports, payments link

## Phase 3 - Host Integration & Pilot Adoption
- [x] Copy `ci/` workflows into `.github/workflows/` as an owner action
- [ ] Pilot adoption in Crellab (payments, test mode) and Along (ads)
- [ ] myharvesthub adoption after owner sign-off on the green parity list and sanitized live samples
- [ ] Transact Store reboot after stack review. Analysis is skipped and it is a greenfield consumer.
- [ ] Data-kit v2 event sources, scheduled reports, dashboard, Angular and web components
- [ ] Data-kit v3 enhanced tier with optional AI and RAG, generated query display
- [ ] Payments v2: Moniepoint (Monnify), adapter id `monnify`, live after owner confirmation, subscriptions, split payments, payouts

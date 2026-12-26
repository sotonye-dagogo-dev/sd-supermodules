# Project Plan

> **Metadata**
> - last-updated-by: cloud-session (execute-feature A2a and A2b)
> - last-verified-against-code: 2026-12-26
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
- [ ] Payments v1: Paystack and Monnify adapters done. Bank transfer flow, webhooks, ledger, wallets, reconciliation, checkout and wallet UI pending.
- [ ] Ads v1: fill engine, AdSense, Ad Manager, house ads, tracking, consent, labels, dashboard, adapters
- [ ] Data-kit v1: load, clean, profile, chart, deterministic commentary, export, CLI, HTTP API, TS client, row scoping
- [ ] Ads v2: self-serve native ads, advertiser accounts, campaigns, moderation, budgets, targeting, reports, payments link

## Phase 3 - Host Integration & Pilot Adoption
- [x] Copy `ci/` workflows into `.github/workflows/` as an owner action
- [ ] Pilot adoption in Crellab (payments, test mode) and Along (ads)
- [ ] myharvesthub adoption after the parity test list passes
- [ ] Transact Store reboot after stack review. Analysis is skipped and it is a greenfield consumer.
- [ ] Data-kit v2 event sources, scheduled reports, dashboard, Angular and web components
- [ ] Data-kit v3 enhanced tier with optional AI and RAG, generated query display
- [ ] Payments v2: Moniepoint (Monnify), adapter id `monnify`, live after owner confirmation, subscriptions, split payments, payouts

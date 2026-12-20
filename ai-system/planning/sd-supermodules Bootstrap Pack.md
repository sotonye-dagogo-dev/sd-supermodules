# sd-supermodules Bootstrap Pack

One pack for the first pass. It has a bootstrap directive, a skeleton PRD, and three concept patches (ads, data kit, payments). Feed the directive first. Then feed the skeleton PRD. Then feed one concept patch per module.

**Writing rule for all files made from this pack:** ASD-STE100 style. Short sentences. Simple words. Active voice. No em dashes.

## Why a skeleton plus patches

The skeleton PRD holds what is the same for all modules (rules, structure, quality bar). Each concept patch holds only what is different for one module. For a new module later, write one new patch. The model fills the skeleton from the patch and then owns the PRD. The model edits the PRD as it learns from the repos. Do not regenerate the PRD by hand.

---

## Part 1: Bootstrap directive

**Goal.** Create the `sd-supermodules` repo from `default-template` and the `.ai-system` framework. The repo holds reusable modules for many projects. Build the shared base first. Do not build module features in this pass.

**Context.** The owner has many projects on many stacks. Some use Next.js. Some use Angular. Others use Python, Laravel, Spring Boot or .NET. Each module is built once and used by many projects. A fix in one place must reach every project.

### Repo rules

1. Use a monorepo. One folder per module under `modules/`.
2. Each module has a core, adapters, a config schema, docs, and tests.
3. The core has logic only. It has no UI and no framework code.
4. An adapter wraps the core for one stack. Start with TypeScript (web, Next.js, Angular), an HTTP API, and a CDN script. Add Python, Laravel, Spring Boot and .NET later.
5. Define contracts first. Use JSON Schema or OpenAPI. Generate adapter types from the contracts.
6. A module owns no database. It defines a storage interface. The host project supplies the storage.
7. A module takes provider keys from the host (bring your own key). The module never stores secrets.
8. Every module works with defaults and no config (more like config with defaults that can be customized if need be with a custom config file(s) or through the same file(s)). Config changes behavior, theme and providers.
9. UI components read design tokens (CSS variables). The default token set is the owner’s design system. A host maps its own tokens in config.
10. Every module has docs: quick start, config reference, and one example per supported stack.

### Shared base to build in this pass

- Monorepo tooling, lint, format, and test setup.
- Config system: one schema format, one loader, validation with clear errors.
- Design token layer: default tokens, mapping config, theme tests.
- Event contract: typed events that modules emit. The data kit reads them.
- Ledger contract: double-entry record types. Payments owns them. Other modules may read them.
- Provider interface pattern: one shape for ad networks, payment providers and AI providers.
- Release pipeline: semantic versioning, changelogs, package publishing per stack, and automatic update PRs for host projects (Renovate or Dependabot).
- Contract tests: one test suite that every adapter must pass.

### Distribution

Host projects install a pinned version. A new release opens an update PR in each host. A host without a package manager uses the API service or the CDN script. Do not use git submodules or copy-paste sync.

### Analysis pass (existing projects)

Read each existing repo. Do not change them. For each repo, write `analysis/<repo>.md` with:

1. Stack and versions.
2. Code for ads, payments, wallets, data analysis, and config that could move into a module.
3. What is proven in production and what is only tested.
4. Design system and token source.
5. Conflicts with the shared rules above.
6. Risks and open questions.

Repos to read first: myharvesthub, Crellab, Along, Transact Store. Add others when the owner names them.

Prefer proven behavior over cleaner structure. If two repos disagree, state both and pick the proven one.

### Flag rule

If you find a conflict, a risk, or a missing fact, do not guess. Add it to `analysis/open-questions.md`. The owner reviews that file with a planning assistant. Then you update the PRDs.

### Done when

- The repo builds and tests pass in CI.
- The shared base exists with docs and tests.
- Three module folders exist with the skeleton PRD filled from each concept patch.
- Analysis files exist for the first four repos.
- `analysis/open-questions.md` lists every flag.

---

## Part 2: Skeleton PRD

Copy this once per module as `modules/<name>/PRD.md`. Fill it from the concept patch. Update it as the analysis pass finds facts. Keep it short and exact.

```
# <Module name> PRD
Status: draft | reviewed | building
Version:
Last updated:

## 1. Purpose
One paragraph. What the module does and why.

## 2. Users and host projects
Who uses it. Which projects adopt it first. Pilot project.

## 3. Goals and non-goals
Goals: measurable.
Non-goals: what this version does not do.

## 4. Capabilities
Table: capability | version (v1, v2, later) | priority | notes.

## 5. Architecture
Core, adapters, contracts, providers, storage interface, events.

## 6. Config
Schema summary. Defaults. Examples.

## 7. Theming and UI
Tokens used. Components. How a host overrides them.

## 8. Stack support
Table: stack | adapter | status | owner of tests.

## 9. Data and events
Events emitted. Events consumed. Data the host must store.

## 10. Security and compliance
Threats. Rules. Legal points to check.

## 11. Quality bar
Test types. Coverage rule. Performance targets. Accessibility.

## 12. Docs
What docs ship. Where.

## 13. Milestones
Milestone | scope | exit check.

## 14. Reference code
Existing code to learn from. Status: proven or tested only.

## 15. Adoption plan
Order of host projects. Migration steps per host.

## 16. Risks and open questions
Linked to analysis/open-questions.md.

## 17. Change log
Date | change | reason.
```

**Skeleton rules.** Every capability must have a version label. Every claim about existing code must name the repo and file. Mark each claim as proven or tested only. Do not add a capability that the concept patch does not support. Add it to open questions instead.

---

## Part 3: Concept patch, Ads module

**Name:** `ads`

**Purpose.** Let any host project earn revenue from ads. The module fills ad slots from several sources and renders them in the host’s own style.

**Why first.** The owner needs the projects to earn money. Ads is the shortest path.

### Ad sources (providers)

1. Google AdSense. Free to join. Revenue share. Needs approval, a live site, real content and policy compliance. Google controls the ad code. The host cannot restyle it or make it a native post. Use it for display slots only.
2. Google Ad Manager (free tier). More control. Can host direct deals and mix networks.
3. Other networks behind the same provider interface.
4. Self-serve native ads. Advertisers make campaigns. The module renders them as native items. The owner keeps all revenue.
5. House ads. The owner’s own promotions. Used as a fallback and to fill empty slots.

### Placements

Feed post. Comment-section item. Gallery or product-grid card. Banner. Sidebar. The host marks a slot. The module picks what fills it. Selection uses a configured waterfall or auction.

### Core features

- Slot definition and fill logic.
- Impression and click tracking with de-duplication.
- Frequency caps.
- Simple targeting: page, category, locale.
- Clear “Sponsored” label.
- Consent handling for GDPR and NDPR.
- Ad-block fallback to house ads.
- Admin dashboard: slots, campaigns, reports.
- Events sent to the data kit.

### Version plan

- **v1:** slots, AdSense and Ad Manager providers, house ads, tracking, consent, labels, basic dashboard. Pilot: Along.
- **v2:** self-serve native ads. Advertiser accounts, campaign builder, review and moderation, budgets, targeting, reports. Advertiser top-ups and publisher payouts use the payments module.
- **Later:** auctions, audience segments, creative testing.

### Constraints

- Respect network policies. Never edit network ad code. Never place network ads in ways the policy forbids.
- Native ads must be clearly labeled as ads.
- The module owns no database. The host stores campaigns and events through the storage interface.
- Revenue depends on traffic. Add a revenue readiness checklist: content volume, traffic level, policy pages, consent flow.

### Reference code to analyze

Any ad or sponsored-content code in Along, Crellab, myharvesthub and Transact Store. Feed, comment and gallery patterns. Also note good open-source ad servers for design ideas only. Check licenses before any reuse.

### Adoption order

Along first. Then Crellab, myharvesthub, and others.

---

## Part 4: Concept patch, Data analysis kit

**Name:** `data-kit`

**Purpose.** One engine to load, clean, analyze and report on data. It works on its own with any dataset. It also works inside projects.

### Two tiers

1. **Standalone tier (no AI, no project).** The user loads a dataset from any source (CSV, Excel, JSON, Parquet, database link, API). The kit profiles it, cleans it, charts it, and writes rule-based commentary. Examples: “Revenue grew 12% month over month.” “3 outliers found in column X.” “Column Y has 18% missing values.” Commentary comes from templates plus statistics: trend, seasonality, outliers, correlation, distribution change, missing data. The same input must give the same text.
2. **Enhanced tier (optional).** An AI provider reads the computed facts and adds deeper comments, answers questions, and suggests cleaning steps. Send statistics, not raw rows, when possible. RAG is one optional enhancer behind the same interface. The kit never depends on it.

**Rule:** AI may add to the analysis. AI never replaces it.

### Engine

DuckDB for SQL and large files. Polars for in-memory work. pandas only as an export for compatibility. The model must test this choice on real sample data and record results in the PRD.

### Capabilities

- Sources through adapters: files, databases, REST APIs, module event streams.
- Pipeline steps in config: profile, clean, transform, join, aggregate.
- Charts as specs, so any UI can draw them.
- Scheduled reports. Export to CSV, Excel and PDF.
- Embeddable dashboard component that uses design tokens.
- Headless API for other stacks.
- CLI.
- Row-level scoping so one tenant never sees another tenant’s data.

### Delivery

Python core. CLI. HTTP API. Package. Angular UI. Web component or React component for other hosts.

### Version plan

- **v1:** standalone tier with load, profile, clean, chart, rule-based commentary, export. CLI and API.
- **v2:** module event sources (ads, payments), scheduled reports, embeddable dashboard.
- **v3:** enhanced tier with provider interface, question answering, optional RAG.

### Constraints

- Read-only access to host data by default.
- No owned database.
- Large files must not load fully into memory.
- Show the generated query for any AI-written query.

### Reference code to analyze

Any analytics, reporting or dashboard code in the owner’s projects. The owner’s RAG work, for the optional enhancer. Existing data-kit notes in the career progression plan.

---

## Part 5: Concept patch, Payment processing kit

**Name:** `payments`

**Purpose.** A provider-neutral payments layer with wallets. A host calls one API. The kit handles the provider.

### Providers (adapters)

Paystack. Moniepoint. Bank transfer and virtual accounts. Flutterwave and Stripe later. The host supplies keys. Provider choice is config.

### Core flows

Checkout. One-time charge. Subscriptions. Refunds. Payouts. Split payments for marketplaces (commission).

### Webhooks

Signature check. Idempotency keys. Retry with backoff. Replay log. Harden this first. Most payment bugs are here.

### Wallets (in v1)

The core is a **double-entry ledger**. Every movement is a debit and a credit. Balances come from the ledger. Build on it:

- User, merchant and platform wallets.
- Top-up, spend, transfer, withdrawal.
- Holds and escrow, for marketplace jobs.
- Multi-currency. NGN is the default.
- Fee and commission rules in config.

### Safety rules

- Store money as integers.
- Immutable audit trail.
- Reconciliation job: ledger against provider reports.
- Rate limits.
- Replay tests with real webhook payloads.
- The provider holds the money. The kit keeps the ledger only. Do not design a product that holds customer funds. Flag any point where the design drifts toward custody.

### Version plan

- **v1:** Paystack adapter, bank transfer fallback, webhooks, ledger, wallets, checkout and wallet UI, reconciliation. Pilot: Crellab.
- **v2:** Moniepoint live, subscriptions, split payments, payouts.
- **Later:** more providers, advanced escrow, reporting through the data kit.

### Reference code and status

- **myharvesthub:** Paystack in live mode with a bank transfer fallback. Confirmed working in real use. Use as the proven base for flow and webhooks.
- **Crellab:** Paystack and Moniepoint connected. Both in test mode. Config approach may be better. Use for config structure. Do not mark as proven.
- Where the two disagree, prefer proven behavior. Combine myharvesthub flow with Crellab config where it is safe.
- Moniepoint stays marked test mode only until the owner confirms a live transaction.

### Adoption order

Crellab first for the pilot of the new module. Then myharvesthub (replace its own code only after parity tests pass). Then Transact Store and others.

---

## Build order after bootstrap

1. Shared base: config, tokens, events, ledger contract, release pipeline.
2. Payments v1 (ledger first).
3. Ads v1.
4. Data kit v1.
5. Pilot adoption: Along for ads, Crellab for payments.

The three modules can progress in parallel after step 1. Each milestone ends with passing contract tests and updated docs.

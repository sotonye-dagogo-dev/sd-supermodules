# sd-supermodules Directive Set: Fixes and Build Slice 1

Four directives. Feed **Directive 0** first. When it merges, feed **A, B, and C** in parallel, one per assistant run.

Writing rule for all work: ASD-STE100 style. Short sentences. Simple words. Active voice. No em dashes.

## Rules for every directive

1. The repo is public. Never write secrets, key names, key values, or attack details in any file.
2. Do not invent. Every claim about an existing project names repo, file, and line or symbol. Use only these labels: `owner-confirmed`, `verified-in-code`, `unverified`.
3. Read host repos only. Do not change them. Adoption work is a later directive.
4. If a choice needs the owner, add it to `analysis/open-questions.md` and continue with a safe default.
5. One PR per task. Small commits. Run the full local QA before each PR: install from lockfile, build, typecheck, lint, format, unit tests, contract tests, secret scan, writing check.
6. Change only the files your directive owns. If you need a change in `modules/shared`, make it a separate small PR named `shared: <reason>`. Another directive may be running.
7. Update the module PRD change log and `docs/status.md` at the end.
8. The host project’s design system is authoritative. Modules adapt to it. The module default theme is only a fallback.
9. Owner-confirmed facts: myharvesthub uses Paystack in live mode with a bank transfer fallback, and it works in real use. Crellab has Paystack and a Moniepoint connection in test mode. The Crellab code names the second provider `Monnify`. The Monnify gateway belongs to Moniepoint, so treat it as one provider with two names. Record the owner check in open questions.
10. Transact Store will be rebooted. Do not analyze the old repo. Treat the reboot as a greenfield consumer of all modules.

---

# Directive 0: Fixes before build

Owner: the assistant that runs first. Nothing else starts until this merges.

### 0.1 Framework label

The repo says `4.2.1`. Upstream says `4.2.0`. Set `VERSION`, `ai-context.md`, and `CHANGELOG.md` back to `4.2.0` unless the real 4.2.1 patch is applied. Do not label a version without its content. Add the question to open questions.

### 0.2 Default theme from the design pack

The host design system is the authority. Build the module fallback with the ai-system design pack (`skills/packs/design`) and `protocols/ui-quality-gate.md`.

1. Replace the neutral token set in `modules/shared/src/tokens/` with a designed default. It must have light and dark modes, an accessible contrast ratio (WCAG AA for text), a spacing scale, a radius scale, a type scale, motion durations, and elevation levels.
2. Record the design choices in `modules/shared/docs/default-theme.md`. Include the contrast results.
3. Run the UI quality gate on the default theme. Fix findings.

### 0.3 Host token discovery and aliases

Add to the shared config:

1. An **alias map**: module token name to host CSS variable name. Example: module `--color-primary` maps to host `--color-accent`.
2. A **discovery option**: the module reads host CSS variables at runtime and falls back to the default theme for any token with no alias.
3. A validation step that warns when an alias points to a missing variable.
4. Tests for: alias applied, alias missing, host override wins over default, dark mode.

### 0.4 Both Tailwind versions

Two hosts use Tailwind v4 (`@theme` in CSS, no config file). One host uses v3 (`tailwind.config.ts`).

1. Keep the v3 preset.
2. Add a v4 output: a generated CSS file with an `@theme` block that maps to the module tokens.
3. Add tests that read both outputs.
4. Add a short guide in `docs/adoption.md` for each version.

### 0.5 Provider name

Rename Crellab provider references in the payments PRD and analysis files to adapter id `monnify`. Show the label “Moniepoint (Monnify)” in docs. Keep the status `test mode only`. Keep the open question for the owner to check the dashboard.

### 0.6 Ads PRD reference base

Update `modules/ads/PRD.md`:

1. myharvesthub ad code is the v1 base for house and direct ads: `app/api/ads/route.ts`, `app/api/ads/active/route.ts`, `app/ad-application/page.tsx`, `app/api/ad-applications/route.ts`, and the operations ads page.
2. The same code is the reference for the v2 self-serve flow.
3. Along is greenfield for ads and is the ads pilot. Mark that no ad code exists there.
4. Transact Store reboot is a greenfield consumer of all three modules.

### 0.7 Transact Store analysis

Change `analysis/Transact-Store.md` to: skipped, reboot planned, no analysis needed. Remove the access request from open questions. Update the adoption order in all three PRDs.

### 0.8 Open questions cleanup

Close these: design system source, Along ad status (code has none; owner to confirm “not live”), Transact Store access. Keep: license holder, package names and scope, Monnify naming check, myharvesthub canonical repo, sanitized webhook samples, workflow copy (owner does this).

**Done when:** all checks pass, the tokens have light and dark modes with contrast notes, both Tailwind outputs exist with tests, and the PRDs and open questions match the list above.

---

# Directive A: Payments v1

Owner of: `modules/payments/**`. Read the payments PRD first. Change the PRD only when you learn a fact. Log each change.

### Goal

A provider-neutral payments layer with a double-entry ledger and wallets. It must reproduce the live myharvesthub behavior and take the wallet and escrow design from Crellab.

### Reference code (read only)

- myharvesthub (`sotonye-dagogo-dev/harvesthub-reboot`): `lib/config/payments.ts`, `lib/services/payments.ts`, `app/api/payments/webhook/route.ts`, `app/api/orders/[id]/proof-of-payment/**`, `app/api/wallet/deposit/route.ts`, `lib/services/orderLifecycle.ts`. This is the proven base. Mark live behavior `owner-confirmed` only where the owner stated it.
- Crellab (`sotonye-dagogo-dev/crelab`): `lib/payments/paystack.ts`, `lib/payments/monnify.ts`, `services/WalletService.ts`, `services/EscrowService.ts`, `config/platform.config.ts`, webhook routes, and the `processed_webhook_events`, `wallets`, `payments` tables. Use for wallets, escrow, idempotency, and config shape. Do not mark as proven.
- Where the two disagree, prefer the proven myharvesthub behavior. Record each disagreement in the PRD.

### Tasks

**A1. Money module.** Integer minor units only. Helpers for NGN naira to kobo and back. Reject floats, negatives, and unknown currencies. Multi-currency support with NGN as the default. Tests for rounding and bounds.

**A2. Provider adapters.** Use the shared provider interface.

1. `paystack`: initialize, verify, webhook signature check on the raw body, transfer and dedicated account events.
2. `monnify`: test mode only. Initialize, verify, webhook check, `SUCCESSFUL_TRANSACTION`.
3. Check each signature method against the provider documentation and the host code. Do not copy it from memory.
4. Each adapter passes the shared provider contract suite. Use fake HTTP in tests. Never call a live provider in tests.

**A3. Webhook pipeline.** Steps: read raw body, verify signature, parse, replay guard through the storage interface, route by event, process inside a transaction, record result, return the right status. Retry with backoff for provider calls. A replay log. Tests use the sanitized fixtures in `modules/payments/tests/fixtures/`. Add fixtures for failed and duplicate events.

**A4. Ledger service and wallets.**

1. Chart of accounts: user wallet, merchant wallet, platform revenue, provider clearing, escrow holding.
2. Operations: top-up, spend, transfer, withdrawal request, and withdrawal settlement.
3. Holds and escrow: hold, release, partial release, refund.
4. Fee and commission rules from config. Split between parties.
5. Idempotency key on every operation.
6. Overdraft is not allowed by default. A config flag may allow it per wallet type.
7. Tests for every invariant: debits equal credits, append only, balance equals the sum of entries, no negative balance, idempotent retry, concurrent spend.

**A5. Bank transfer fallback.** A state machine with the states used by the live myharvesthub flow (read them from the code): pending, acknowledged, verified, rejected. Proof records go through a storage interface. Tests for each allowed and forbidden transition.

**A6. Reconciliation job.** Compare ledger entries with provider reports. Output a mismatch report. A mismatch never edits the ledger. It raises an event.

**A7. Checkout service.** One entry point: create payment, choose provider by config, return the provider action, confirm on webhook or verify call, post ledger entries, emit events.

**A8. Storage and migrations.** Add repository interfaces and reference migrations (SQL and Prisma) for: payments, wallets, holds, processed webhook events, proof of transfer, and withdrawal requests. Add a short note for Drizzle hosts.

**A9. Config.** Add the payments section to the shared config schema: provider choice, test or live mode per provider, fee rules, currencies, fallback flag, wallet rules. Secrets only through the server config object.

**A10. Adapters.** A framework-neutral HTTP handler set, and a Next.js route adapter. Do not build Angular or other stacks in this slice.

**A11. Headless first.** Define the checkout and wallet UI props and states in a spec. Build the React components after A1 to A10 pass. They use the shared tokens.

**A12. Parity test list.** Write `modules/payments/docs/parity.md`. List every behavior a host must match before it replaces its own code. Start with myharvesthub. Each line cites the host file.

### Rules

- The provider holds the money. The kit keeps the ledger only. If any task drifts toward custody, stop and add a flag.
- Moniepoint (Monnify) stays `test mode only`.
- No live network calls in tests.

**Done when:** A1 to A10 pass in CI, A11 has spec and components, A12 exists, and the PRD change log lists every disagreement between the two host codebases.

---

# Directive B: Ads v1

Owner of: `modules/ads/**`. Read the ads PRD first.

### Goal

A slot-based ad layer that fills slots from several sources and renders in the host style. It must earn revenue early with network ads and house ads.

### Reference code (read only)

myharvesthub ad code listed in Directive 0.6. Study the data model, the active ad selection, and the operations page. Along has no ad code. Its feed and comment components are the first targets. Read `app/components/features/posts/PostCard.tsx` and the comment components to design the slot contract.

### Tasks

**B1. Slot contract.** Slot id, placement type, size hints, targeting context, and a state (empty, loading, filled, failed). Placement types: feed post, comment item, gallery or product card, banner, sidebar. Write it as JSON Schema first.

**B2. Fill engine.** Input: slot, context, config. Output: one ad or none. Config sets the order of sources (waterfall). A source may fail or time out. The engine then moves to the next source. Add a timeout per source. Tests: order, fallback, timeout, empty result.

**B3. Providers.**

1. `house`: reads ads through the storage interface. Port the data model ideas from myharvesthub. Fields: creative, link, placements, schedule, status, priority, targeting.
2. `adsense`: loads the script only after consent. It renders the network unit as is. Never edit the network code. Reserve space to avoid layout shift.
3. `adManager`: loads the Google Publisher Tag after consent. Slot mapping from config.
4. `fake`: for tests.
5. Network calls never run in tests.

**B4. Native rendering.** A host-neutral renderer for house ads. React components for the five placement types. Each component reads the shared tokens, shows a clear “Sponsored” label, and meets WCAG AA. The label text comes from config for translation.

**B5. Consent gate.** An adapter with consent categories. No third-party script loads before the right category is allowed. Provide an adapter for the cookie banner pattern used in Along (`app/components/ui/CookieConsent.tsx`, single cookie). The adapter must also work with a category consent tool. Include GDPR and NDPR notes in docs.

**B6. Tracking.** Impression events use viewability: 50 percent visible for 1 second (set in config). One impression per ad per page view. Click events. Events follow the shared event contract. A dedupe key on each event. Batch sending with a retry.

**B7. Controls.** Frequency caps per user and per session (client storage plus an optional server check). Targeting by page, category, and locale. Ad-block detection that falls back to a house ad.

**B8. API and CDN.** HTTP handlers: fill, event intake, and house ad listing. A small CDN script that mounts slots from a config object. A Next.js adapter. No other stacks in this slice.

**B9. Storage and migrations.** Repository interfaces and reference migrations for house ads, slots, events, and daily report rollups.

**B10. Basic admin.** A minimal admin page set: list and edit house ads, list slots, a simple report (impressions, clicks, click rate by slot and day). Role checks come from the host through a guard interface.

**B11. Revenue readiness.** Write `modules/ads/docs/revenue-readiness.md`. A checklist per host: content volume, traffic level, privacy and policy pages, consent flow, AdSense approval state, `ads.txt` file, and Ad Manager account. State clearly that AdSense needs approval and that policies limit placement.

**B12. Pilot guide.** Write `modules/ads/docs/pilot-along.md`. Steps to add the first feed slot and comment slot in Along. Do not change Along.

### Rules

- Do not alter network ad code.
- Native ads always carry the “Sponsored” label.
- Reserve layout space for every slot. No layout shift.
- Lazy load ad scripts.
- Self-serve advertiser flow is v2. Do not build it. Keep the storage design compatible with it.

**Done when:** B1 to B10 pass in CI with fake providers, the docs in B11 and B12 exist, and the PRD change log is current.

---

# Directive C: Data kit v1

Owner of: `modules/data-kit/**`. Read the data kit PRD first.

### Goal

A standalone data analysis tool that works on any dataset, with no AI and no host project. It profiles, cleans, charts, comments, and exports.

### Tasks

**C1. Engine boundary.** Hide the engine behind an internal interface. Polars is the default for in-memory work. DuckDB handles large files and SQL. pandas is an export path only. Keep the existing benchmark script and re-run it when the engine code changes. Record the results in the PRD.

**C2. Loaders.** CSV, Excel, JSON, and Parquet from a path or a stream. Detect encoding and delimiter. Clear errors for bad files. A size limit setting. Large files must stream or scan lazily, not load fully into memory.

**C3. Profiler.** For each column: inferred type, missing count and rate, unique count, min, max, mean, median, standard deviation, quantiles, top values, and date range. For the dataset: row count, duplicate rows, memory estimate. Output is a typed JSON report with a schema.

**C4. Cleaning and transforms.** Steps declared in config (YAML or JSON), validated by JSON Schema: drop duplicates, fill missing, cast types, rename, filter, derive column, join, group and aggregate. Each step logs what it changed. A dry run mode shows effects without writing.

**C5. Chart specs.** UI-agnostic chart specs. Choose Vega-Lite or a small own format. Record the choice and the reason in the PRD. Auto-suggest charts from the profile: histogram, bar by category, line over time, scatter for correlated pairs.

**C6. Rule-based commentary engine.** This is the most important task.

1. Input: the profile and the pipeline output. No AI.
2. Insight types: trend and growth between periods, seasonality hints, outliers (IQR and z-score), missing data, strong correlations, skew and distribution shape, top and bottom categories, concentration (top N share), and data quality warnings.
3. Each insight has a type, a strength score, evidence numbers, and a template sentence. Rank by strength. Show the top N.
4. Output must be deterministic. The same input gives the same text.
5. Templates are data files with placeholders, ready for translation. English only in v1.
6. Never state a cause. State what the numbers show.
7. Tests: snapshot tests on fixed sample datasets, edge cases (one row, all null, constant column), and a test that proves no network call and no AI import.

**C7. Export.** CSV, Excel, and an HTML report with charts and commentary. PDF through the HTML report if it can be done with a small dependency. If not, mark PDF as v1.1 in the PRD.

**C8. CLI.** Commands: `profile`, `clean`, `report`, `suggest-charts`. Input from a file path. Output to a folder. Clear help text and exit codes.

**C9. HTTP API.** A small API (FastAPI or an equal choice, record the choice). Endpoints: upload a dataset, get the profile, run a pipeline, get commentary, get chart specs, download a report. OpenAPI document generated from code. Upload size limits and file type checks. No data stored after the request unless the host config sets a store. Row-level scope hook for hosts.

**C10. TypeScript client.** Generate it from the OpenAPI document into `modules/data-kit` (the `@sd-supermodules/data-kit-client` package). Add tests with a mock server.

**C11. Docs.** Quick start for the CLI and the API. A config reference. Three sample datasets with expected output.

### Rules

- No AI call, no RAG, and no network call in v1. The enhanced tier is v3. Leave a clear provider interface stub only if the shared pattern allows it.
- The kit reads host data read-only by default.
- It owns no database.
- Module event sources (ads, payments) are v2. Do not build them.
- Angular and web components are v2. Do not build them.

**Done when:** C1 to C10 pass in CI, C11 exists, the commentary snapshot tests pass, and the PRD change log is current.

---

## Run order and merge rules

1. Run Directive 0. Merge it.
2. Run A, B, and C in parallel. Each works on its own branch. Shared changes go through small `shared:` PRs.
3. After each merge, the next run pulls the latest `develop` branch.
4. Send the owner the output of each run. The owner brings flags to the planning assistant for review.

## Not in this set (later directives)

- Host adoption: Along (ads), Crellab (payments), myharvesthub (parity then cutover), Transact Store reboot (all three).
- Ads v2 self-serve flow.
- Payments v2: Moniepoint live, subscriptions, split payments, payouts.
- Data kit v2 and v3: module event sources, dashboard components, AI and RAG enhancer.
- Other stack adapters: Angular, Laravel, Spring Boot, .NET.

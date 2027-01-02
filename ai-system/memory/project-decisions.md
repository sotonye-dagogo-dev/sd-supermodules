# Project Decisions

> **Metadata**
> - last-updated-by: cloud-session (execute-feature C1 to C.D)
> - last-verified-against-code: 2026-12-27
> - staleness-policy: each entry has its own staleness - check supersedes links

> **Overview:** Log of significant architectural, technical, and product decisions. Agents consult this before proposing changes to avoid contradicting prior reasoning. Uses supersedes/superseded-by links so contradictory entries are explicitly resolved rather than both appearing equally valid.

---

## Decision Format

```
## [Decision Title]

**Decision:** [What was decided]
**Date:** [YYYY-MM-DD]
**Made by:** [Role / Agent / Developer]
**Supersedes:** [link to any prior decision this replaces, or None]
**Superseded by:** [link to any newer decision that replaces this, or None]

**Reason:**
[Why this choice was made]

**Alternatives Considered:**
[What else was evaluated and why it was rejected]

**Implications:**
[What this decision affects going forward]
```

---

## Decisions

### Module default theme is a fallback and host tokens win

**Decision:** Ship a light and dark default theme with matching token names. Resolve tokens in this order: selected default mode, host CSS variable discovery through `tokenAliases` or matching token names, then explicit config `tokens`. A missing alias adds a warning and keeps the default value. Hosts can turn discovery off with `tokenDiscovery.enabled`.
**Date:** 2026-12-26
**Made by:** cloud-session (directive 0 execution)
**Supersedes:** None
**Superseded by:** None

**Reason:**
The host design system is authoritative. The module default theme is a safe fallback. The order lets a host discover its CSS variables at runtime and still keep one explicit config override path.

**Alternatives Considered:**
- Make module tokens the source of truth. Rejected because it conflicts with the host design system authority.
- Give config tokens lower priority than discovery. Rejected because explicit config should be predictable.

**Implications:**
- Tailwind v3 uses the preset. Tailwind v4 uses the generated `@theme` CSS output.
- Component styles read CSS variables and do not hardcode raw values.
- Contrast tests guard WCAG AA for the default theme.

### Skips missing folders in the writing checker

**Decision:** `scripts/check-writing.mjs` returns when a target folder does not exist.
**Date:** 2026-12-26
**Made by:** cloud-session (directive 0 execution)
**Supersedes:** None
**Superseded by:** None

**Reason:**
The owner copied workflow files to `.github/workflows/` and removed the `ci/` staging folder. Task 0.D requires the tier 3 gates to pass. The guard is a small QA fix with no behavior change for existing folders.

**Alternatives Considered:**
- Create a temporary `ci/` folder for QA. Rejected because the folder should not remain and lint would still fail for the owner.

**Implications:**
- `npm run lint` passes without the removed folder.
- New optional markdown folders can be removed without breaking the check.

### PDF extraction backend for the design-asset viewer

**Decision:** Use the single multi-format converter (`markitdown`) if the project is Python-heavy; use the PDF classify-then-extract library (`pdf-inspector`) if the project is Rust/WASM-friendly. Reaffirm at implementation time of the design-asset viewer.
**Date:** [YYYY-MM-DD]
**Made by:** bootstrap-project (seeds the v3 decision)
**Supersedes:** None
**Superseded by:** None

**Reason:**
The viewer (§7 of the v3 spec) needs PDF text/structure extraction in one thin wrapper. `tools/registry.md` evaluates both candidates as "adopt (approach)." Picking one is a stack-fit decision (see `tools/integrations/markitdown.md` and `tools/integrations/pdf-inspector.md`), not a fixed default.

**Alternatives Considered:**
- A PDF-only Rust extractor as a hard dependency - rejected as over-coupling where the stack is not Rust/WASM.
- No extraction at all (render-only viewer) - rejected because agents must be able to read a PDF spec as Markdown.

**Implications:**
- The design-asset viewer's extraction utility is a thin wrapper around whichever backend the stack favors.
- Do not add both backends unless measurements justify it.

### update-ai-system.md triggers: conditional, not unconditional

**Decision:** `update-ai-system.md` fires only on the conditional triggers defined in each command's `Chains to` row (architecture-affecting work in `execute-feature.md`, an emptied sprint table in `dev-cycle.md`, always in `refactor-codebase.md`, major drift in `resume-session.md`, and always in `cloud-session.md`) - not after every task unconditionally.
**Date:** [YYYY-MM-DD]
**Made by:** v3 upgrade (opencode session)
**Supersedes:** None
**Superseded by:** None

**Reason:**
The v3 spec (§10.3) explicitly flagged this as a judgment call. `update-ai-system.md` is the *heavier* sibling of `sync-context.md` by v2's own design; running the full deep sync after every trivial `[XS]`/`[S]` task would burn tokens on work that only `sync-context.md`'s lightweight check needs. The conditional set is the point where skipping the deep sync is actually risky.

**Alternatives Considered:**
- Unconditional invocation on the four named commands - rejected: predicts many trivial-task deep syncs per day, violating the token/context-economy goal (§12). It remains a one-line override per command if the operator prefers it.

**Implications:**
- Five commands now carry mandatory `Chains to` triggers that invoke `update-ai-system.md` automatically under their conditions - its own `Does NOT` contract is worded accordingly (invoked explicitly or via a command's mandated chain trigger, never on a schedule).
- `verification-rules.md` and `audit-drift.md` check chain order mechanically from `session-log.md`, so a skipped trigger is caught, not trusted.

### Money module uses integer minor units with half-up rounding

**Decision:** The payments money module keeps a fixed currency table with minor-unit scales. NGN is the default. `toMinorUnits` parses the decimal form of the major-unit number and rounds half up. `fromMinorUnits`, `assertMinorUnits`, and `createMoney` reject floats, negatives, and unsafe integers. Unknown and lower-case currency codes are rejected.
**Date:** 2026-12-26
**Made by:** cloud-session (execute-feature A1)
**Supersedes:** None
**Superseded by:** None

**Reason:**
Decimal string scaling avoids common binary float errors such as `1.005 * 100`. A fixed currency table lets the module reject unknown codes before a provider call. Half-up rounding gives one predictable result for major-unit inputs.

**Alternatives Considered:**
- Multiply the major-unit number by a power of ten and call `Math.round`. Rejected because binary float error can round `1.005` down to `100` minor units.
- Accept any 3-letter currency code. Rejected because the task requires rejection of unknown currencies and each currency needs a known minor-unit scale.

**Implications:**
- Provider adapters and ledger code should use these helpers for all money conversion.
- New currencies require an explicit entry in `CURRENCIES` with the correct minor-unit scale.
- Boolean and string inputs fail the runtime number checks even though TypeScript types block them.

### Provider adapters use injected HTTP, raw-body signatures, and typed errors

**Decision:** Payment provider adapters expose operations through the shared `ProviderAdapter` interface. Each adapter takes a branded server config and an optional injected `fetch` plus a 15 second timeout. HTTP helpers map non-2xx statuses to typed error codes with retry flags and do not copy provider response bodies into error messages. Webhook verification hashes the exact raw body, and webhook parsing verifies the signature before JSON parsing. Paystack uses HMAC SHA512 with `providers.paystack.webhookSecret` and falls back to `apiKey`. Monnify uses SHA512 of the secret key followed by the raw body. Monnify reads its secret key from `metadata.secretKey` then `webhookSecret`, and its contract code from `metadata.contractCode`. Monnify requires `testMode: true` and fails other modes with `test_mode_required`.
**Date:** 2026-12-26
**Made by:** cloud-session (execute-feature A2a and A2b)
**Supersedes:** None
**Superseded by:** None

**Reason:**
The shared interface keeps provider behavior consistent across hosts. Injected HTTP lets unit and contract tests avoid global fetch and live calls. Raw-body checks prevent parse then verify mistakes. Monnify needs a secret key and contract code before task A9 adds a shared payments config section, so metadata is the only allowed server-config slot in the current schema.

**Alternatives Considered:**
- Read credentials from environment variables inside the adapter. Rejected by the server config secrets rule.
- Verify webhooks after `JSON.parse`. Rejected because re-serialized JSON can change bytes and break signatures.
- Allow Monnify live mode with the API key only. Rejected because the PRD requires test mode only until the owner confirms a live transaction.

**Implications:**
- Task A9 should move Monnify secret key and contract code fields into shared payments config and keep backward compatibility for `metadata` if needed.
- Tests must inject fake HTTP and never call provider networks.
- Paystack transfer stays Paystack only until a later scope adds Monnify transfers.

### Payments config stays public while provider secrets stay server-only

**Decision:** The shared public config has a `payments` section for `defaultProvider`, `providerModes`, `currencies`, `bankTransferFallbackEnabled`, `feeRules`, `commissionBps`, and `wallet` overdraft policy. Provider credentials and settings stay in the branded server config under `providers`. Both providers default to test mode.
**Date:** 2026-12-26
**Made by:** cloud-session (execute-feature A3 to A.D)
**Supersedes:** None
**Superseded by:** None

**Reason:**
Hosts need to choose providers, modes, currencies, fallback, fees, and wallet policy in public config without exposing credentials. Server provider fields keep secrets out of public config and client code.

**Alternatives Considered:**
- Put provider credentials in the public `payments` section. Rejected because client config would carry secret fields.
- Read environment variables in adapters. Rejected by the server config secret rule.

**Implications:**
- `publicConfig` keeps payment switches and strips provider credentials.
- Monnify reads its secret key from `metadata.secretKey` then `webhookSecret`, and its contract code from `metadata.contractCode`, until a dedicated field is approved.
- Monnify still blocks live mode with `test_mode_required`.

### Webhooks and ledger operations use async idempotency and replay guards

**Decision:** Webhook events pass through signature checks, parse, an insert-if-absent replay log keyed by provider event id, route or handler dispatch, result recording, and bounded retry backoff. Ledger, wallet, checkout, and escrow operations use idempotency keys. A duplicate webhook or retried operation posts no second ledger entry.
**Date:** 2026-12-26
**Made by:** cloud-session (execute-feature A3 to A.D)
**Supersedes:** None
**Superseded by:** None

**Reason:**
Provider retries, duplicate callbacks, and host retries are normal. A replay guard and idempotency keys keep the ledger correct without requiring host transactions in every code path.

**Alternatives Considered:**
- Rely on payment status checks alone. Rejected because concurrent or partial failures can still post twice.
- Let the host wrap all flows in one transaction. Rejected because the storage interface must stay provider and database neutral.

**Implications:**
- Storage repositories must enforce unique replay keys and unique withdrawal idempotency keys.
- A failed retry returns a retry status and backoff instead of posting money.
- Tests cover duplicate webhook replays, duplicate confirmations, and concurrent spend.

### Ledger, escrow, and reconciliation rules

**Decision:** `LedgerService` posts through the shared `Ledger` and wraps money validation failures as `LedgerServiceError` with code `invalid_amount`. Wallet overdraft is denied by default and allowed only by `payments.wallet.allowOverdraft` and `maxOverdraftMinor`. `EscrowService` supports hold, release, partial release, refund, capture, and partial capture with configured fee and commission rules. `reconcilePayments` compares provider and ledger records in integer minor units, emits a `reconciliation.mismatch` event, and never edits the ledger.
**Date:** 2026-12-26
**Made by:** cloud-session (execute-feature A3 to A.D)
**Supersedes:** None
**Superseded by:** None

**Reason:**
The custody rule says the provider holds the money and the kit keeps the ledger. Reconciliation must report differences instead of hiding them, and overdraft needs an explicit host choice.

**Alternatives Considered:**
- Let reconciliation adjust ledger entries. Rejected because it would hide provider differences and mutate an append-only ledger.
- Allow overdraft by default. Rejected because hosts need a safe default.

**Implications:**
- Hosts that want overdraft must set both the flag and the maximum minor-unit limit.
- Mismatch events carry the differences for host review.
- Fee rules use fixed minor units or basis points only.

### Payments adapters, HTTP, React UI, and dependency addition

**Decision:** HTTP handlers stay framework neutral in `modules/payments/src/http.ts`. The Next.js adapter in `src/adapters/next.ts` uses standard Request and Response and adds no Next.js package import. UI components are React 19 TSX components in `src/ui/` with shared-token CSS in `styles/payments.css`. React 19, React DOM 19, and their types were added to `modules/payments/package.json` and `package-lock.json` for builds and server render tests.
**Date:** 2026-12-26
**Made by:** cloud-session (execute-feature A3 to A.D)
**Supersedes:** None
**Superseded by:** None

**Reason:**
A framework-neutral handler set avoids coupling payments to Next.js while still giving hosts a route adapter. React is needed to compile and test the UI components. No Angular adapter is in this slice.

**Alternatives Considered:**
- Import Next.js server types and packages. Rejected because the module should stay provider and framework neutral.
- Skip UI build and render tests. Rejected because A11b requires components and the UI static gate.
- Add an Angular adapter. Rejected by the slice scope.

**Implications:**
- The payments manifest and lockfile now carry React dependencies. Review this dependency addition at handoff.
- UI checks ran in static mode only because no browser is available.
- Hosts import UI from `@sd-supermodules/payments/ui` and CSS from `@sd-supermodules/payments/styles/payments.css`.

### Ads config is public while network provider settings stay server-only

**Decision:** Add a backward-compatible public `ads` section to shared config with `sourceOrder`, `fillTimeoutMs`, `label`, `consent`, `tracking`, `frequencyCaps`, `fallback`, `networkPolicy`, and `slotMappings`. Keep AdSense `clientId` and Ad Manager `networkCode` and other provider settings in the branded server config under `providers`. `toPublicConfig` strips server settings.
**Date:** 2026-12-27
**Made by:** cloud-session (execute-feature B1 to B.D)
**Supersedes:** None
**Superseded by:** None

**Reason:**
Hosts need to choose sources, labels, consent, caps, and slot mappings in public config. Network account fields are server settings and must not leak into client config.

**Alternatives Considered:**
- Put network ids in public config. Rejected because provider account fields belong in server config only.
- Require a config file. Rejected because the PRD says first value must work with no config file.

**Implications:**
- The default source order is house ads only until a host enables a network.
- Client code reads public settings through `publicConfig`.
- Ads tests cover config defaults, validation, and server stripping.

### Ads v1 uses a slot contract, fill waterfall, and consent gate

**Decision:** Ads slots validate against the JSON Schema in `modules/ads/schemas/ad-slot.schema.json`. The fill engine walks `ads.sourceOrder` with per-source timeouts and treats an all-skipped attempt as `all_failed`. House fallback runs on no fill and on ad-block detection when enabled. Network scripts load only through the consent gate and are never edited. Native ads always carry a configurable `Sponsored` label and reserve space in every state. Events use dedupe keys and page view ids with an event batcher. The module owns no database and no self-serve advertiser flow.
**Date:** 2026-12-27
**Made by:** cloud-session (execute-feature B1 to B.D)
**Supersedes:** None
**Superseded by:** None

**Reason:**
One slot contract keeps hosts and stacks consistent. A consent gate before script loads is a release blocker. Never editing network ad code and keeping a clear label are hard rules. Self-serve ads are v2.

**Alternatives Considered:**
- Let providers load scripts on creation. Rejected because it can bypass consent.
- Allow hosts to restyle network ad code. Rejected by the hard rule.
- Build the advertiser flow now. Rejected because self-serve is v2 scope.

**Implications:**
- Providers use the shared provider interface and fake HTTP tests.
- HTTP handlers stay framework neutral and the Next.js adapter uses standard Request and Response.
- The CDN script lazy loads network scripts near the viewport after consent.
- React 19, React DOM 19, and their types were added to `modules/ads/package.json` and `package-lock.json` for UI builds and render tests. Review this dependency addition at handoff.

### Data-kit v1 engine boundary and deterministic core

**Decision:** The data kit uses an internal engine boundary in `modules/data-kit/core-py/src/sd_data_kit/engine.py`. Polars is the default for in-memory work when installed. DuckDB handles large files and SQL. pandas is export only and analysis calls fail with `pandas_export_only`. The pure Python engine is the fallback. Optional engines load lazily and raise `engine_unavailable` when missing. Chart specs use the own JSON format `sd-chart-spec/1`. The HTTP API uses the standard-library `http.server` with OpenAPI generated from route code. PDF export is marked v1.1 and the HTML report provides print CSS. Commentary uses deterministic rules and JSON data templates with no AI, RAG, or network call.
**Date:** 2026-12-27
**Made by:** cloud-session (execute-feature C1 to C.D)
**Supersedes:** None
**Superseded by:** None

**Reason:**
The standalone tier must work on any dataset with no AI, network call, or owned database. Optional engines and an own spec format avoid required runtime dependencies. A standard-library API is equal to FastAPI for the v1 route set and needs no ASGI server. A PDF package would add a dependency that is not justified for v1.

**Alternatives Considered:**
- Require Polars and DuckDB in the core. Rejected because the standalone tier needs a pure Python fallback and optional engines.
- Use Vega-Lite chart specs. Rejected because the own format is smaller, easier to validate, and maps to inline SVG without a chart library.
- Use FastAPI for the API. Rejected because the route set is small and a zero-dependency server keeps installs simple.
- Add a PDF library. Rejected because the HTML report can print to PDF and PDF is marked v1.1.

**Implications:**
- Parquet loading needs optional Polars and returns `missing_engine` when it is absent.
- Optional engine packages stay out of the core dependencies. The benchmark extras are DuckDB, pandas, and Polars.
- The TypeScript client is generated from `openapi.json` and checked for drift.
- v2 event sources, Angular and web components, and v3 AI and RAG stay outside v1.

### Hardening directive transaction, schema, and API guard choices

**Decision:** Postgres is the v1 integration database and is tested through the `pg` adapter in `modules/payments/src/adapters/postgres/`. Balance checks lock the wallet balance row with `SELECT ... FOR UPDATE` inside one transaction with ledger entries and persisted idempotency. Reconciliation uses a repeatable-read transaction for a consistent snapshot. Default wallet balances use `CHECK (balance_minor >= 0)` with a documented overdraft variant. Ledger tables are append-only with triggers and deferred balanced-transaction checks. Webhook events use `UNIQUE (provider, event_id)` and ads event dedupe keys use unique constraints. The data-kit API uses an optional bearer token from `SD_DATA_KIT_TOKEN` or `ApiConfig.auth_token`, refuses non-loopback binds without a token unless `--insecure` is passed, and sends no CORS headers unless origins are allowed. React and React DOM are optional peer dependencies `>=18 <20` in ads and payments. The only dependency changes are `pg`, `@types/pg`, patched `vitest` and `@vitest/coverage-v8`, and the React peer move.
**Date:** 2026-12-30
**Made by:** cloud-session (execute-feature hardening directive H1 to H.Final)
**Supersedes:** None
**Superseded by:** None

**Reason:**
In-memory idempotency and balance checks are unsafe with a real database. A row lock localizes contention to one wallet row and keeps normal transactions at read committed. A non-negative balance check is the safe default and hosts with overdraft policy have a documented variant. A public API bind without a token is unsafe. Optional peers prevent a second React copy in headless hosts. Dependency changes stay inside the directive allowlist.

**Alternatives Considered:**
- Use serializable isolation for wallet spends. Rejected because a row lock on the wallet row is narrower and the choice is explicit in code.
- Keep the balance check only in application code. Rejected because a database check guards all writes.
- Require auth for loopback too. Rejected because local development needs a simple default.
- Keep React as a regular dependency. Rejected because hosts would get a second React copy.

**Implications:**
- Hosts run the reference migrations and the Prisma raw SQL trigger step.
- `DATABASE_URL` enables the 12 Postgres integration tests; without it they skip with a clear message.
- `ci/ci.yml` is staged for the owner to copy into `.github/workflows/`.
- One moderate `minimatch` dev-only transitive audit finding is accepted in `docs/security-notes.md`.

### Playground browser-safe payments entry and ads CDN artifact

**Decision:** The playground uses `@sd-supermodules/payments/browser`, which exports money, ledger, wallet, escrow, checkout, bank transfer, reconciliation, UI, and the memory storage adapter. It leaves out signature verification, provider signature modules, the webhook pipeline, and the Postgres adapter. Browser-facing services use a pure TypeScript SHA-256 helper and `globalThis.crypto.randomUUID` with a fallback. Server entries keep `node:crypto` and the Postgres adapter keeps `pg`. The ads build emits `modules/ads/dist/cdn/sd-ads-cdn.js` from `createAdCdnScript` with neutral `fillEndpoint: "/api/ads/fill"` and `eventsEndpoint: "/api/ads/events"` defaults. Both playground apps are private, excluded from Changesets and release dry run, use fake providers and memory storage only, and make no outside-origin request.
**Date:** 2027-01-02
**Made by:** cloud-session (execute-feature playground directive P1a to P.Final)
**Supersedes:** None
**Superseded by:** None

**Reason:**
Browser bundles must not include `node:crypto`, `node:buffer`, `node:assert`, or `pg`. A sync pure TypeScript SHA-256 keeps the existing service API shape, and the UUID fallback avoids a crypto import in browser-facing services. The consent and approval rules forbid real AdSense, Ad Manager, Paystack, and Monnify scripts in a public playground, and a real ad click could risk future approval. A built CDN artifact lets the plain HTML app copy the package output without a hand-written source copy.

**Alternatives Considered:**
- Make ledger and escrow methods async and use Web Crypto `subtle.digest`. Rejected because it changes the public service API and all callers.
- Keep the root payments entry and rely on tree shaking. Rejected because the root exports pull server-only modules and the bundle guard must be structural.
- Copy `createAdCdnScript` source into the CDN app. Rejected because the app must use the built module artifact.
- Add a JSON Schema validator dependency. Rejected because the directive authorizes only Vite, the React Vite plugin, Playwright, and axe. A small local validator is used.

**Implications:**
- The main payments `.` entry stays backward compatible for server hosts.
- Known-answer SHA-256 tests and browser bundle checks guard the split.
- The CDN app build depends on the ads build artifact through the Turbo filter.
- Angular playground and custom subdomains stay later steps.
- The owner runs the manual checklist on the Cloudflare preview URLs.

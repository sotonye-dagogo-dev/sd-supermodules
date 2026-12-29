# Hardening Directive Plan

> **Metadata**
>
> - last-updated-by: cloud-session (plan-feature hardening directive)
> - last-verified-against-code: 2026-12-29
> - staleness-policy: re-verify when the hardening directive or module structure changes

> **Overview:** Planning output for `ai-system/planning/hardening-directive.md`. Planning only. No module code, manifest, lockfile, or test file is changed by this plan.

---

## Feature Summary

The hardening directive fixes problems found on `develop` after Directive 0 and slices A, B, and C. The work makes payments and ads safe for a real database. It does not add features.

The directive has seven parts:

- **H1:** Fix the Monnify webhook signature rule and add known-answer tests for Monnify and Paystack.
- **H2:** Add real persistence for ledger, wallets, webhooks, and ads dedupe. Add a Postgres reference adapter, integration tests, and staged CI.
- **H3:** Make React an optional peer dependency in ads and payments.
- **H4:** Ship the shared Tailwind v4 CSS file in the package.
- **H5:** Patch dependency security findings and add `audit:ci`.
- **H6:** Add an optional token guard, public bind refusal, and CORS option to the data-kit HTTP API.
- **H7:** Apply owner decisions, update docs, close or keep open questions, and add security notes.

Run H1 and H2 first. H2 may use a separate branch from H1. H3, H4, H5, and H6 can run in parallel after H1 and H2 merge. H7 runs last. Each task uses one pull request. H2 is split into tasks H2a to H2e. Final handoff and done checks run in H.Final.

This plan records impact analysis, task order, risks, and the QA plan. It does not edit implementation code.

## Scope and Current State

The following facts are verified in the current code:

- `modules/payments/src/providers/monnify.ts` checks `SHA-512(secret + rawBody)` with `createHash`. The docs in `modules/payments/README.md` and `modules/payments/PRD.md` also say SHA-512 of the secret followed by the body.
- `modules/payments/src/providers/paystack.ts` checks HMAC-SHA512 over the raw body with the secret as the key.
- Current Monnify and Paystack tests sign bodies with the same helper that verifies signatures. The tests do not prove an independent rule.
- `analysis/Crellab.md` records the `monnify` adapter at `lib/payments/monnify.ts` and the webhook route at `app/api/webhooks/monnify/route.ts`. H1 must read those host files and the provider documentation. It must not edit the host repo.
- `modules/payments/src/ledger-service.ts` keeps idempotency in an in-memory `Map`. `modules/payments/src/escrow.ts` has its own in-memory `Map`. `LedgerService` also keeps account and balance state in memory.
- `modules/payments/src/repositories.ts` and `modules/shared/src/storage/interfaces.ts` have no `withTransaction` method. They have no idempotency repository and no wallet balance projection.
- `modules/shared/migrations/sql/001_init.sql` and its Prisma schema define ledger accounts, transactions, entries, and ad tables. They have no append-only triggers, no balanced transaction constraint, no idempotency table, and no wallet balance projection.
- `modules/payments/migrations/sql/001_payments.sql` and its Prisma schema define payments, wallets, holds, processed webhook events, transfer proofs, and withdrawal requests. `processed_webhook_events` has a primary key on `key` and no unique `(provider, event_id)`.
- `modules/ads/migrations/sql/001_ads.sql` already has `dedupe_key TEXT UNIQUE` on `ad_events` and a unique partial index on non-null dedupe keys. The ads Prisma schema has `dedupeKey String? @unique`. The shared `001_init.sql` and shared Prisma schema have an older `ad_events` table with no dedupe column. H2a must align the shared and ads schema definitions and keep host upgrades safe.
- `modules/payments/package.json` and `modules/ads/package.json` list `react` and `react-dom` as regular dependencies at `^19.3.1`. Their dev dependencies hold only React types. Headless users get a second React copy risk.
- `modules/shared/package.json` lists `dist`, `migrations`, and `README.md` in `files`. It does not list `styles` or export `./styles/tailwind-v4.css`. The file `modules/shared/styles/tailwind-v4.css` exists.
- The root `package.json` has `vitest` and `@vitest/coverage-v8` at `^3.2.7`. It has no `audit:ci` script. `docs/security-notes.md` does not exist.
- `LICENSE` says `Copyright (c) 2026 My Mobile Dev Hub`.
- `modules/data-kit/core-py/src/sd_data_kit/api.py` has no bearer-token guard, no refusal for a public bind without a token, and no CORS option. `cli.py` `serve` accepts `--host`, `--port`, and `--store` only.
- `modules/data-kit/package.json` lists `openapi.json` in `files`, but does not list the `scripts/` folder. The directive approves the generator scripts and `openapi.json` in `files`.
- `analysis/open-questions.md` still keeps copyright holder, package names, Monnify live access, myharvesthub repo mapping, sample webhooks, AdSense status, and CI workflow ownership open.
- `modules/payments/docs/parity.md` and `analysis/myharvesthub.md` need the repo name `harvesthub-reboot` and the website `myharvesthub.com` clarified.
- `.github/workflows/ci.yml` is the current CI workflow. Agents must not edit it. Stage workflow changes in `ci/ci.yml`.

## Affected Modules and Files

| Area | Files or folders | Directive |
| --- | --- | --- |
| Payments provider signatures | `modules/payments/src/providers/monnify.ts`, `modules/payments/src/providers/signature.ts`, `modules/payments/tests/providers/monnify.test.ts`, `modules/payments/tests/providers/paystack.test.ts`, `modules/payments/README.md`, `modules/payments/PRD.md`, `modules/payments/docs/parity.md` | H1 |
| Shared and payments storage contracts | `modules/shared/src/storage/interfaces.ts`, `modules/shared/src/storage/memory.ts`, `modules/shared/src/contracts/storage-contract.ts`, `modules/payments/src/repositories.ts`, `modules/payments/src/ledger-service.ts`, `modules/payments/src/escrow.ts`, `modules/payments/src/webhook-pipeline.ts`, `modules/payments/src/checkout.ts`, `modules/payments/src/reconciliation.ts` | H2b |
| Shared and payments migrations | `modules/shared/migrations/sql/`, `modules/shared/migrations/prisma/`, `modules/payments/migrations/sql/`, `modules/payments/migrations/prisma/`, `modules/ads/migrations/sql/`, `modules/ads/migrations/prisma/` | H2a |
| Postgres adapter and tests | New `modules/payments/src/adapters/postgres/`, new Postgres test files under `modules/payments/tests/` and `modules/shared/tests/`, new schema parity tests | H2c, H2d |
| Shared server config | `modules/shared/src/config/schema.ts`, `modules/shared/src/config/loader.ts`, `modules/shared/src/secrets/server-config.ts`, shared config tests | H2c |
| Staged CI | New `ci/ci.yml` only. Do not edit `.github/workflows/ci.yml`. | H2e, H5 |
| Package manifests and lockfile | `modules/payments/package.json`, `modules/ads/package.json`, `package.json`, `package-lock.json`, module READMEs, UI smoke tests | H3, H5 |
| Shared package contents | `modules/shared/package.json`, new pack test under `modules/shared/tests/`, `docs/adoption.md` | H4 |
| Security notes and audit | `package.json`, `package-lock.json`, `ai-system/testing/qa-profile.md`, `ci/ci.yml`, new `docs/security-notes.md` | H5, H7 |
| Data kit API guard | `modules/data-kit/core-py/src/sd_data_kit/api.py`, `cli.py`, `__init__.py`, `modules/data-kit/core-py/tests/test_api.py`, `test_cli.py`, `modules/data-kit/docs/api-reference.md`, `modules/data-kit/docs/config-reference.md`, `modules/data-kit/package.json`, `modules/data-kit/openapi.json`, `modules/data-kit/src/generated.ts`, `modules/data-kit/PRD.md` | H6 |
| Housekeeping | `LICENSE`, `analysis/open-questions.md`, `analysis/myharvesthub.md`, `analysis/Crellab.md`, `modules/payments/docs/parity.md`, `docs/security-notes.md`, three PRD change logs, `docs/status.md`, `ai-system/planning/task-queue.md`, `ai-system/testing/qa-profile.md` | H7 |
| Architecture docs | `ai-system/system-architecture.md`, `ai-system/index/dependency-graph.md`, `ai-system/index/file-summaries.md` when sync runs after implementation | H2, H3, H4, H6 |

The directive allows new files in module folders and the `ci/` staging folder. Keep shared interfaces backward compatible until all module tests pass. Do not edit host repos or `.github/workflows/`.

## Architecture Impact

### H1: Webhook signature correctness

The Monnify verifier in `modules/payments/src/providers/monnify.ts` must match the documented provider rule. H1 must first read the Monnify webhook documentation and the Crellab handler at `lib/payments/monnify.ts` and `app/api/webhooks/monnify/route.ts`. If Crellab and the provider docs disagree, record both facts in the payments PRD disagreement log and follow the provider documentation.

If the docs confirm HMAC-SHA512 with the secret as the key, replace `createHash(...).update(secret).update(rawBody)` with `createHmac("sha512", secret).update(rawBody)`. Keep `timingSafeHexEqual` for constant-time comparison. Reject empty secrets, empty signatures, and wrong-length signatures.

Replace self-signed provider tests with known-answer tests. Each test uses a fixed body, a fixed secret, and a hard-coded expected signature computed once with an independent tool such as `openssl`. The test must not compute the expected value with the code under test. Cover both Monnify and Paystack. Add cases for wrong secret, altered body, whitespace change in the body, empty signature, and wrong-length signature. Mark Monnify as `test mode only` and `unverified` in the PRD and docs. Label documented webhook examples as `unverified-live`. Add an open question to confirm a real test webhook from the Monnify dashboard.

### H2: Persistence, transactions, and Postgres adapter

#### H2a: Schema

Keep each module's SQL and Prisma schema in sync:

- Shared ledger tables own `idempotency_keys` with `scope`, `key`, `request_hash`, `result_reference`, `status`, `created_at`, and `UNIQUE (scope, key)`. The request hash identifies the operation input. The result reference points to the stored result, such as a ledger transaction id or withdrawal id.
- Add a wallet balance projection table with one row per wallet account. The default table has `CHECK (balance_minor >= 0)`. The current config supports `payments.wallet.allowOverdraft` and `maxOverdraftMinor`. Use the safe default of no overdraft in the reference schema. Document the migration variant or account-floor rule for hosts that enable overdraft. Record the choice in the payments PRD and `docs/security-notes.md`.
- Add database triggers that block `UPDATE` and `DELETE` on `ledger_entries` and `ledger_transactions`. The triggers enforce append-only history at the database level.
- Add a deferred constraint trigger that checks debits equal credits for each ledger transaction at commit.
- Add or verify `UNIQUE (provider, event_id)` on `processed_webhook_events`.
- Verify the ad event dedupe constraint in both shared and ads migrations. The ads SQL already has a unique `dedupe_key` and unique partial index. Align the shared `001_init.sql` and shared Prisma `AdEvent` with the ads schema so a host that applies shared then ads gets the same dedupe rule. Do not duplicate constraints in a way that blocks host upgrades.
- Prisma cannot express triggers. Add the triggers as a raw SQL migration file in the Prisma migrations folder and document the step in `modules/shared/docs` or the module migration docs.
- Add a test that parses SQL and Prisma definitions and confirms they define the same tables and columns for each module. The test must account for intentional legacy overlap between shared ad tables and ads module tables.

Use `CREATE TABLE IF NOT EXISTS`, `ALTER TABLE ... ADD COLUMN IF NOT EXISTS`, and safe trigger creation so migrations can reapply on a host database.

#### H2b: Transaction boundary

Add `withTransaction` as a unit-of-work method to the payments repository interfaces in `modules/payments/src/repositories.ts` and the shared storage interfaces in `modules/shared/src/storage/interfaces.ts`. The callback receives a transactional repository view. It must commit on success and roll back on error.

Move idempotency and balance checks out of in-memory `Map` state in `LedgerService` and `EscrowService`. The ledger service must post ledger entries, update the wallet balance projection, and record the idempotency key in one transaction. Escrow holds, releases, refunds, and captures must use the same transaction boundary.

The balance check must use a row lock (`SELECT ... FOR UPDATE`) on the wallet balance projection row. Lock wallet accounts in sorted account id order during transfers to avoid deadlocks. Record this choice and the reason in the payments PRD. A repeated idempotency key with the same request hash returns the first result. The same key with a different request hash returns a clear `idempotency_conflict` error. A failed transaction must leave no idempotency record, no ledger entry, and no balance change.

The memory adapter must follow the same rules. Both memory and Postgres adapters must pass one shared contract suite for transactions, idempotency, concurrent spend, replay, and rollback. Update `createMemoryPaymentsStorage`, `createMemoryStorage`, and the shared storage contract.

Webhook replay must use the unique processed event key inside the repository boundary. Parallel deliveries of the same event must result in one processing run and one stored result.

#### H2c: Postgres reference adapter

Build `modules/payments/src/adapters/postgres` with `pg`. Add `pg` and `@types/pg` as authorized dependencies. Implement the payments and shared repository interfaces, including `withTransaction`. Use parameterized queries only. Do not build SQL by string concatenation with user values.

Read the connection string from the host config object. Add a server-only database config field to the shared server config schema and helper. Never expose it through `publicConfig`. The library code must not read `DATABASE_URL` or any other environment variable directly. Tests may read `DATABASE_URL` only to construct the test host config. If `DATABASE_URL` is unset, tests skip with a clear message.

#### H2d: Integration tests

Postgres tests run only when `DATABASE_URL` is set. They must cover:

1. Apply all migrations to an empty database.
2. Fifty parallel spends against a wallet with funds for ten. Exactly ten succeed. Balance never goes below zero.
3. Twenty parallel calls with one idempotency key post once and return the same result.
4. Same key with a different request hash returns a conflict error.
5. Ten parallel deliveries of one webhook event process once.
6. A failure in the middle of a transaction leaves no partial entries and no balance change.
7. An update or delete on ledger entries fails.
8. An unbalanced transaction fails at commit.
9. Escrow hold, partial release, and refund keep invariants.
10. Reconciliation reads a consistent snapshot.
11. Ads event dedupe rejects or ignores a duplicate dedupe key as designed.
12. The SQL and Prisma table and column parity test passes.

Use Postgres 16 as the only v1 database target. Clean test data between cases. Do not require a live provider or network call.

#### H2e: CI staging

Create `ci/ci.yml` from `.github/workflows/ci.yml`. Keep the current Node and Python jobs. Add a Postgres 16 service container, set `DATABASE_URL`, and add a job step that runs the integration tests. Do not edit `.github/workflows/`. The owner copies `ci/ci.yml` and then deletes `ci/`.

### H3: React as a peer dependency

In `modules/ads/package.json` and `modules/payments/package.json`, move `react` and `react-dom` to `peerDependencies` with the range `>=18 <20`. Mark both as optional in `peerDependenciesMeta` because headless use needs no React. Keep React 19 and both `@types` packages in `devDependencies` for tests. Update `package-lock.json`.

Add a smoke test that renders one component from ads and one from payments. Confirm the built output imports React from the host and does not bundle a second React copy. Update each README with the tested React versions. Record the owner review result in the ads and payments PRD change logs.

Do not add a new UI feature. Keep component behavior and styles unchanged.

### H4: Ship the Tailwind v4 CSS file

Add `styles` to `files` in `modules/shared/package.json`. Add an `exports` entry for `./styles/tailwind-v4.css` that resolves to `./styles/tailwind-v4.css`. Add a test that runs `npm pack --dry-run --json` and confirms the file is present in the pack list. Update `docs/adoption.md` with the package import line for Tailwind v4 hosts:

```css
@import "@sd-supermodules/shared/styles/tailwind-v4.css";
```

Keep the existing relative-path example if it still helps local development. Do not change token values.

### H5: Dependency security

Upgrade `vitest` and `@vitest/coverage-v8` to patched versions. These are the only authorized root dependency upgrades. Fix test breakage without unrelated code changes. Run `npm audit`. Record every remaining finding. Fix each item that has an authorized, safe fix. For each remaining high or critical item, write the reason it is accepted in `docs/security-notes.md`. For example, record when an item is dev-only and not exposed. Do not hide or downgrade the audit threshold.

Add the script `audit:ci` to root `package.json` that runs `npm audit --audit-level=high` for production and development dependencies. Document it in `ai-system/testing/qa-profile.md`. Add the audit step to staged `ci/ci.yml`. If an audit fix needs a dependency outside the authorized list, record it in `analysis/open-questions.md` and use the safest existing option.

### H6: Data kit API guard

Add an optional bearer-token guard to the Python HTTP API. Read the token from the `SD_DATA_KIT_TOKEN` environment variable or an `ApiConfig` field. Use constant-time comparison with `hmac.compare_digest`. The token must not appear in logs, errors, or OpenAPI output.

If the server binds to a non-loopback host and no token is set, refuse to start with a clear message. Allow an explicit `--insecure` flag for deliberate local or test use. Loopback hosts include `127.0.0.1`, `localhost`, and `::1`.

Do not add CORS headers by default. Add an `ApiConfig` option for allowed origins. Only add `Access-Control-Allow-Origin` when the request origin is allowed. Handle preflight requests in a defined way or document the supported behavior.

Add tests for: no token on loopback works; no token on a public host refuses; wrong token returns 401; correct token works; no CORS header by default; allowed origin receives the CORS header; `--insecure` permits a public bind without a token. Update `modules/data-kit/docs/api-reference.md` and `docs/config-reference.md` with a short warning section and the new options. Regenerate `modules/data-kit/openapi.json` and `modules/data-kit/src/generated.ts` if the API contract changes, then run `check:generated`.

The directive approves the data-kit manifest change. Current `files` has `openapi.json` but not the `scripts/` folder. Add `scripts` to `files` if the generator scripts must ship, keep `openapi.json`, and record the approval in the data-kit PRD change log.

### H7: Housekeeping and docs

Set `LICENSE` to `Copyright (c) 2026 Sotonye Dagogo`. Update `analysis/open-questions.md`:

- Close copyright holder, package names and scopes (keep `@sd-supermodules`, Python name `sd-data-kit`, dry-run publish only), Monnify evidence (`unverified` and test mode only), canonical myharvesthub repo (`harvesthub-reboot`), and sample webhooks (documented examples only, labeled `unverified-live`).
- Keep open Monnify live check, real webhook samples, live browser UI pass, and host adoption items. Keep CI workflow ownership and any unauthorized dependency item if needed.

Update `analysis/myharvesthub.md` and `modules/payments/docs/parity.md` to name `harvesthub-reboot` as the repo and `myharvesthub.com` as the website. Add `docs/security-notes.md` with accepted risks from H5 and database design choices from H2, including the row lock choice, nonnegative balance default, overdraft variant rule, append-only triggers, and Postgres-only v1 scope. Update the three PRD change logs, `docs/status.md`, `ai-system/planning/task-queue.md`, and `ai-system/testing/qa-profile.md`.

### Required Architecture Doc Updates

- `ai-system/system-architecture.md`: add the Postgres adapter, server-only database config, transaction boundary, append-only and balanced triggers, idempotency table, memory and Postgres contract parity, staged `ci/ci.yml` with Postgres 16, peer React dependencies, shared styles export, data-kit token guard, public bind refusal, and CORS option.
- `ai-system/index/dependency-graph.md` and `ai-system/index/file-summaries.md`: refresh during post-implementation sync for new adapter, migration, and test files.
- `modules/payments/PRD.md`: record H1 provider rule evidence, disagreement log if Crellab differs, row lock choice with reason, overdraft default rule, and change log entries.
- `modules/ads/PRD.md`: record peer dependency result, dedupe schema alignment, and change log entries.
- `modules/data-kit/PRD.md`: record the API guard behavior, manifest approval, and change log entries.
- `docs/adoption.md`: add the Tailwind v4 package import line and note the data-kit API token requirement for non-loopback binds.
- `docs/security-notes.md`: record accepted risks and database design choices.
- `docs/status.md`: record hardening progress, QA results, and open owner items.

## Data Flow

### Ledger and wallet write path

1. A host calls a wallet operation with an idempotency key.
2. `LedgerService` opens a storage transaction with `withTransaction`.
3. The transaction checks or inserts the idempotency key by `(scope, key)`. A same hash returns the stored result. A different hash returns `idempotency_conflict`.
4. For debits, the transaction locks the wallet balance projection row with `SELECT ... FOR UPDATE`, checks the available balance and overdraft policy, posts balanced ledger entries, updates the balance projection, and records the result reference.
5. Commit runs the deferred balanced transaction check. A failure rolls back the key, entries, and balance change.
6. Memory and Postgres adapters follow the same contract.

### Webhook path

1. The pipeline reads the raw body and verifies the provider signature with the documented rule.
2. The pipeline parses the event.
3. The webhook log uses `insertIfAbsent` with the unique `(provider, event_id)` key inside a transaction.
4. One delivery processes the handler and stores the result. Parallel duplicates read the stored result and return duplicate or retry status as designed.
5. A handler that posts ledger entries uses the same transaction boundary as the ledger service where the host provides one.

### Ads event dedupe path

1. The ads HTTP or tracker path calls `insertIfAbsent` with a dedupe key.
2. The repository relies on the unique dedupe key to reject or return the existing event.
3. The Postgres dedupe test verifies duplicate delivery under parallel calls.

### Data kit API request path

1. The server checks the bind host and token configuration before it starts.
2. A non-loopback bind without a token refuses to start unless `--insecure` is set.
3. When a token is configured, every request must include a valid bearer token. Missing or wrong tokens return 401.
4. CORS headers are absent by default. Allowed origins receive the configured CORS header.
5. Row scope, upload limits, and existing routes keep their current behavior.

## UI and UX Alignment

No new screen or user flow is added. H3 changes package dependency shape and adds a render smoke test for one existing component per module. H4 makes the existing shared Tailwind v4 CSS file available to hosts. H6 adds API security behavior and docs only.

UI quality gate mode: static by default. The runner reports no browser tool, so live mode runs only if `detect_environment` reports a browser. H3 and H4 do not change component or style source. If a changed path includes `.tsx`, `.css`, or other UI files, run the static checks from `protocols/ui-quality-gate.md`: token use, contrast, focus, reduced motion, responsive rules, and accessible labels. Existing payments and ads static checks remain valid. A live browser pass remains open for the owner.

Accessibility and UX rules do not change: native ads keep the `Sponsored` label, consent still blocks network scripts, checkout and wallet states stay the same, and data-kit tables and reports keep existing accessible output.

## Risks and Edge Cases

- **Provider rule mismatch:** Crellab code and Monnify docs may disagree. H1 must record both facts and follow the docs. Do not copy from memory.
- **Public repo hygiene:** Do not put secrets, key names, or attack details in any file. Known-answer tests use fixed test values only. Mark documented webhook examples as `unverified-live` and Monnify as `unverified` in test mode only.
- **Known-answer tests:** Generate expected signatures with an independent tool once. Do not derive expected values from the verifier or a shared helper in the test. Cover wrong secret, altered body, whitespace change, empty signature, and wrong-length signature.
- **Migration reapply:** Hosts may apply migrations on databases that already have shared ad tables. Use safe idempotent SQL and test an empty database plus an existing shared schema path.
- **Shared and ads schema overlap:** `001_init.sql` creates old `ad_slots`, `ads`, and `ad_events` tables. `001_ads.sql` creates or extends ad tables. H2a must align columns and dedupe constraints without breaking hosts that apply both files.
- **Prisma limits:** Prisma cannot express triggers. Keep raw SQL trigger migrations in the Prisma folder and document how hosts apply them. The parity test checks tables and columns, so document trigger-only differences clearly.
- **Overdraft policy conflict:** The default `CHECK (balance_minor >= 0)` conflicts with configured overdraft. Use the safe default of no overdraft, document the variant or floor rule, and test both default denial and configured policy where supported.
- **Concurrent spend and deadlocks:** Use a row lock on the wallet balance row. Lock accounts in sorted order for transfers. Confirm exactly ten of fifty spends succeed and the balance never goes below zero.
- **Idempotency races:** A unique `(scope, key)` constraint must handle parallel calls. Same key and same request hash returns the first result. Same key and different request hash returns a conflict. A failed transaction must not leave a key.
- **Webhook replay race:** Unique `(provider, event_id)` plus transaction handling must process ten parallel deliveries once. Retry backoff and ignored event behavior must stay compatible.
- **Postgres test environment:** Tests skip with a clear message when `DATABASE_URL` is unset. Final handoff must state if Postgres tests could not run. Never commit connection strings. Library code reads the connection string from the host config object only.
- **CI ownership:** Never edit `.github/workflows/`. Stage changes in `ci/ci.yml` and preserve current jobs. The owner copies and deletes `ci/`. H5 adds the audit step to `ci/ci.yml` after H2e creates it.
- **Dependency limits:** Only `pg`, `@types/pg`, patched `vitest`, and patched `@vitest/coverage-v8` are authorized dependency changes. React moves between sections but is not a new package. Any other audit or test fix that needs a new package goes to `analysis/open-questions.md`.
- **Lockfile conflict:** H3 and H5 both edit `package.json` and `package-lock.json`. Do not run them in the same working tree without conflict resolution. Rebase and run `npm ci` after each.
- **React peer compatibility:** Peer range `>=18 <20` with optional peers must not break headless users. The packed package must not list React in `dependencies`. Test built output imports React and does not bundle it.
- **Shared styles path:** The export must resolve inside the published tarball. Test with `npm pack --dry-run --json`, not only a local file read.
- **Audit findings:** Some remaining findings may be dev-only and need written reasons. Do not lower the audit level. Record accepted risks in `docs/security-notes.md`.
- **Data-kit guard:** Non-loopback detection must cover common loopback names. Constant-time compare must not leak token details. No token in logs or OpenAPI. CORS is off by default. Changes to OpenAPI require regenerating `openapi.json` and `generated.ts`.
- **Data-kit manifest wording:** The directive approves generator scripts and `openapi.json` in `files`. Current `files` lacks `scripts/`. H6 adds `scripts` and records the approval in the PRD change log.
- **Housekeeping names:** Use `harvesthub-reboot` for the repo and `myharvesthub.com` for the website. Set the license holder to Sotonye Dagogo for 2026.

## QA Plan

### Change Tiers and Gates

| Work | Tier | Gates |
| --- | --- | --- |
| Planning and docs only (this plan, H7 docs before final code QA) | 0 | Writing check, Prettier format check |
| H1 provider fix and known-answer tests | 2, plus full local QA per rule 4 | Format, lint, typecheck, build, unit tests, contract tests, writing check, secret scan worktree and history |
| H2a to H2e schema, contracts, adapter, tests, migrations, config, CI staging, dependencies | 3 | `npm ci`, format, lint, typecheck, build, full unit tests, contract tests, Postgres integration tests when `DATABASE_URL` is set, schema parity test, workflow lint, writing check, secret scans, release dry run |
| H3 React peer dependencies and lockfile | 3 | `npm ci`, format, lint, typecheck, build, full tests, contract tests, UI smoke test, `npm pack --dry-run`, release dry run, secret scans |
| H4 shared styles package contents | 3 | `npm ci` if needed, format, lint, typecheck, build, full tests, `npm pack --dry-run --json` pack test, release dry run, secret scans |
| H5 dependency security and audit | 3 | `npm ci`, `npm run audit:ci`, format, lint, typecheck, build, full tests, contract tests, workflow lint, release dry run, secret scans |
| H6 data kit API guard and manifest | 3 | Node format, lint, typecheck, build, full tests, contract tests, Ruff lint and format check, pytest, generated client check, workflow lint, writing check, secret scans, release dry run |
| H.Final final check and handoff | 3 | Full local QA, Postgres tests when a database is available, `audit:ci`, release dry run, staged CI review, final done checklist, handoff summary |

Run the full local QA before each pull request per directive rule 4.

### Commands

- Restore from lockfile: `npm ci`
- Format: `npm run format:check && npm run format:python`
- Lint: `npm run lint`
- Typecheck: `npm run typecheck`
- Build: `npm run build`
- Unit tests: `npm run test`
- Contract tests: `npm run test:contract`
- Workflow lint: `npm run lint:workflows`
- Writing check: `node scripts/check-writing.mjs`
- Secret scan worktree: `gitleaks detect --source . --no-git --redact`
- Secret scan history: `gitleaks git --redact --no-banner`
- Audit after H5: `npm run audit:ci`
- Release dry run: `npm run release:dry`
- Generated client check after H6 OpenAPI changes: `npm run check:generated --workspace @sd-supermodules/data-kit-client`
- Python checks: `python3 -m ruff check modules/data-kit/core-py modules/data-kit/benchmarks`, `python3 -m ruff format --check modules/data-kit/core-py modules/data-kit/benchmarks`, `python3 -m pytest modules/data-kit/core-py`
- Postgres integration tests: set `DATABASE_URL` to a local or container Postgres 16 database and run the test command. Tests skip with a clear message when it is unset. The staged CI job sets it for the service container.

UI gate: static checks run only when UI files change. No live browser run is expected in this runner. If a browser is reported by `detect_environment`, add a live check of the existing payments and ads components and data-kit warning docs as outside this hardening scope; record the result.

### Task Plan

Sizes are `[XS]`, `[S]`, `[M]`, `[L]`, or `[XL]`. H2 is tracked as subtasks H2a to H2e. Each task has its own pull request.

| Id | Size | Task | Depends on | Main files | Done when |
| --- | --- | --- | --- | --- | --- |
| H1 | M | Fix Monnify webhook signature and add independent known-answer tests for Monnify and Paystack | none | `modules/payments/src/providers/`, `modules/payments/tests/providers/`, payments docs and PRD | Provider docs and Crellab handler checked and recorded. Monnify rule matches docs. Known-answer tests use hard-coded expected signatures computed externally. Wrong secret, altered body, whitespace, empty, and wrong-length cases pass. Monnify marked `test mode only` and `unverified`. Open question added. |
| H2a | L | Add idempotency, balance projection, append-only and balanced ledger triggers, webhook unique key, ads dedupe alignment, Prisma raw SQL, and schema parity test | none | Shared, payments, and ads migrations and tests | SQL and Prisma define the same tables and columns per module. Migrations reapply safely. Triggers block ledger update and delete. Deferred check fails unbalanced commits. Webhook unique key exists. Ads dedupe is aligned. Schema parity test passes. |
| H2b | L | Add `withTransaction` boundary and shared contract for memory and Postgres adapters, including persisted idempotency and row-lock balance check | H2a | Storage interfaces, memory adapters, payments repositories, ledger-service, escrow, webhook-pipeline, tests | Memory adapter passes shared transaction, idempotency, concurrency, replay, and rollback contract. Ledger and escrow use storage transaction and persisted idempotency. Same key same hash returns result. Same key different hash conflicts. Row lock choice recorded in PRD. |
| H2c | L | Build Postgres reference adapter with `pg` and server-only database config | H2a, H2b | New `modules/payments/src/adapters/postgres/`, server config schema and loader, tests | Adapter implements repository interfaces and `withTransaction`. Uses parameterized queries only. Reads connection string from host config. `publicConfig` strips it. Unauthorized env reads are absent. Authorized `pg` and `@types/pg` added and lockfile updated. |
| H2d | L | Add Postgres integration tests for migrations, concurrency, idempotency, replay, atomicity, append-only, balance rule, escrow, reconciliation, ads dedupe, and schema parity | H2a, H2b, H2c | New Postgres tests and helpers | All 12 H2d cases pass against local or container Postgres 16 when `DATABASE_URL` is set. Clear skip message when unset. Tests use no live provider. |
| H2e | S | Stage `ci/ci.yml` with Postgres 16 service, `DATABASE_URL`, and integration test step | H2d | New `ci/ci.yml` only | `ci/ci.yml` keeps current Node and Python jobs, adds Postgres 16 service and integration step, passes workflow lint, and `.github/workflows/` is unchanged. |
| H3 | M | Move React and React DOM to optional peer dependencies `>=18 <20` in ads and payments | H1, H2e | Both package manifests, lockfile, READMEs, smoke tests, PRDs | React 19 and types stay in dev dependencies. Peer metadata marks both optional. `npm ci`, build, tests, and UI smoke test pass. Built output imports React and does not bundle a second copy. `npm pack --dry-run` lists no React in dependencies. README and PRD change logs updated. |
| H4 | S | Add shared `styles` to package `files` and export `./styles/tailwind-v4.css` | H1, H2e | Shared package manifest, new pack test, `docs/adoption.md` | `npm pack --dry-run --json` test lists `styles/tailwind-v4.css`. Export resolves. Adoption guide shows the package import line. |
| H5 | M | Patch `vitest` and `@vitest/coverage-v8`, run audit, add `audit:ci`, update QA profile, stage CI audit step, record accepted risks | H1, H2e | Root manifest, lockfile, `ci/ci.yml`, QA profile, `docs/security-notes.md`, `analysis/open-questions.md` if needed | `npm ci`, build, lint, typecheck, tests, and `npm run audit:ci` pass or every remaining high finding has a written reason in `docs/security-notes.md`. Audit step is in `ci/ci.yml`. Only authorized dependency changes occur. |
| H6 | M | Add optional data-kit bearer token guard, public bind refusal with `--insecure`, CORS allowed origins option, tests, docs, and approved manifest change | H1, H2e | `api.py`, `cli.py`, tests, data-kit docs and PRD, package manifest, generated OpenAPI and client if needed | No token on loopback works. No token on public host refuses. `--insecure` permits it. Wrong token gets 401. Correct token works. No CORS by default. Allowed origin gets CORS header. Warning docs updated. Manifest approval recorded. Node and Python gates pass. |
| H7 | S | Apply owner decisions, update LICENSE, open questions, analysis, parity, security notes, PRDs, status, task queue, and QA profile | H1, H2a, H2b, H2c, H2d, H2e, H3, H4, H5, H6 | `LICENSE`, `analysis/`, `docs/security-notes.md`, PRDs, `docs/status.md`, task queue, QA profile | LICENSE holder is Sotonye Dagogo for 2026. Open questions closed and kept as directed. myharvesthub repo and website names corrected. Security notes include H2 and H5 choices. PRD change logs, status, task queue, and QA profile updated. |
| H.Final | M | Run full hardening QA, verify final done checklist, and write handoff summary | H1, H2a, H2b, H2c, H2d, H2e, H3, H4, H5, H6, H7 | QA evidence, handoff summary | Full local QA passes. Postgres tests run when `DATABASE_URL` is available, or the handoff states why not. Final done checks pass. Handoff lists tasks done, gate results, Postgres results, decisions, dependency changes, and open owner items. |

### Order and Merge Rules

1. H1 and H2a to H2e run first. H2 may use its own branch. Merge H1 and H2 before H3 to H6.
2. H3, H4, H5, and H6 run after H1 and H2 merge. H3 and H5 must not edit the lockfile in the same branch at the same time. Resolve conflicts and rerun `npm ci`.
3. H7 runs after H1 to H6.
4. H.Final runs after H7.
5. Each pull request gets full local QA. Add the Postgres tests when a database is available.
6. Do not edit `.github/workflows/`. Stage `ci/ci.yml` and tell the owner to copy it.

### Dependency Changes

Authorized by the directive:

- `pg` and `@types/pg` for H2c.
- Patched `vitest` and `@vitest/coverage-v8` for H5.
- `react` and `react-dom` move from `dependencies` to optional `peerDependencies` and `devDependencies` in H3. These are existing packages, not new dependencies.

Flag any other dependency change in `analysis/open-questions.md`. Do not add a Prisma CLI or ORM dependency for trigger tests. Use SQL and schema text parsing or existing tooling.

## Assumptions Made

- H1 follows the provider documentation for Monnify. Current code uses SHA-512 of secret plus body. The directive notes the likely documented rule is HMAC-SHA512 with the secret as the key. Confirm it from docs and the Crellab handler before changing code.
- Owner decisions in the directive are final: Postgres only for v1 integration tests, LICENSE holder Sotonye Dagogo for 2026, npm scope `@sd-supermodules`, Python package name `sd-data-kit` with dry-run publish only, Monnify `unverified` and test mode only, documented webhook examples labeled `unverified-live`, and myharvesthub repo `harvesthub-reboot` with website `myharvesthub.com`.
- The row lock option in H2b is the recommended choice. The implementer may choose serializable transactions if the PRD records the reason and the concurrency tests pass. Do not leave the choice unrecorded.
- The default wallet balance projection uses `CHECK (balance_minor >= 0)`. Hosts that allow overdraft use a documented variant or account-floor rule.
- Tests read `DATABASE_URL` only to build the test host config. Library code reads the database connection string from the host config object only.
- The runner has no browser tool. UI quality gate defaults to static mode. No new component UI is built by this directive.
- H6 adds `scripts` to data-kit `files` because the directive approves the generator scripts and `openapi.json` in `files`. The current manifest lists only `openapi.json`.
- No source code, manifest, lockfile, or test file is edited by this planning session. The plan and checkpoints are the only edits.

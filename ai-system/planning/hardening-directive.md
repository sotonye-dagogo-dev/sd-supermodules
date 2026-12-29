# sd-supermodules Hardening Directive

Feed this file to the coding assistant. Use the ai-system. Write in ASD-STE100 style. Do not use em dashes.

## Goal

Fix the problems found in the review of `develop` after Directive 0 and slices A, B, and C. The work must make the payments and ads modules safe to use with a real database. Do not add features.

## Rules

1. The repo is public. No secrets, key names, or attack details in any file.
2. Do not invent. Use the labels `owner-confirmed`, `verified-in-code`, `unverified`, and `unverified-live` (a documented example not yet checked against a live provider).
3. Read host repos only. Do not change them.
4. One PR per task. Run the full local QA before each PR. Add the new Postgres tests to the QA when a database is available.
5. **Dependency changes are authorized only for the items listed in this directive:** `pg`, `@types/pg`, a patched `vitest`, and a patched `@vitest/coverage-v8`. Flag any other change in open questions.
6. You cannot edit `.github/workflows/`. Stage workflow changes in a `ci/` folder. The owner copies them.
7. If a choice needs the owner, add it to `analysis/open-questions.md` and continue with a safe default.

## Owner decisions (final)

- Postgres is the only database for v1 integration tests. Other databases come later.
- `LICENSE` holder is **Sotonye Dagogo**, year 2026.
- Keep the npm scope `@sd-supermodules` and the Python name `sd-data-kit`. Publishing stays dry-run.
- The owner does not know if Crellab ever verified a real Monnify webhook. Treat Monnify as `unverified`.
- No real webhook samples exist yet. Use documented provider examples and mark them `unverified-live`.
- The myharvesthub repo is `harvesthub-reboot`. The live website is myharvesthub.com. Use both names correctly in docs.

---

## H1: Webhook signature correctness

**Problem.** The Monnify check uses `SHA-512(secret + body)`. Monnify probably specifies an HMAC-SHA512 of the body with the secret as the key. The current tests sign with the same helper that verifies, so they prove nothing.

**Do:**

1. Read the Monnify webhook documentation and the Crellab handler (`lib/payments/monnify.ts` and the webhook route). Find the signature rule. If they disagree, record both facts in the PRD disagreement log and follow the provider documentation.
2. Fix `verifyMonnifyWebhookSignature` to match the documented rule. Keep the constant-time compare.
3. Replace the self-signed tests with **known-answer tests**. Each test has a fixed body, a fixed secret, and a **hard-coded expected signature string** that you compute once with an independent tool (for example the `openssl` command) and paste into the test. Do the same for Paystack.
4. Add tests for: wrong secret, altered body, whitespace change in the body, empty signature, and wrong-length signature.
5. Mark Monnify `test mode only` and `unverified` in the PRD and docs. Add a line to open questions: confirm with a real test webhook from the Monnify dashboard.

**Done when:** the known-answer tests pass and no test computes its expected signature with the code under test.

---

## H2: Real persistence for ledger, wallets, and webhooks

**Problem.** Idempotency lives in an in-memory `Map`. The SQL has no idempotency table. The repository interface has no transaction boundary. With a real database, two concurrent spends could overdraw a wallet. A retried request could post twice.

**Do:**

### H2a. Schema (SQL and Prisma, kept in sync)

1. Add `idempotency_keys`: scope, key, request hash, result reference, status, created time. Add `UNIQUE (scope, key)`.
2. Add a wallet balance projection table (one row per wallet account) with `CHECK (balance_minor >= 0)`, unless the wallet type allows overdraft by config. Update it in the same transaction as the ledger entries.
3. Make ledger entries append-only at the database level: a trigger that blocks `UPDATE` and `DELETE` on ledger entries and transactions.
4. Enforce balanced transactions: a deferrable constraint trigger that checks that debits equal credits per ledger transaction at commit.
5. Keep or add `UNIQUE (provider, event_id)` for processed webhook events.
6. Add a unique constraint for ad event dedupe keys in the ads tables. Check what exists first.
7. Prisma cannot express triggers. Add them as a raw SQL migration step in the Prisma folder and document it. Add a test that checks the Prisma schema and the SQL define the same tables and columns.

### H2b. Transaction boundary

1. Add a `withTransaction` (unit of work) method to the repository interfaces in `modules/payments` and `modules/shared`.
2. The ledger service must post entries, update balances, and record the idempotency key in **one** transaction.
3. The balance check must use a row lock (`SELECT ... FOR UPDATE`) or a serializable transaction. Pick one. Record the choice and the reason in the PRD.
4. A repeated idempotency key with the same request hash returns the first result. The same key with a different request hash returns a clear conflict error.
5. The memory adapter must follow the same rules, so both adapters pass one shared contract suite.

### H2c. Postgres reference adapter

1. Build `modules/payments/src/adapters/postgres` with `pg`. It implements the repository interfaces, including `withTransaction`.
2. Read the connection string from the host config object. Never from code.
3. Use parameterized queries only.

### H2d. Integration tests

Tests run only when `DATABASE_URL` is set. Otherwise they skip with a clear message. Tests must cover:

1. Apply all migrations to an empty database.
2. Concurrent spend: 50 parallel spends against a wallet that has money for 10. Exactly 10 succeed. The balance never goes below zero.
3. Duplicate idempotency key: 20 parallel calls with one key post exactly once and return the same result.
4. Same key, different request: conflict error.
5. Webhook replay: the same event delivered 10 times in parallel is processed once.
6. Failure in the middle of a transaction leaves no partial entries and no balance change.
7. Append-only: an update or delete on ledger entries fails.
8. Unbalanced transaction fails at commit.
9. Escrow hold, partial release, and refund keep the invariants.
10. Reconciliation reads a consistent snapshot.
11. Ads event dedupe: a duplicate dedupe key is rejected or ignored as designed.

### H2e. CI staging

Create `ci/ci.yml` with a Postgres 16 service container, `DATABASE_URL` set, and a new job step for the integration tests. Keep the rest of the current workflow. Do not edit `.github/workflows/`. The owner copies the file and then deletes `ci/`.

**Done when:** all H2d tests pass against a local or container Postgres, the memory adapter passes the same contract suite, and the SQL and Prisma checks pass.

---

## H3: React as a peer dependency

**Problem.** `react` and `react-dom` are regular dependencies in `modules/ads` and `modules/payments`. A host would get a second copy of React and hooks would break.

**Do:**

1. In both packages, move React to `peerDependencies` with the range `>=18 <20`. Mark both peers optional with `peerDependenciesMeta`, because headless use does not need React.
2. Keep React 19 and its types in `devDependencies` for tests.
3. Update `package-lock.json`.
4. Add a smoke test that renders one component per module and confirms that no second React copy is bundled (check the built output for a React import, not a React bundle).
5. Write the tested React versions in each README.
6. This task answers the owner review note about React 19. Record the result in the PRD change logs.

**Done when:** `npm ci`, build, and tests pass, and `npm pack --dry-run` shows no React in the packed dependencies.

---

## H4: Ship the Tailwind v4 CSS file

**Problem.** `modules/shared/styles/` is not in the package `files`. Hosts cannot import `tailwind-v4.css`.

**Do:**

1. Add `styles` to `files` in `modules/shared/package.json`.
2. Add an `exports` entry for `./styles/tailwind-v4.css`.
3. Add a test that runs `npm pack --dry-run --json` and checks the file is in the list.
4. Update `docs/adoption.md` with the import line for Tailwind v4 hosts.

**Done when:** the pack test passes.

---

## H5: Dependency security

**Problem.** `npm audit` reports 2 critical findings from `vitest` (a dev dependency) and moderate findings.

**Do:**

1. Upgrade `vitest` and `@vitest/coverage-v8` to patched versions. Fix any test breakage.
2. Run `npm audit`. List what remains. For each item, fix it, or record why it is accepted (for example, dev-only and not exposed).
3. Add the script `audit:ci` that runs `npm audit --audit-level=high` for production and development dependencies. Add it to the QA profile.
4. Add the audit step to the staged `ci/ci.yml`.

**Done when:** `npm run audit:ci` passes or every remaining high item has a written reason in `docs/security-notes.md`.

---

## H6: Data kit API guard

**Problem.** The data kit HTTP API has no authentication.

**Do:**

1. Add an optional bearer-token guard. The token comes from the environment variable `SD_DATA_KIT_TOKEN` or a config field. Use a constant-time compare.
2. If the server binds to a non-loopback host and no token is set, **refuse to start**, unless the command has the explicit flag `--insecure`. Print a clear message.
3. No CORS headers by default. Add a config option for allowed origins.
4. Add tests for: no token on loopback works, no token on a public host refuses, a wrong token gets 401, a correct token works.
5. Add a short warning section to the API docs.
6. Approve the data kit manifest change: the generator scripts and `openapi.json` in `files`. Record the approval in the PRD change log.

**Done when:** the new tests pass.

---

## H7: Housekeeping

1. Set the `LICENSE` holder to "Sotonye Dagogo" and year 2026.
2. Update `analysis/open-questions.md`. Close: license holder, npm names (kept, dry-run), Monnify evidence (unverified), canonical myharvesthub repo, sample webhooks (documented examples only). Keep open: Monnify live check, real webhook samples, live browser UI pass, host adoption items.
3. Update `analysis/myharvesthub.md` and `modules/payments/docs/parity.md` so that `harvesthub-reboot` is the repo name and myharvesthub.com is the website.
4. Add a `docs/security-notes.md` with the accepted risks from H5 and the database design choices from H2.
5. Update the three PRD change logs, `docs/status.md`, the task queue, and the QA profile.

---

## Order

1. H1 and H2 first. They are the riskiest. H2 may use a separate branch from H1.
2. H3, H4, H5, and H6 can run in parallel after H1 and H2 merge.
3. H7 last.

## Final handoff

Write a handoff summary with: tasks done, gate results (including the Postgres tests), decisions made, dependency changes, and open items for the owner. Do not hide failures. If a test cannot run, say why.

## Final done check

- Known-answer signature tests exist for Paystack and Monnify.
- Postgres integration tests pass for concurrency, idempotency, replay, atomicity, append-only, and balance rules.
- React is a peer dependency in ads and payments.
- The Tailwind v4 file ships in the shared package.
- `npm audit` has no unexplained high or critical finding.
- The data kit API refuses to start on a public host without a token.
- The license holder is correct.
- `ci/ci.yml` is staged for the owner.
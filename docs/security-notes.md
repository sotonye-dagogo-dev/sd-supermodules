# Security Notes

Last updated: 2026-12-30.

## Dependency audit (H5)

`vitest` and `@vitest/coverage-v8` were upgraded from `^3.2.7` to `^5.1.2`. Before the upgrade, `npm audit` reported 2 critical and 5 moderate findings, all in the test toolchain. After the upgrade, `npm run audit:ci` (`npm audit --audit-level=high`) passes with no high or critical finding.

One moderate finding remains:

- `minimatch` (moderate) is a transitive dependency of `@typescript-eslint/typescript-estree`. It is a development-only lint tool. It is not a runtime dependency, it is not shipped in the package tarballs, and it is not exposed to host users. Accepted until the TypeScript ESLint toolchain updates its dependency.

No other dependency changes were made. The only dependency changes are `pg` and `@types/pg` for the Postgres adapter, the patched `vitest` and `@vitest/coverage-v8`, and moving React and React DOM to optional peer dependencies in ads and payments.

## Database design choices (H2)

The module owns no database. Hosts run the reference migrations in `modules/shared/migrations/` and `modules/payments/migrations/`. The Postgres adapter takes the connection string from the server-only host config object. Public config strips the database field.

- **Ledger is append-only at the database level.** Triggers block `UPDATE` and `DELETE` on `ledger_transactions` and `ledger_entries` in both SQL and Prisma host migrations. Prisma hosts run `migrations/prisma/001_ledger_triggers.sql` as a raw SQL migration step.
- **Balanced transactions are enforced at commit.** Deferred constraint triggers check that debits equal credits for each ledger transaction on commit. A broken transaction fails instead of becoming visible.
- **Idempotency is durable.** `idempotency_keys` has a unique `(scope, key)` pair and stores the request hash and result reference. A repeated key with the same request hash returns the first result. A repeated key with a different request hash returns `idempotency_conflict`. Ledger posting, balance update, and idempotency write run in one transaction.
- **Balance projection uses a row lock.** The default balance check locks the wallet balance row with `SELECT ... FOR UPDATE` inside the transaction, then checks funds before posting entries. This choice was picked over serializable isolation because it uses a narrow row lock, keeps ordinary transactions at read committed, and makes the balance check explicit in code. Transactions lock the wallet balance row first to keep lock order stable. Reconciliation reads its multi-page snapshot in a repeatable-read transaction.
- **Wallet balances cannot go below zero by default.** `wallet_balances` has `CHECK (balance_minor >= 0)` and is updated in the same transaction as ledger entries. For hosts whose wallet policy allows a configured overdraft, the documented variant replaces this check and keeps the app-level overdraft policy check. Do not remove the database check without a host policy decision.
- **Webhook replay is enforced by a unique key.** `processed_webhook_events` has `UNIQUE (provider, event_id)`. Parallel duplicate deliveries are processed once. The memory and Postgres adapters both verify this in contract and integration tests.
- **Ad events dedupe at the database level.** `ad_events` has a unique `dedupe_key` constraint and a unique partial index for non-null keys. Parallel duplicate dedupe keys store one event.

## API guard (H6)

The data kit HTTP API has an optional bearer token from `SD_DATA_KIT_TOKEN` or `ApiConfig.auth_token`, compared in constant time. A non-loopback bind without a token refuses to start unless the operator passes `--insecure`. No CORS headers are sent by default. Hosts list allowed origins with `ApiConfig.allowed_origins` or `--cors-origin`.

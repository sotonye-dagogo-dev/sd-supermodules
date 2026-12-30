# Shared Storage and Migrations

The shared module owns no database. Hosts run the reference migrations in their own migration tool.

## Reference migrations

- SQL: `modules/shared/migrations/sql/001_init.sql`
- Prisma schema: `modules/shared/migrations/prisma/schema.prisma`
- Prisma raw SQL step: `modules/shared/migrations/prisma/001_ledger_triggers.sql`

The SQL file creates ledger accounts, transactions, entries, idempotency keys, wallet balances, ad tables, and events. It is safe to reapply on a host database.

## Transaction and ledger rules

- `idempotency_keys` has a unique `(scope, key)` pair and stores the request hash, result reference, status, and creation time.
- `wallet_balances` has one row per projected wallet account with `CHECK (balance_minor >= 0)` by default.
- Ledger entries and transactions are append-only. Database triggers block `UPDATE` and `DELETE`.
- A deferred constraint trigger checks that debits equal credits for each ledger transaction at commit.

Prisma cannot express triggers. After `prisma migrate deploy`, run the raw SQL step:

```bash
psql "$DATABASE_URL" -f modules/shared/migrations/prisma/001_ledger_triggers.sql
```

## Overdraft variant

The default schema denies wallet overdraft with `CHECK (balance_minor >= 0)`. A host that enables `payments.wallet.allowOverdraft` must apply a documented migration variant that drops this check and adds a per-wallet floor rule for the configured `maxOverdraftMinor`. The default schema stays nonnegative.

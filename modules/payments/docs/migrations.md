# Payments Storage and Migrations

The payments module owns no database. Hosts run the reference migrations in their own migration tool.

## Repositories

`modules/payments/src/repositories.ts` defines the payments storage interfaces and an in-memory adapter:

- `payments`: save, get by id, get by provider and reference, list.
- `wallets`: save, get by id, get by account, list.
- `holds`: save, get by id, list by user.
- `webhookLog`: insert-if-absent replay guard, save, get, list.
- `proofs`: save, get, list by order.
- `withdrawals`: save, get, get by idempotency key, list by user.

`createMemoryPaymentsStorage()` clones records and uses opaque cursors for list pagination.

## Reference migrations

- SQL: `modules/payments/migrations/sql/001_payments.sql`
- Prisma: `modules/payments/migrations/prisma/schema.prisma`

The tables store money as `BIGINT` minor units and ISO currency codes. Idempotency is enforced by the unique provider and reference pair on payments and the unique idempotency key on withdrawal requests. The webhook log primary key is `provider:eventId`.

## Drizzle note

Crellab uses Drizzle ORM. To use this schema with Drizzle, define matching `pgTable` models from the Drizzle schema file and keep the column names, currency scale, integer minor-unit checks, and unique constraints from the SQL reference. Keep `amount_minor`, `captured_minor`, and `released_minor` as `bigint({ mode: "number" })` with checked non-negative values. Do not add a database dependency to this package. The host owns the Drizzle setup and migrations.

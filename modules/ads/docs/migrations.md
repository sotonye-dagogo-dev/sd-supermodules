# Ads Storage and Migrations

The ads module owns no database. Hosts run the reference migrations in their own migration tool.

## Repositories

`modules/ads/src/repositories.ts` defines the ads storage interfaces and an in-memory adapter:

- `ads`: shared ad records with save, get, list all, list active, append event, and list events.
- `slots`: save, get, and list slot records.
- `events`: append, insert-if-absent with a dedupe key, and list by ad, slot, provider, type, or time range.
- `reports`: save, get, list, and record an event into a daily report by slot and day.
- `audit`: append and list admin audit records with actor, time, action, and before and after data.

`createMemoryAdsStorage()` clones records and uses opaque cursors for list pagination. It reuses the shared memory ads repository for ad records.

## Reference migrations

- SQL: `modules/ads/migrations/sql/001_ads.sql`
- Prisma: `modules/ads/migrations/prisma/schema.prisma`

The SQL file creates the ads module tables and adds missing columns when the host already applied the shared `001_init.sql` ad tables. The unique dedupe key on `ad_events` prevents duplicate impressions and clicks. The daily report table is keyed by slot id and day.

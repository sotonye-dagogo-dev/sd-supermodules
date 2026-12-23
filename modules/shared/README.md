# @sd-supermodules/shared

Shared base for all `sd-supermodules` packages. It has no database and no stored secrets.

## Contents

- **Config system:** JSON Schema source in `src/config/schema.ts`. One loader in `src/config/loader.ts`. Validation errors include the field path. No input returns safe defaults.
- **Design tokens:** CSS variable defaults in `src/tokens/tokens.ts`. Host overrides enter through config. A Tailwind preset maps semantic names to the variables.
- **Event contract:** Typed events with a version field in `src/events/events.ts`. Events cover ad impression, ad click, payment success, payment failure, and ledger entry posted.
- **Ledger contract:** Double-entry types and invariants in `src/ledger/ledger.ts`. Money is an integer in minor units. Debits equal credits. Entries are append-only. A balance equals the sum of entries.
- **Provider interface:** One adapter shape in `src/providers/provider.ts` for ad networks, payment providers, and AI providers. A fake provider is included for tests.
- **Storage interface:** Repository interfaces in `src/storage/interfaces.ts`. Reference SQL and Prisma migrations live under `migrations/`. The host runs migrations.
- **Secrets rule:** Server config is branded in `src/secrets/server-config.ts`. `scanClientSource` and the root lint rule block secret names in client code.
- **Contract test harness:** `src/contracts/provider-contract.ts` and `src/contracts/storage-contract.ts`. The Node adapter in `src/adapters/node.ts` passes both.

## Usage

```ts
import { loadConfig, buildTokensCss, createTailwindPreset } from "@sd-supermodules/shared";

const config = loadConfig({ tokens: { "--color-primary": "#00623b" } });
const css = buildTokensCss(config);
const preset = createTailwindPreset(config);
```

```ts
import { createServerConfig, getProviderSecret, publicConfig } from "@sd-supermodules/shared";

const serverConfig = createServerConfig({
  providers: { paystack: { apiKey: "host supplies this on the server" } },
});
const key = getProviderSecret(serverConfig, "paystack");
const clientConfig = publicConfig(serverConfig);
```

## Migrations

The module owns no database. Merge `migrations/prisma/schema.prisma` into the host schema, or run `migrations/sql/001_init.sql` on the host database.

## Tests

```bash
npm run test --workspace @sd-supermodules/shared
npm run test:contract --workspace @sd-supermodules/shared
```

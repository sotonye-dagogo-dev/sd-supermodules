# @sd-supermodules/shared

Shared base for all `sd-supermodules` packages. It has no database and no stored secrets.

## Contents

- **Config system:** JSON Schema source in `src/config/schema.ts`. One loader in `src/config/loader.ts`. Validation errors include the field path. No input returns safe defaults. `tokenAliases` maps module tokens to host CSS variables. `tokenDiscovery` turns runtime host variable discovery on or off.
- **Design tokens:** Light and dark default themes in `src/tokens/tokens.ts`. `renderThemeCss` emits light, dark, explicit mode, and reduced motion CSS. Host overrides enter through config, aliases, or runtime discovery. A Tailwind v3 preset maps semantic names to variables. A Tailwind v4 `@theme` output is in `styles/tailwind-v4.css` and `buildTailwindThemeCss`. The default theme notes and contrast table are in `docs/default-theme.md`.
- **Event contract:** Typed events with a version field in `src/events/events.ts`. Events cover ad impression, ad click, payment success, payment failure, and ledger entry posted.
- **Ledger contract:** Double-entry types and invariants in `src/ledger/ledger.ts`. Money is an integer in minor units. Debits equal credits. Entries are append-only. A balance equals the sum of entries.
- **Provider interface:** One adapter shape in `src/providers/provider.ts` for ad networks, payment providers, and AI providers. A fake provider is included for tests.
- **Storage interface:** Repository interfaces in `src/storage/interfaces.ts`. Reference SQL and Prisma migrations live under `migrations/`. The host runs migrations.
- **Secrets rule:** Server config is branded in `src/secrets/server-config.ts`. `scanClientSource` and the root lint rule block secret names in client code.
- **Contract test harness:** `src/contracts/provider-contract.ts` and `src/contracts/storage-contract.ts`. The Node adapter in `src/adapters/node.ts` passes both.

## Usage

```ts
import {
  buildTailwindThemeCss,
  buildThemeCss,
  createTailwindPreset,
  loadConfig,
  resolveThemeTokens,
} from "@sd-supermodules/shared";

const config = loadConfig({
  tokens: { "--color-primary": "#00623b" },
  tokenAliases: { "--color-primary": "--color-accent" },
  tokenDiscovery: { enabled: true },
});
const css = buildThemeCss(config);
const preset = createTailwindPreset(config);
const tailwindV4Css = buildTailwindThemeCss(config);
const { tokens, warnings } = resolveThemeTokens({ config });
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

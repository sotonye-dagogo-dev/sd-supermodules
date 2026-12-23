# Host Adoption Guide

Host projects install the packages they need. They supply config and storage.
The modules own no database and no secrets.

## Install

```bash
npm install @sd-supermodules/shared @sd-supermodules/payments
```

The data kit client is `@sd-supermodules/data-kit-client`.
The Python core is `sd-supermodules-data-kit`.

## Config

Create one server config object in server-only code.

```ts
import { createServerConfig } from "@sd-supermodules/shared";

export const serverConfig = createServerConfig({
  currency: "NGN",
  tokens: { "--color-primary": "#00623b" },
  providers: {
    paystack: { testMode: true },
  },
});
```

Never import the server config from client code.
Use `publicConfig(serverConfig)` to pass safe values to the browser.

## Migrations

The module ships reference migrations. The host runs them.

- SQL: `node_modules/@sd-supermodules/shared/migrations/sql/001_init.sql`
- Prisma: merge `migrations/prisma/schema.prisma` into the host schema.

## Renovate example

Add this rule to the host `renovate.json`. Renovate groups all module updates into one pull request.

```json
{
  "$schema": "https://docs.renovatebot.com/renovate-schema.json",
  "extends": ["config:recommended"],
  "packageRules": [
    {
      "groupName": "sd-supermodules",
      "matchPackageNames": [
        "@sd-supermodules/shared",
        "@sd-supermodules/ads",
        "@sd-supermodules/payments",
        "@sd-supermodules/data-kit-client"
      ],
      "matchManagers": ["npm"],
      "automerge": false,
      "separateMajorMinor": true
    }
  ]
}
```

For the Python core, add a `pep621` rule with package name `sd-supermodules-data-kit` if the host installs it.

## Design tokens

Import the CSS variables once in the host global stylesheet:

```ts
import { buildTokensCss, loadConfig } from "@sd-supermodules/shared";

const config = loadConfig({ tokens: { "--color-primary": "#00623b" } });
const css = buildTokensCss(config);
```

Map the same tokens in Tailwind with `createTailwindPreset(config)`.

## Checks in the host

Run the shared contract tests when the host adds a storage adapter or provider adapter.

```ts
import { runProviderContract } from "@sd-supermodules/shared/contracts";
```

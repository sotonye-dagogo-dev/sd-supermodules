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

The module default theme is a fallback. The host design system is the authority.
The default theme has light and dark modes. It includes color, spacing, radius, type, motion, and elevation tokens.

### Light, dark, and host overrides

Write the theme CSS once in the host global stylesheet. The output includes `:root`, a system dark media query, a `[data-theme="dark"]` block, and a reduced motion rule.

```ts
import { buildThemeCss, loadConfig } from "@sd-supermodules/shared";

const config = loadConfig({ tokens: { "--color-primary": "#00623b" } });
const css = buildThemeCss(config);
```

Use `data-theme="dark"` or `data-theme="light"` on the root element to force a mode.

Map module token names to host CSS variables with `tokenAliases`. Runtime discovery reads host CSS variables in the browser. A missing alias target adds a warning and keeps the default value.

```ts
import { loadConfig, resolveThemeTokens } from "@sd-supermodules/shared";

const config = loadConfig({
  tokenAliases: { "--color-primary": "--color-accent" },
  tokenDiscovery: { enabled: true },
  tokens: { "--color-surface": "#ffffff" },
});

const { tokens, warnings } = resolveThemeTokens({ config });
```

Precedence is: selected default mode, then host CSS discovery or aliases, then explicit config `tokens`.

### Tailwind v3 preset

Hosts with `tailwind.config.ts` use the preset. The preset maps semantic class names to CSS variables.

```ts
import { createTailwindPreset, loadConfig } from "@sd-supermodules/shared";

const config = loadConfig({ tokens: { "--color-primary": "#00623b" } });
export default {
  presets: [createTailwindPreset(config)],
};
```

### Tailwind v4 `@theme`

Hosts with Tailwind v4 use `@theme` in CSS and no config file.
The package ships the generated reference file as `@sd-supermodules/shared/styles/tailwind-v4.css`.
The file has an `@theme` block with all default token names.
Build the same CSS from config with `buildTailwindThemeCss(config)` and write it to the host app.

```css
@import "tailwindcss";
@import "@sd-supermodules/shared/styles/tailwind-v4.css";
```

Import the theme CSS from `buildThemeCss` after the `@theme` block so host overrides and dark mode values win.

## Checks in the host

Run the shared contract tests when the host adds a storage adapter or provider adapter.

```ts
import { runProviderContract } from "@sd-supermodules/shared/contracts";
```

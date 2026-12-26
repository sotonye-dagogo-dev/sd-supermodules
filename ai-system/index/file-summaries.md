# File Summaries (Index-First Lookup)

> **Metadata**
> - last-updated-by: cloud-session (execute-feature A2a and A2b, sync-context, and update-ai-system)
> - last-verified-against-code: 2026-12-26
> - staleness-policy: auto-regenerable

> **Overview:** 1-3 lines per source file.

---

### modules/shared/src/adapters/node.ts
- **Purpose:** Node adapter that passes the provider and storage contract suites.
- **Exports:** `createNodeAdapter`.
- **Last-changed:** 2026-12-23

### modules/shared/src/config/schema.ts
- **Purpose:** JSON Schema definitions for shared config, server config, provider server settings, token aliases, and token discovery.
- **Exports:** `sharedConfigSchema`, `serverConfigSchema`, `SharedConfig`, `ServerConfig`.
- **Last-changed:** 2026-12-26

### modules/shared/src/config/loader.ts
- **Purpose:** JSON Schema config loader with path errors, defaults, server config branding, and public config stripping. Keeps token aliases and discovery in public config.
- **Exports:** `validateConfig`, `loadConfig`, `loadServerConfig`, `isServerConfig`, `toPublicConfig`, `ConfigValidationError`.
- **Last-changed:** 2026-12-26

### modules/shared/src/tokens/tokens.ts
- **Purpose:** Light and dark default themes for color, spacing, radius, type, motion, and elevation. Token merge, theme CSS, alias resolution, runtime host discovery, alias warnings, Tailwind v3 preset, and Tailwind v4 `@theme` output.
- **Exports:** `LIGHT_TOKENS`, `DARK_TOKENS`, `DEFAULT_TOKENS`, `mergeTokens`, `renderTokensCss`, `buildTokensCss`, `renderThemeCss`, `buildThemeCss`, `resolveThemeTokens`, `validateTokenAliases`, `detectHostTokenSource`, `createTailwindPreset`, `tailwindPreset`, `renderTailwindThemeCss`, `buildTailwindThemeCss`.
- **Last-changed:** 2026-12-26

### modules/shared/styles/tailwind-v4.css
- **Purpose:** Generated Tailwind v4 `@theme` CSS output for the default light token set.
- **Exports:** n/a (CSS file)
- **Last-changed:** 2026-12-26

### modules/shared/docs/default-theme.md
- **Purpose:** Default light and dark theme design notes, token scales, WCAG AA contrast table, alias and discovery notes, and static UI gate results.
- **Exports:** n/a (design document)
- **Last-changed:** 2026-12-26

### modules/shared/README.md
- **Purpose:** Shared package overview, config, tokens, aliases, discovery, and Tailwind v3 and v4 usage.
- **Exports:** n/a (package README)
- **Last-changed:** 2026-12-26

### modules/shared/src/events/events.ts
- **Purpose:** Versioned event contract and validation for ads, payments, and ledger events.
- **Exports:** `EVENT_NAMES`, `createEvent`, `validateEvent`.
- **Last-changed:** 2026-12-23

### modules/shared/src/ledger/ledger.ts
- **Purpose:** Double-entry ledger types, invariants, balance calculation, and append-only in-memory ledger.
- **Exports:** `postLedgerTransaction`, `assertBalanced`, `computeBalance`, `Ledger`, `LedgerError`.
- **Last-changed:** 2026-12-23

### modules/shared/src/providers/provider.ts
- **Purpose:** One provider adapter shape for ad, payment, and AI providers plus a fake provider.
- **Exports:** `defineProvider`, `createFakeProvider`.
- **Last-changed:** 2026-12-23

### modules/shared/src/storage/interfaces.ts
- **Purpose:** Repository interfaces for ledger, ads, and events storage.
- **Exports:** `LedgerRepository`, `AdsRepository`, `EventsRepository`, `StorageAdapter`, and record types.
- **Last-changed:** 2026-12-23

### modules/shared/src/storage/memory.ts
- **Purpose:** In-memory storage repositories for tests and local use.
- **Exports:** `createMemoryStorage`, repository factory functions.
- **Last-changed:** 2026-12-23

### modules/shared/src/secrets/server-config.ts
- **Purpose:** Server config helpers for provider secrets and public config export.
- **Exports:** `createServerConfig`, `assertServerConfig`, `getProviderConfig`, `getProviderSecret`, `publicConfig`.
- **Last-changed:** 2026-12-23

### modules/shared/src/secrets/client-scan.ts
- **Purpose:** Scan client source text for secret names and key formats.
- **Exports:** `scanClientSource`, `isClientSecretSafe`.
- **Last-changed:** 2026-12-23

### modules/shared/src/contracts/provider-contract.ts
- **Purpose:** Shared provider contract test suite.
- **Exports:** `runProviderContract`.
- **Last-changed:** 2026-12-23

### modules/shared/src/contracts/storage-contract.ts
- **Purpose:** Shared storage contract test suite.
- **Exports:** `runStorageContract`.
- **Last-changed:** 2026-12-23

### modules/shared/migrations/sql/001_init.sql
- **Purpose:** Reference SQL migration for ledger, ad slots, ads, ad events, and events tables.
- **Exports:** n/a (SQL migration)
- **Last-changed:** 2026-12-23

### modules/shared/migrations/prisma/schema.prisma
- **Purpose:** Reference Prisma schema for shared tables.
- **Exports:** n/a (Prisma schema)
- **Last-changed:** 2026-12-23

### modules/ads/src/index.ts
- **Purpose:** Ads package skeleton with slot descriptor and impression event.
- **Exports:** `ADS_MODULE_VERSION`, `createAdSlot`, `createImpressionEvent`.
- **Last-changed:** 2026-12-23

### modules/payments/src/money.ts
- **Purpose:** Currency registry and integer minor-unit helpers. Includes NGN naira and kobo conversion, multi-currency scales, rounding, bounds, and input checks.
- **Exports:** `DEFAULT_CURRENCY`, `CURRENCIES`, `MoneyError`, `toMinorUnits`, `fromMinorUnits`, `nairaToKobo`, `koboToNaira`, `createMoney`, `assertMinorUnits`.
- **Last-changed:** 2026-12-26

### modules/payments/src/index.ts
- **Purpose:** Payments package entry point with custody rule, payment event helper, and exports for money, webhooks, and provider adapters.
- **Exports:** `PAYMENTS_MODULE_VERSION`, `DEFAULT_CURRENCY`, `CUSTODY_RULE`, `createPaymentSucceededEvent`, plus money, webhook, and provider exports.
- **Last-changed:** 2026-12-26

### modules/payments/src/providers/types.ts
- **Purpose:** Shared payment adapter operation input and result types, validation helpers, response builders, and `ProviderRequestError`.
- **Exports:** Payment adapter input and result types and validation helpers.
- **Last-changed:** 2026-12-26

### modules/payments/src/providers/http.ts
- **Purpose:** Provider HTTP wrapper with injectable fetch, 15 second timeout, JSON parse, and status error mapping.
- **Exports:** `requestProvider`, `requestProviderJson`, `mapHttpStatusError`, `ProviderFetch`, `JSON_HEADERS`, `PROVIDER_REQUEST_TIMEOUT_MS`.
- **Last-changed:** 2026-12-26

### modules/payments/src/providers/signature.ts
- **Purpose:** Timing safe hex signature comparison with length and format checks.
- **Exports:** `timingSafeHexEqual`.
- **Last-changed:** 2026-12-26

### modules/payments/src/providers/paystack.ts
- **Purpose:** Paystack adapter for initialize, verify, transfer, raw-body webhook signature checks, and charge, transfer, and dedicated account webhook parsing.
- **Exports:** `createPaystackAdapter`, `verifyPaystackWebhookSignature`, `PAYSTACK_PROVIDER_ID`, `PAYSTACK_BASE_URL`, `PAYSTACK_CAPABILITIES`.
- **Last-changed:** 2026-12-26

### modules/payments/src/providers/monnify.ts
- **Purpose:** Test-mode Monnify adapter for initialize, verify, token caching, raw-body webhook signature checks, and `SUCCESSFUL_TRANSACTION` parsing.
- **Exports:** `createMonnifyAdapter`, `verifyMonnifyWebhookSignature`, `MONNIFY_PROVIDER_ID`, `MONNIFY_PROVIDER_LABEL`, `MONNIFY_SANDBOX_BASE_URL`, `MONNIFY_CAPABILITIES`.
- **Last-changed:** 2026-12-26

### modules/payments/tests/providers/helpers.ts
- **Purpose:** Fake HTTP helper that records calls and parses JSON request bodies for provider tests.
- **Exports:** n/a (test helper)
- **Last-changed:** 2026-12-26

### modules/payments/tests/providers/paystack.test.ts
- **Purpose:** Paystack adapter tests for request shapes, error mapping, timeouts, signatures, fixtures, and shared provider contract checks over fake HTTP.
- **Exports:** n/a (test file)
- **Last-changed:** 2026-12-26

### modules/payments/tests/providers/monnify.test.ts
- **Purpose:** Monnify adapter tests for auth, token cache, unit conversion, test mode lock, errors, signatures, fixtures, and shared provider contract checks over fake HTTP.
- **Exports:** n/a (test file)
- **Last-changed:** 2026-12-26

### modules/payments/src/webhook.ts
- **Purpose:** Webhook payload normalization, sanitized payload check, replay guard, and replay helper.
- **Exports:** `parsePaystackWebhook`, `parseMonnifyWebhook`, `createWebhookReplayGuard`, `replayWebhooks`, `assertSanitizedPayload`.
- **Last-changed:** 2026-12-23

### modules/payments/tests/webhook-replay.test.ts
- **Purpose:** Replay tests for sanitized Paystack and Monnify payload fixtures.
- **Exports:** n/a (test file)
- **Last-changed:** 2026-12-23

### modules/payments/tests/fixtures/
- **Purpose:** Sanitized Paystack and Monnify webhook payload fixtures for replay tests.
- **Exports:** n/a (JSON fixtures)
- **Last-changed:** 2026-12-23

### modules/payments/tests/index.test.ts
- **Purpose:** Payments skeleton tests for version, custody rule, and event helper.
- **Exports:** n/a (test file)
- **Last-changed:** 2026-12-23

### modules/payments/tests/money.test.ts
- **Purpose:** Tests for minor-unit conversion, rounding, bounds, floats, negatives, unknown currencies, and multi-currency scales.
- **Exports:** n/a (test file)
- **Last-changed:** 2026-12-26

### modules/data-kit/src/index.ts
- **Purpose:** TypeScript client skeleton for the data kit.
- **Exports:** `DATA_KIT_CLIENT_VERSION`, `createDataKitClient`.
- **Last-changed:** 2026-12-23

### modules/data-kit/core-py/src/sd_data_kit/profile.py
- **Purpose:** Deterministic column and dataset profiling.
- **Exports:** `ColumnProfile`, `DatasetProfile`, `profile_records`.
- **Last-changed:** 2026-12-23

### modules/data-kit/core-py/src/sd_data_kit/commentary.py
- **Purpose:** Deterministic rule-based commentary from profile facts.
- **Exports:** `generate_commentary`.
- **Last-changed:** 2026-12-23

### modules/data-kit/core-py/src/sd_data_kit/charts.py
- **Purpose:** UI-agnostic bar chart spec builder.
- **Exports:** `build_bar_chart_spec`.
- **Last-changed:** 2026-12-23

### modules/data-kit/core-py/tests/test_core.py
- **Purpose:** Tests for profiling, deterministic commentary, and chart specs.
- **Exports:** n/a (test file)
- **Last-changed:** 2026-12-23

### modules/data-kit/benchmarks/engine_benchmark.py
- **Purpose:** Compare DuckDB, Polars, and pandas load, query, total time, and memory.
- **Exports:** CLI script.
- **Last-changed:** 2026-12-23

### modules/ads/PRD.md
- **Purpose:** Draft ads module PRD with version plan, capabilities, stack rows, readiness checklist, and evidence. myharvesthub is the v1 and v2 base. Along is greenfield and the pilot. Transact Store reboot is a greenfield consumer.
- **Exports:** n/a (PRD document)
- **Last-changed:** 2026-12-26

### modules/data-kit/PRD.md
- **Purpose:** Draft data kit PRD with tiers, benchmark results, delivery list, and evidence. Transact Store reboot is greenfield with skipped analysis.
- **Exports:** n/a (PRD document)
- **Last-changed:** 2026-12-26

### modules/payments/PRD.md
- **Purpose:** Draft payments PRD with custody rule, version plan, money and provider adapter notes, webhook replay tests, and parity list. Uses adapter id `monnify`, label `Moniepoint (Monnify)`, and test mode only.
- **Exports:** n/a (PRD document)
- **Last-changed:** 2026-12-26

### modules/payments/README.md
- **Purpose:** Payments package overview, custody rule, money helper notes, provider adapter usage, error codes, provider status, and test command.
- **Exports:** n/a (package README)
- **Last-changed:** 2026-12-26

### analysis/Crellab.md
- **Purpose:** Evidence-based Crellab analysis with adapter id `monnify` and label `Moniepoint (Monnify)`.
- **Exports:** n/a (analysis document)
- **Last-changed:** 2026-12-26

### analysis/Transact-Store.md
- **Purpose:** Skipped analysis. Reboot planned. Greenfield consumer with no repository access needed.
- **Exports:** n/a (analysis document)
- **Last-changed:** 2026-12-26

### analysis/open-questions.md
- **Purpose:** Resolved and open questions with owner items.
- **Exports:** n/a (analysis document)
- **Last-changed:** 2026-12-26

### scripts/check-writing.mjs
- **Purpose:** Check docs for em dashes and complex words. Skips folders that do not exist.
- **Exports:** CLI script.
- **Last-changed:** 2026-12-26

### scripts/check-client-secrets.mjs
- **Purpose:** Block secret names and key formats in client code.
- **Exports:** CLI script.
- **Last-changed:** 2026-12-23

### scripts/actionlint.sh
- **Purpose:** Run actionlint on `ci/` and `.github/workflows/`.
- **Exports:** shell script.
- **Last-changed:** 2026-12-23

### scripts/release-dry-run.mjs
- **Purpose:** Run Changesets status and npm pack dry run.
- **Exports:** CLI script.
- **Last-changed:** 2026-12-23

### scripts/setup-hooks.mjs
- **Purpose:** Set git hooks path to `.githooks` outside CI.
- **Exports:** CLI script.
- **Last-changed:** 2026-12-23

### docs/adoption.md
- **Purpose:** Host adoption guide with config, migrations, Tailwind v3 and v4 usage, token alias examples, and Renovate example.
- **Exports:** n/a (guide)
- **Last-changed:** 2026-12-26

### docs/status.md
- **Purpose:** Current done, open, owner needs, and QA status after tasks A2a and A2b.
- **Exports:** n/a (status document)
- **Last-changed:** 2026-12-26

### .github/workflows/ci.yml and .github/workflows/release.yml
- **Purpose:** CI and release workflows copied by the owner from the old `ci/` staging folder.
- **Exports:** n/a (workflow files)
- **Last-changed:** 2026-12-25

### ai-system/planning/directive-set-slice-1-plan.md
- **Purpose:** Planning output for the directive set fixes and slice 1 builds.
- **Exports:** n/a (planning document)
- **Last-changed:** 2026-12-25

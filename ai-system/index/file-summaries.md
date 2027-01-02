# File Summaries (Index-First Lookup)

> **Metadata**
> - last-updated-by: cloud-session (execute-feature playground directive P1a to P.Final, sync-context, and update-ai-system)
> - last-verified-against-code: 2027-01-02
> - staleness-policy: auto-regenerable

> **Overview:** 1-3 lines per source file.

---

### modules/shared/src/adapters/node.ts
- **Purpose:** Node adapter that passes the provider and storage contract suites.
- **Exports:** `createNodeAdapter`.
- **Last-changed:** 2026-12-23

### modules/shared/src/config/schema.ts
- **Purpose:** JSON Schema definitions for shared config, server config, provider server settings, token aliases, token discovery, the public payments section, the public ads section, and ads network provider settings.
- **Exports:** `sharedConfigSchema`, `serverConfigSchema`, `SharedConfig`, `ServerConfig`, `PaymentsConfig`, `PaymentFeeRuleConfig`, `AdsConfig`, `AdTargetingConfig`.
- **Last-changed:** 2026-12-30

### modules/shared/src/config/loader.ts
- **Purpose:** JSON Schema config loader with path errors, defaults, server config branding, and public config stripping. Keeps token aliases, discovery, payments, and ads settings in public config.
- **Exports:** `validateConfig`, `loadConfig`, `loadServerConfig`, `isServerConfig`, `toPublicConfig`, `ConfigValidationError`.
- **Last-changed:** 2026-12-27

### modules/shared/tests/payments-config.test.ts
- **Purpose:** Tests for payments config defaults, provider modes, currency and wallet validation, fee rules, commission bounds, and server provider secret fields.
- **Exports:** n/a (test file)
- **Last-changed:** 2026-12-26

### modules/shared/tests/ads-config.test.ts
- **Purpose:** Tests for ads config defaults, source order, label, consent, tracking, caps, fallback, slot mappings, and server-only network provider settings.
- **Exports:** n/a (test file)
- **Last-changed:** 2026-12-27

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
- **Purpose:** Versioned event contract and validation for ads, payments, and ledger events. Ad impression and click payloads carry dedupe key and page view id.
- **Exports:** `EVENT_NAMES`, `createEvent`, `validateEvent`.
- **Last-changed:** 2026-12-27

### modules/shared/src/ledger/ledger.ts
- **Purpose:** Double-entry ledger types, invariants, balance calculation, and append-only in-memory ledger.
- **Exports:** `postLedgerTransaction`, `assertBalanced`, `computeBalance`, `Ledger`, `LedgerError`.
- **Last-changed:** 2026-12-23

### modules/shared/src/providers/provider.ts
- **Purpose:** One provider adapter shape for ad, payment, and AI providers plus a fake provider.
- **Exports:** `defineProvider`, `createFakeProvider`.
- **Last-changed:** 2026-12-23

### modules/shared/src/storage/interfaces.ts
- **Purpose:** Repository interfaces for ledger, ads, and events storage. Ad records carry targeting, status, creative fields, and slot links.
- **Exports:** `LedgerRepository`, `AdsRepository`, `EventsRepository`, `StorageAdapter`, and record types.
- **Last-changed:** 2026-12-30

### modules/shared/src/storage/memory.ts
- **Purpose:** In-memory storage adapter with serialized transaction snapshots, rollback, balances, idempotency, ads, and events.
- **Exports:** `createMemoryStorage`
- **Last-changed:** 2026-12-30

### modules/shared/src/secrets/server-config.ts
- **Purpose:** Server config helpers for provider secrets and public config export.
- **Exports:** `createServerConfig`, `assertServerConfig`, `getProviderConfig`, `getProviderSecret`, `publicConfig`.
- **Last-changed:** 2026-12-30

### modules/shared/src/secrets/client-scan.ts
- **Purpose:** Scan client source text for secret names and key formats.
- **Exports:** `scanClientSource`, `isClientSecretSafe`.
- **Last-changed:** 2026-12-23

### modules/shared/src/contracts/provider-contract.ts
- **Purpose:** Shared provider contract test suite.
- **Exports:** `runProviderContract`.
- **Last-changed:** 2026-12-23

### modules/shared/src/contracts/storage-contract.ts
- **Purpose:** Shared storage contract suite for ledger, idempotency, balances, webhook replay, ads dedupe, rollback, and concurrency.
- **Exports:** `runStorageContract`
- **Last-changed:** 2026-12-30

### modules/shared/migrations/sql/001_init.sql
- **Purpose:** Reference SQL schema with idempotency keys, wallet balance projection, ledger triggers, deferred balance checks, and ad event dedupe constraints.
- **Exports:** n/a (SQL migration)
- **Last-changed:** 2026-12-30

### modules/shared/migrations/prisma/schema.prisma
- **Purpose:** Reference Prisma schema aligned with shared SQL tables and columns, including idempotency, wallet balances, ledger relation, and ad events.
- **Exports:** n/a (Prisma schema)
- **Last-changed:** 2026-12-30

### modules/ads/src/index.ts
- **Purpose:** Ads package entry point exporting the slot schema, fill engine, consent, targeting, controls, tracking, providers, repositories, HTTP, CDN, Next.js adapter, and admin service.
- **Exports:** `ADS_MODULE_VERSION`, `createAdSlot`, `createImpressionEvent`, plus module exports.
- **Last-changed:** 2026-12-27

### modules/ads/src/types.ts
- **Purpose:** Ads placements, slot states, size hints, targeting context, candidates, fill results and reasons, and provider payload types.
- **Exports:** `AD_PLACEMENT_TYPES`, slot, candidate, targeting, and fill types.
- **Last-changed:** 2026-12-27

### modules/ads/src/slot-schema.ts
- **Purpose:** JSON Schema for ad slots and fill results plus schema-backed validation helpers.
- **Exports:** `adSlotSchema`, `adFillResultSchema`, validators.
- **Last-changed:** 2026-12-27

### modules/ads/src/slot.ts
- **Purpose:** Slot creation and validation against the JSON Schema with issue paths without a `$` prefix.
- **Exports:** `createAdSlot`, `validateAdSlot`.
- **Last-changed:** 2026-12-27

### modules/ads/src/fill.ts
- **Purpose:** Fill engine that walks provider order with per-source timeouts, moves on failure or timeout, treats all-skipped attempts as `all_failed`, and runs ad-block house fallback.
- **Exports:** `createFillEngine`, fill provider adapter and options types.
- **Last-changed:** 2026-12-27

### modules/ads/src/consent.ts
- **Purpose:** Consent gate with boolean cookie adapter for Along, category consent adapter, snapshot checks, and script load guard.
- **Exports:** `createConsentGate`, `createAlongCookieConsent`, `createCategoryConsent`, consent types.
- **Last-changed:** 2026-12-27

### modules/ads/src/controls.ts
- **Purpose:** Frequency cap service with client storage and optional server check.
- **Exports:** `createFrequencyCapService`, cap types.
- **Last-changed:** 2026-12-27

### modules/ads/src/targeting.ts
- **Purpose:** Case-insensitive matching for page, category, and locale targeting rules.
- **Exports:** `matchesTargeting`.
- **Last-changed:** 2026-12-27

### modules/ads/src/tracking.ts
- **Purpose:** Impression and click event helpers, dedupe keys, viewability tracker, and event batcher with retries.
- **Exports:** `createImpressionEvent`, `createClickEvent`, `createViewabilityTracker`, `createAdEventBatcher`, `impressionDedupeKey`, `clickDedupeKey`.
- **Last-changed:** 2026-12-27

### modules/ads/src/repositories.ts
- **Purpose:** Ads storage interfaces and in-memory adapter for slots, house ads, events, daily reports, and admin audit records.
- **Exports:** `AdsStorageAdapter`, `createMemoryAdsStorage`, repository record and filter types.
- **Last-changed:** 2026-12-27

### modules/ads/src/providers/house.ts
- **Purpose:** House ads provider that reads active ads from shared storage, matches targeting, and returns a candidate.
- **Exports:** `createHouseAdsProvider`.
- **Last-changed:** 2026-12-27

### modules/ads/src/providers/adsense.ts
- **Purpose:** AdSense provider with seeded unit ids, consent check, and script details. Tests use fake HTTP.
- **Exports:** `createAdSenseProvider`.
- **Last-changed:** 2026-12-27

### modules/ads/src/providers/ad-manager.ts
- **Purpose:** Ad Manager free tier provider with network code and unit mappings, consent check, and script details. Tests use fake HTTP.
- **Exports:** `createAdManagerProvider`.
- **Last-changed:** 2026-12-27

### modules/ads/src/providers/fake.ts
- **Purpose:** Deterministic fake ads provider for tests and local flows.
- **Exports:** `createFakeAdsProvider`.
- **Last-changed:** 2026-12-27

### modules/ads/src/providers/network-script.ts
- **Purpose:** Consent-gated network script fetch with timeout. Returns script text unchanged and never edits network ad code.
- **Exports:** `loadNetworkScript`, script fetch types.
- **Last-changed:** 2026-12-27

### modules/ads/src/http.ts
- **Purpose:** Framework-neutral HTTP handlers for fill, event intake, and house ad listing with JSON body parsing and response mapping.
- **Exports:** `createAdsHttpHandlers`, request and response types.
- **Last-changed:** 2026-12-27

### modules/ads/src/adapters/next.ts
- **Purpose:** Next.js Request and Response adapter for the framework-neutral ads handlers with no Next.js package import.
- **Exports:** `createNextAdsHandler`, request and response helpers.
- **Last-changed:** 2026-12-27

### modules/ads/src/cdn.ts
- **Purpose:** CDN script builder that reserves slot space, fetches fill results, waits for consent, lazy loads network scripts near viewport, and mounts house or network ads.
- **Exports:** `createAdCdnScript`, config types.
- **Last-changed:** 2026-12-27

### modules/ads/src/admin/service.ts
- **Purpose:** Admin service for house ad list and edit, slot list, daily reports, host role guard checks, and audit writes.
- **Exports:** `createAdsAdminService`, `createRoleGuard`, `AdsAdminError`, admin types.
- **Last-changed:** 2026-12-27

### modules/ads/src/admin/ui/index.ts
- **Purpose:** Admin page exports for list, editor, slots, report, and denied views.
- **Exports:** `HouseAdsListPage`, `HouseAdEditorPage`, `SlotsPage`, `ReportPage`, `AdminDenied`.
- **Last-changed:** 2026-12-27

### modules/ads/src/admin/ui/HouseAdsListPage.tsx
- **Purpose:** Admin house ads list page with token styles and state rows.
- **Exports:** `HouseAdsListPage`.
- **Last-changed:** 2026-12-27

### modules/ads/src/admin/ui/HouseAdEditorPage.tsx
- **Purpose:** Admin house ad editor page with create, edit, and status controls.
- **Exports:** `HouseAdEditorPage`.
- **Last-changed:** 2026-12-27

### modules/ads/src/admin/ui/SlotsPage.tsx
- **Purpose:** Admin slot list page.
- **Exports:** `SlotsPage`.
- **Last-changed:** 2026-12-27

### modules/ads/src/admin/ui/ReportPage.tsx
- **Purpose:** Admin daily report page.
- **Exports:** `ReportPage`.
- **Last-changed:** 2026-12-27

### modules/ads/src/admin/ui/AdminDenied.tsx
- **Purpose:** Admin access denied notice.
- **Exports:** `AdminDenied`.
- **Last-changed:** 2026-12-27

### modules/ads/src/ui/index.ts
- **Purpose:** Native ad renderer exports with the configurable `Sponsored` label.
- **Exports:** `AdSlot`, `AdLabel`, placement components, UI types.
- **Last-changed:** 2026-12-27

### modules/ads/src/ui/AdSlot.tsx
- **Purpose:** Slot wrapper that reserves space from size hints in every state and mounts the label, placeholder, or ad.
- **Exports:** `AdSlot`, `AdSlotComponentProps`.
- **Last-changed:** 2026-12-27

### modules/ads/src/ui/AdLabel.tsx
- **Purpose:** Configurable native ad label component with default `Sponsored`.
- **Exports:** `AdLabel`, label props.
- **Last-changed:** 2026-12-27

### modules/ads/src/ui/FeedPostAd.tsx
- **Purpose:** Native feed post ad renderer.
- **Exports:** `FeedPostAd`.
- **Last-changed:** 2026-12-27

### modules/ads/src/ui/CommentItemAd.tsx
- **Purpose:** Native comment item ad renderer.
- **Exports:** `CommentItemAd`.
- **Last-changed:** 2026-12-27

### modules/ads/src/ui/GalleryCardAd.tsx
- **Purpose:** Native gallery card ad renderer.
- **Exports:** `GalleryCardAd`.
- **Last-changed:** 2026-12-27

### modules/ads/src/ui/BannerAd.tsx
- **Purpose:** Native banner ad renderer.
- **Exports:** `BannerAd`.
- **Last-changed:** 2026-12-27

### modules/ads/src/ui/SidebarAd.tsx
- **Purpose:** Native sidebar ad renderer.
- **Exports:** `SidebarAd`.
- **Last-changed:** 2026-12-27

### modules/ads/styles/ads.css
- **Purpose:** Ads UI and admin styles using shared tokens only with focus-visible, reduced motion, and responsive rules.
- **Exports:** n/a (CSS file)
- **Last-changed:** 2026-12-27

### modules/ads/schemas/ad-slot.schema.json
- **Purpose:** JSON Schema for ad slot descriptors and states.
- **Exports:** n/a (JSON Schema)
- **Last-changed:** 2026-12-27

### modules/ads/migrations/sql/001_ads.sql
- **Purpose:** Reference SQL migration for ad slots, house ads, ad events, and admin audit records.
- **Exports:** n/a (SQL migration)
- **Last-changed:** 2026-12-30

### modules/ads/migrations/prisma/schema.prisma
- **Purpose:** Reference Prisma schema for ad slots, house ads, ad events, and admin audit records.
- **Exports:** n/a (Prisma schema)
- **Last-changed:** 2026-12-27

### modules/ads/docs/consent.md
- **Purpose:** Consent gate behavior, Along cookie adapter, category adapter, and GDPR and NDPR notes.
- **Exports:** n/a (document)
- **Last-changed:** 2026-12-27

### modules/ads/docs/migrations.md
- **Purpose:** Ads repositories and reference SQL and Prisma migration guide.
- **Exports:** n/a (document)
- **Last-changed:** 2026-12-27

### modules/ads/docs/revenue-readiness.md
- **Purpose:** Host revenue readiness checklist, approval rules, and current status.
- **Exports:** n/a (document)
- **Last-changed:** 2026-12-27

### modules/ads/docs/pilot-along.md
- **Purpose:** Along feed and comment slot pilot steps, consent gate, and rollout checks.
- **Exports:** n/a (document)
- **Last-changed:** 2026-12-27

### modules/ads/docs/ui-spec.md
- **Purpose:** Ads UI props, states, token list, accessibility and responsive targets, and static UI gate results.
- **Exports:** n/a (document)
- **Last-changed:** 2026-12-27

### modules/ads/tests/slot.test.ts
- **Purpose:** Slot schema, creation, and validation tests.
- **Exports:** n/a (test file)
- **Last-changed:** 2026-12-27

### modules/ads/tests/fill.test.ts
- **Purpose:** Fill engine tests for order, timeouts, failures, all-skipped, empty, and ad-block fallback.
- **Exports:** n/a (test file)
- **Last-changed:** 2026-12-27

### modules/ads/tests/providers.test.ts
- **Purpose:** House, AdSense, Ad Manager, and fake provider tests with fake HTTP, targeting, and consent checks.
- **Exports:** n/a (test file)
- **Last-changed:** 2026-12-27

### modules/ads/tests/contracts.test.ts
- **Purpose:** Provider contract tests for house, AdSense, Ad Manager, and fake ads providers.
- **Exports:** n/a (test file)
- **Last-changed:** 2026-12-27

### modules/ads/tests/consent.test.ts
- **Purpose:** Consent gate, Along cookie adapter, category adapter, and network script load guard tests.
- **Exports:** n/a (test file)
- **Last-changed:** 2026-12-27

### modules/ads/tests/tracking.test.ts
- **Purpose:** Tracking tests for dedupe keys, page view ids, viewability, batching, clicks, and retries.
- **Exports:** n/a (test file)
- **Last-changed:** 2026-12-27

### modules/ads/tests/controls.test.ts
- **Purpose:** Frequency cap, targeting, and ad-block fallback tests.
- **Exports:** n/a (test file)
- **Last-changed:** 2026-12-27

### modules/ads/tests/http.test.ts
- **Purpose:** HTTP handler and Next.js adapter tests for fill, events, and house ad listing.
- **Exports:** n/a (test file)
- **Last-changed:** 2026-12-27

### modules/ads/tests/cdn.test.ts
- **Purpose:** CDN script tests for config, slot markers, consent checks, lazy load, and script safety.
- **Exports:** n/a (test file)
- **Last-changed:** 2026-12-27

### modules/ads/tests/repositories.test.ts
- **Purpose:** Ads storage repository tests and reference migration checks.
- **Exports:** n/a (test file)
- **Last-changed:** 2026-12-27

### modules/ads/tests/admin.test.ts
- **Purpose:** Admin service and page tests for role guard, house ad edit, slots, reports, audit, and denial.
- **Exports:** n/a (test file)
- **Last-changed:** 2026-12-27

### modules/ads/tests/ui.test.ts
- **Purpose:** Native ad and admin render tests plus static UI quality checks for tokens, contrast, focus-visible, reduced motion, and responsive rules.
- **Exports:** n/a (test file)
- **Last-changed:** 2026-12-27

### modules/ads/tests/helpers.ts
- **Purpose:** Test helpers for ads fixtures and fake providers.
- **Exports:** n/a (test helper)
- **Last-changed:** 2026-12-27

### modules/ads/tests/index.test.ts
- **Purpose:** Ads package export and version tests.
- **Exports:** n/a (test file)
- **Last-changed:** 2026-12-27

### modules/payments/src/money.ts
- **Purpose:** Currency registry and integer minor-unit helpers. Includes NGN naira and kobo conversion, multi-currency scales, rounding, bounds, and input checks.
- **Exports:** `DEFAULT_CURRENCY`, `CURRENCIES`, `MoneyError`, `toMinorUnits`, `fromMinorUnits`, `nairaToKobo`, `koboToNaira`, `createMoney`, `assertMinorUnits`.
- **Last-changed:** 2026-12-26

### modules/payments/src/index.ts
- **Purpose:** Payments package entry point with custody rule, payment event helper, and exports for money, webhooks, providers, repositories, ledger, fees, escrow, webhook pipeline, bank transfer, reconciliation, checkout, HTTP, and Next.js adapter.
- **Exports:** `PAYMENTS_MODULE_VERSION`, `DEFAULT_CURRENCY`, `CUSTODY_RULE`, `createPaymentSucceededEvent`, plus module exports listed below.
- **Last-changed:** 2026-12-30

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
- **Last-changed:** 2026-12-30

### modules/payments/src/providers/monnify.ts
- **Purpose:** Monnify test-mode adapter with HMAC-SHA512 raw-body webhook verification and constant-time compare.
- **Exports:** `createMonnifyAdapter`, `verifyMonnifyWebhookSignature`
- **Last-changed:** 2026-12-30

### modules/payments/tests/providers/helpers.ts
- **Purpose:** Fake HTTP helper that records calls and parses JSON request bodies for provider tests.
- **Exports:** n/a (test helper)
- **Last-changed:** 2026-12-26

### modules/payments/tests/providers/paystack.test.ts
- **Purpose:** Paystack adapter tests for request shapes, error mapping, timeouts, signatures, fixtures, and shared provider contract checks over fake HTTP.
- **Exports:** n/a (test file)
- **Last-changed:** 2026-12-30

### modules/payments/tests/providers/monnify.test.ts
- **Purpose:** Monnify adapter tests for auth, token cache, unit conversion, test mode lock, errors, signatures, fixtures, and shared provider contract checks over fake HTTP.
- **Exports:** n/a (test file)
- **Last-changed:** 2026-12-30

### modules/payments/src/webhook.ts
- **Purpose:** Webhook payload normalization, sanitized payload check, replay guard, and replay helper. Handles Paystack `charge.success` and `charge.failed` plus Monnify currency-aware `toMinorUnits` parsing.
- **Exports:** `parsePaystackWebhook`, `parseMonnifyWebhook`, `createWebhookReplayGuard`, `replayWebhooks`, `assertSanitizedPayload`.
- **Last-changed:** 2026-12-26

### modules/payments/tests/webhook-replay.test.ts
- **Purpose:** Replay tests for sanitized Paystack and Monnify payload fixtures.
- **Exports:** n/a (test file)
- **Last-changed:** 2026-12-23

### modules/payments/tests/fixtures/
- **Purpose:** Sanitized Paystack and Monnify webhook payload fixtures for replay, failed event, and pipeline tests.
- **Exports:** n/a (JSON fixtures)
- **Last-changed:** 2026-12-26

### modules/payments/tests/index.test.ts
- **Purpose:** Payments skeleton tests for version, custody rule, and event helper.
- **Exports:** n/a (test file)
- **Last-changed:** 2026-12-23

### modules/payments/tests/money.test.ts
- **Purpose:** Tests for minor-unit conversion, rounding, bounds, floats, negatives, unknown currencies, and multi-currency scales.
- **Exports:** n/a (test file)
- **Last-changed:** 2026-12-26

### modules/data-kit/README.md
- **Purpose:** Data kit v1 package overview, tiers, quick start, layout, Python checks, generated client commands, and docs links.
- **Exports:** n/a (package README)
- **Last-changed:** 2026-12-27

### modules/data-kit/package.json
- **Purpose:** Data kit client manifest with `openapi.json` in `files`, generator scripts, and `check:generated`. No dependency change.
- **Exports:** n/a (package manifest)
- **Last-changed:** 2026-12-30

### modules/data-kit/openapi.json
- **Purpose:** Checked-in OpenAPI 3.1 document generated from the Python route table.
- **Exports:** n/a (OpenAPI document)
- **Last-changed:** 2026-12-27

### modules/data-kit/src/index.ts
- **Purpose:** Public data kit client exports with the shared config helper and generated API client factory.
- **Exports:** `DATA_KIT_CLIENT_VERSION`, `createDataKitClient`, `createDataKitApiClient`, generated API client and types.
- **Last-changed:** 2026-12-27

### modules/data-kit/src/generated.ts
- **Purpose:** Generated TypeScript API client from `openapi.json` with multipart, JSON, query, binary download, and error handling. Do not edit by hand.
- **Exports:** `DataKitApiClient`, `DataKitApiError`, request and response types, `DownloadReportQuery`.
- **Last-changed:** 2026-12-27

### modules/data-kit/scripts/generate-openapi.py
- **Purpose:** Writes or checks `openapi.json` from `DataKitApi().build_openapi()`.
- **Exports:** CLI script.
- **Last-changed:** 2026-12-27

### modules/data-kit/scripts/generate-client.mjs
- **Purpose:** Generates or checks `src/generated.ts` from `openapi.json` and formats it with Prettier.
- **Exports:** CLI script.
- **Last-changed:** 2026-12-27

### modules/data-kit/tests/index.test.ts
- **Purpose:** Data kit client package tests for version and shared config currency exposure.
- **Exports:** n/a (test file)
- **Last-changed:** 2026-12-27

### modules/data-kit/tests/client.test.ts
- **Purpose:** Mock HTTP server tests for generated client multipart upload, JSON profile, pipeline, commentary, charts, report binary download, query strings, headers, signals, and typed errors.
- **Exports:** n/a (test file)
- **Last-changed:** 2026-12-27

### modules/data-kit/docs/quick-start.md
- **Purpose:** CLI, HTTP API, TypeScript client, and sample dataset quick start with commands and examples.
- **Exports:** n/a (document)
- **Last-changed:** 2026-12-30

### modules/data-kit/docs/config-reference.md
- **Purpose:** CLI, loader, API, pipeline, profiler, commentary, engine, shared config, and client config reference.
- **Exports:** n/a (document)
- **Last-changed:** 2026-12-30

### modules/data-kit/docs/api-reference.md
- **Purpose:** Python core API, HTTP endpoints, error codes, OpenAPI generation, and TypeScript client reference.
- **Exports:** n/a (document)
- **Last-changed:** 2026-12-30

### modules/data-kit/docs/chart-spec.md
- **Purpose:** `sd-chart-spec/1` shape, chart types, validation rules, auto-suggest rules, and accessibility notes.
- **Exports:** n/a (document)
- **Last-changed:** 2026-12-27

### modules/data-kit/docs/sample-datasets.md
- **Purpose:** Three sample datasets, expected output highlights, commands, and rebuild instructions.
- **Exports:** n/a (document)
- **Last-changed:** 2026-12-27

### modules/data-kit/schemas/profile.schema.json
- **Purpose:** JSON Schema for the typed dataset and column profile report.
- **Exports:** n/a (JSON Schema)
- **Last-changed:** 2026-12-27

### modules/data-kit/schemas/pipeline.schema.json
- **Purpose:** JSON Schema for pipeline config and the eight supported step types.
- **Exports:** n/a (JSON Schema)
- **Last-changed:** 2026-12-27

### modules/data-kit/schemas/commentary.schema.json
- **Purpose:** JSON Schema for deterministic commentary output, insights, evidence, and templates.
- **Exports:** n/a (JSON Schema)
- **Last-changed:** 2026-12-27

### modules/data-kit/samples/sales.csv
- **Purpose:** Twelve-row sales sample with dates, regions, categories, numeric values, and one missing quantity cell.
- **Exports:** n/a (CSV sample)
- **Last-changed:** 2026-12-27

### modules/data-kit/samples/support-tickets.json
- **Purpose:** Ten-row JSON support ticket sample with dates, response times, and one missing value.
- **Exports:** n/a (JSON sample)
- **Last-changed:** 2026-12-27

### modules/data-kit/samples/sensor-readings.jsonl
- **Purpose:** Twelve-row JSON Lines sensor sample with timestamps, two sensors, temperature, and humidity.
- **Exports:** n/a (JSONL sample)
- **Last-changed:** 2026-12-27

### modules/data-kit/samples/expected/*.expected.json
- **Purpose:** Expected profile, commentary, and chart output for each sample dataset, checked by `test_samples.py`.
- **Exports:** n/a (expected output files)
- **Last-changed:** 2026-12-27

### modules/data-kit/core-py/README.md
- **Purpose:** Python core scope, module layout, checks, and optional benchmark extras.
- **Exports:** n/a (README document)
- **Last-changed:** 2026-12-27

### modules/data-kit/core-py/pyproject.toml
- **Purpose:** Python package metadata, console script `sd-data-kit`, Ruff and pytest config, and optional dev, benchmark, and Parquet extras.
- **Exports:** n/a (package config)
- **Last-changed:** 2026-12-27

### modules/data-kit/core-py/src/sd_data_kit/__init__.py
- **Purpose:** Public Python core exports for loaders, profiler, pipeline, charts, commentary, exports, engine, CLI, API, and schemas.
- **Exports:** all public core names.
- **Last-changed:** 2026-12-30

### modules/data-kit/core-py/src/sd_data_kit/__main__.py
- **Purpose:** Runs the CLI with `python -m sd_data_kit`.
- **Exports:** n/a (module entry point)
- **Last-changed:** 2026-12-27

### modules/data-kit/core-py/src/sd_data_kit/errors.py
- **Purpose:** Typed data kit exceptions with stable error codes for load, pipeline, engine, and API failures.
- **Exports:** `DataKitError`, `DataLoadError`, `PipelineError`, `EngineUnavailableError`, `RowScopeDenied`, supporting error types.
- **Last-changed:** 2026-12-30

### modules/data-kit/core-py/src/sd_data_kit/schema.py
- **Purpose:** Small local JSON Schema validator with clear error paths and fail-closed unknown keyword checks.
- **Exports:** `validate_schema`, `load_schema`.
- **Last-changed:** 2026-12-27

### modules/data-kit/core-py/src/sd_data_kit/engine.py
- **Purpose:** Internal engine boundary hiding optional Polars, DuckDB, pandas export, and pure Python fallback with lazy imports.
- **Exports:** `Engine`, `DataEngine`, `create_engine`, `default_engine_name`, `available_backends`.
- **Last-changed:** 2026-12-27

### modules/data-kit/core-py/src/sd_data_kit/loaders.py
- **Purpose:** Path and stream loaders for CSV, Excel, JSON, JSONL, and Parquet with encoding, delimiter, header, typed CSV values, and limits.
- **Exports:** `LoadLimits`, `load_records`, `iter_records`, `detect_format`, `detect_encoding`, `detect_delimiter`.
- **Last-changed:** 2026-12-27

### modules/data-kit/core-py/src/sd_data_kit/profile.py
- **Purpose:** Deterministic column and dataset profiling into typed JSON with schema version.
- **Exports:** `ColumnProfile`, `DatasetProfile`, `profile_records`, `profile_to_dict`, `profile_to_json`, `PROFILE_SCHEMA_VERSION`.
- **Last-changed:** 2026-12-27

### modules/data-kit/core-py/src/sd_data_kit/pipeline.py
- **Purpose:** JSON and YAML pipeline parser, schema validation, eight cleaning and transform steps, step logs, and dry run.
- **Exports:** `PipelineLog`, `PipelineResult`, `parse_pipeline_text`, `load_pipeline_config`, `validate_pipeline`, `run_pipeline`.
- **Last-changed:** 2026-12-27

### modules/data-kit/core-py/src/sd_data_kit/charts.py
- **Purpose:** UI-agnostic `sd-chart-spec/1` builders, validation, text summaries, and deterministic chart suggestions.
- **Exports:** `build_bar_chart_spec`, `build_histogram_spec`, `build_line_chart_spec`, `build_scatter_chart_spec`, `validate_chart_spec`, `suggest_charts`.
- **Last-changed:** 2026-12-27

### modules/data-kit/core-py/src/sd_data_kit/commentary.py
- **Purpose:** Deterministic rule-based commentary with ten ranked insight types, evidence, data templates, and no cause claims.
- **Exports:** `Insight`, `CommentaryReport`, `build_commentary`, `generate_commentary`, `load_templates`.
- **Last-changed:** 2026-12-27

### modules/data-kit/core-py/src/sd_data_kit/templates/commentary_en.json
- **Purpose:** English commentary sentence templates with placeholders for translation-ready output.
- **Exports:** n/a (data file)
- **Last-changed:** 2026-12-27

### modules/data-kit/core-py/src/sd_data_kit/export.py
- **Purpose:** CSV streaming export, minimal OOXML Excel export, and standalone HTML report with inline SVG charts, commentary, tokens, and print CSS.
- **Exports:** `PDF_STATUS`, `export_csv`, `export_excel`, `build_html_report`, `export_html_report`.
- **Last-changed:** 2026-12-27

### modules/data-kit/core-py/src/sd_data_kit/cli.py
- **Purpose:** CLI commands including `serve` with `--cors-origin` and `--insecure` options.
- **Exports:** `main`, `build_parser`
- **Last-changed:** 2026-12-30

### modules/data-kit/core-py/src/sd_data_kit/api.py
- **Purpose:** HTTP API server with upload limits, row scope hook, optional bearer token from config or `SD_DATA_KIT_TOKEN`, non-loopback bind refusal, and opt-in CORS origins.
- **Exports:** `ApiConfig`, `ApiRequest`, `ApiResponse`, `DataKitApi`, `RowScopeDenied`, `create_server`, `serve`, `resolve_api_token`, `is_loopback_host`
- **Last-changed:** 2026-12-30

### modules/data-kit/benchmarks/engine_benchmark.py
- **Purpose:** Compare DuckDB, Polars, and pandas load, query, total time, and memory.
- **Exports:** CLI script.
- **Last-changed:** 2026-12-23

### modules/data-kit/core-py/tests/test_core.py
- **Purpose:** Tests for profiling, deterministic commentary, and chart specs.
- **Exports:** n/a (test file)
- **Last-changed:** 2026-12-27

### modules/data-kit/core-py/tests/test_engine.py
- **Purpose:** Engine boundary tests for backend selection, lazy optional engines, missing-engine errors, pandas export-only guard, and fallback behavior.
- **Exports:** n/a (test file)
- **Last-changed:** 2026-12-27

### modules/data-kit/core-py/tests/test_loaders.py
- **Purpose:** Loader tests for CSV, Excel, JSON, JSONL, and Parquet, typed CSV values, encoding, delimiter, BOM, headers, stream input, limits, and errors.
- **Exports:** n/a (test file)
- **Last-changed:** 2026-12-27

### modules/data-kit/core-py/tests/test_profile.py
- **Purpose:** Profiler tests for types, missing data, quantiles, dates, top values, duplicates, and schema shape.
- **Exports:** n/a (test file)
- **Last-changed:** 2026-12-27

### modules/data-kit/core-py/tests/test_pipeline.py
- **Purpose:** Pipeline tests for JSON and YAML parsing, schema errors, all eight step types, joins, duplicate modes, logs, and dry run.
- **Exports:** n/a (test file)
- **Last-changed:** 2026-12-27

### modules/data-kit/core-py/tests/test_charts.py
- **Purpose:** Chart spec tests for builders, validation, summaries, histogram, bar, line, and scatter suggestions.
- **Exports:** n/a (test file)
- **Last-changed:** 2026-12-27

### modules/data-kit/core-py/tests/test_commentary.py
- **Purpose:** Commentary snapshot, determinism, ranking, template, edge case, and no-cause tests.
- **Exports:** n/a (test file)
- **Last-changed:** 2026-12-27

### modules/data-kit/core-py/tests/test_export.py
- **Purpose:** CSV, Excel, and HTML report export tests for content, tokens, inline SVG, print CSS, and errors.
- **Exports:** n/a (test file)
- **Last-changed:** 2026-12-27

### modules/data-kit/core-py/tests/test_cli.py
- **Purpose:** CLI tests for profile, clean, report, suggest-charts, help, output folders, dry run, and exit codes.
- **Exports:** n/a (test file)
- **Last-changed:** 2026-12-30

### modules/data-kit/core-py/tests/test_api.py
- **Purpose:** API tests for health, OpenAPI, upload limits, file checks, multipart, profile, pipeline, commentary, charts, report downloads, row scope, and memory store.
- **Exports:** n/a (test file)
- **Last-changed:** 2026-12-30

### modules/data-kit/core-py/tests/test_no_network_ai.py
- **Purpose:** Proof tests for forbidden AI and network imports, source call scan, and blocked socket use during core operations.
- **Exports:** n/a (test file)
- **Last-changed:** 2026-12-30

### modules/data-kit/core-py/tests/test_samples.py
- **Purpose:** Exact expected output tests for the three sample datasets.
- **Exports:** n/a (test file)
- **Last-changed:** 2026-12-27

### modules/data-kit/core-py/tests/test_schema.py
- **Purpose:** JSON Schema validator edge tests and OpenAPI drift check.
- **Exports:** n/a (test file)
- **Last-changed:** 2026-12-27

### modules/data-kit/core-py/tests/snapshots/commentary_snapshot.json
- **Purpose:** Fixed commentary snapshot output for deterministic regression.
- **Exports:** n/a (snapshot file)
- **Last-changed:** 2026-12-27

### modules/ads/PRD.md
- **Purpose:** Draft ads module PRD with version plan, capabilities, stack rows, readiness checklist, evidence, and v1 implementation status. myharvesthub is the v1 and v2 base. Along is greenfield and the pilot. Transact Store reboot is a greenfield consumer.
- **Exports:** n/a (PRD document)
- **Last-changed:** 2026-12-30

### modules/ads/README.md
- **Purpose:** Ads package overview, contract, config, UI exports, docs list, and test commands.
- **Exports:** n/a (package README)
- **Last-changed:** 2026-12-30

### modules/ads/package.json
- **Purpose:** Ads package manifest with `./ui`, `./admin-ui`, and CSS exports, `test:contract` script, and React 19 plus React DOM 19 and types for UI builds and tests.
- **Exports:** n/a (package manifest)
- **Last-changed:** 2026-12-30

### modules/ads/tsconfig.json
- **Purpose:** Ads TypeScript config with JSX react-jsx and DOM libs for UI components.
- **Exports:** n/a (config)
- **Last-changed:** 2026-12-27

### modules/data-kit/PRD.md
- **Purpose:** Draft data kit PRD with tiers, v1 architecture and decisions, engine boundary, updated benchmark results, docs, sample datasets, delivery list, and evidence. Transact Store reboot is greenfield with skipped analysis.
- **Exports:** n/a (PRD document)
- **Last-changed:** 2026-12-30

### modules/payments/PRD.md
- **Purpose:** Draft payments PRD with custody rule, version plan, money and provider adapter notes, webhook replay tests, migrations, v1 core, parity list, and change log. Uses adapter id `monnify`, label `Moniepoint (Monnify)`, and test mode only.
- **Exports:** n/a (PRD document)
- **Last-changed:** 2026-12-30

### modules/payments/README.md
- **Purpose:** Payments package overview, custody rule, money helpers, provider adapter usage, webhook pipeline, ledger and escrow, bank transfer, reconciliation, checkout, config, HTTP and Next.js adapter, storage, UI, and test command.
- **Exports:** n/a (package README)
- **Last-changed:** 2026-12-30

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
- **Last-changed:** 2026-12-30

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
- **Last-changed:** 2026-12-30

### docs/status.md
- **Purpose:** Current done, open, owner needs, and QA status after tasks B1 to B.D.
- **Exports:** n/a (status document)
- **Last-changed:** 2026-12-30

### .github/workflows/ci.yml and .github/workflows/release.yml
- **Purpose:** CI and release workflows copied by the owner from the old `ci/` staging folder.
- **Exports:** n/a (workflow files)
- **Last-changed:** 2026-12-25

### ai-system/planning/directive-set-slice-1-plan.md
- **Purpose:** Planning output for the directive set fixes and slice 1 builds.
- **Exports:** n/a (planning document)
- **Last-changed:** 2026-12-25

### modules/payments/package.json
- **Purpose:** Payments package manifest with `./ui` and CSS exports, `styles` in files, and React 19 plus React DOM 19 and types for UI builds and tests.
- **Exports:** n/a (package manifest)
- **Last-changed:** 2026-12-30

### modules/payments/tsconfig.json
- **Purpose:** Payments TypeScript config with JSX react-jsx and DOM libs for UI components.
- **Exports:** n/a (config)
- **Last-changed:** 2026-12-26

### modules/payments/src/domain.ts
- **Purpose:** Payment domain types, account kinds, provider ids, payment methods, payment status, and wallet destination shapes.
- **Exports:** `PaymentProviderId`, `AccountKind`, `PaymentMethod`, `WalletDestination`, and related types and guards.
- **Last-changed:** 2026-12-26

### modules/payments/src/repositories.ts
- **Purpose:** Storage interfaces and in-memory adapter for payments, wallets, holds, processed webhook events, transfer proofs, and withdrawal requests with pagination and cloning.
- **Exports:** repository types, `PaymentsStorageAdapter`, `createMemoryPaymentsStorage`.
- **Last-changed:** 2026-12-30

### modules/payments/src/ledger-service.ts
- **Purpose:** Ledger service using storage transactions for entry posting, balance updates, and persisted idempotency.
- **Exports:** `LedgerService`
- **Last-changed:** 2026-12-30

### modules/payments/src/fees.ts
- **Purpose:** Integer minor-unit fee and basis-point commission calculation from shared payments config.
- **Exports:** `calculateConfiguredFees`, fee breakdown types.
- **Last-changed:** 2026-12-26

### modules/payments/src/escrow.ts
- **Purpose:** Escrow service using storage transactions and store-backed idempotency.
- **Exports:** `EscrowService`
- **Last-changed:** 2026-12-30

### modules/payments/src/webhook-pipeline.ts
- **Purpose:** Raw-body webhook pipeline with signature verification, event parse, replay log insert-if-absent guard, route or handler dispatch, result recording, retry backoff, and status mapping.
- **Exports:** `WebhookPipeline`, `WebhookError`, `createWebhookPipeline`, `readRawWebhookBody`.
- **Last-changed:** 2026-12-26

### modules/payments/src/bank-transfer.ts
- **Purpose:** Bank transfer proof state machine with `PENDING`, `ACKNOWLEDGED`, `VERIFIED`, and `REJECTED` states, history entries, strict transitions, and bank-transfer-only submission checks.
- **Exports:** `BankTransferService`, `BankTransferError`, `createBankTransferService`.
- **Last-changed:** 2026-12-26

### modules/payments/src/reconciliation.ts
- **Purpose:** Reconciliation service with repeatable-read stored-payment snapshot support.
- **Exports:** `reconcilePayments`, `reconcileStoredPayments`
- **Last-changed:** 2026-12-30

### modules/payments/src/checkout.ts
- **Purpose:** Checkout service that creates payments, selects providers from config with fallback rules, returns provider redirect or bank transfer actions, confirms from webhook or verify, posts ledger entries once, and emits payment events.
- **Exports:** `CheckoutService`, `CheckoutError`, `createCheckoutService`, action and result types.
- **Last-changed:** 2026-12-26

### modules/payments/src/http.ts
- **Purpose:** Framework-neutral payment HTTP handlers for checkout, payment read, verify, wallet balance, and webhook routes with body parsing and response mapping.
- **Exports:** `createPaymentsHttpHandlers`, request and response types, `PaymentsHttpHandlers`.
- **Last-changed:** 2026-12-26

### modules/payments/src/adapters/next.ts
- **Purpose:** Next.js Request and Response adapter for the framework-neutral payments handlers with no Next.js package import.
- **Exports:** `createNextPaymentsHandler`.
- **Last-changed:** 2026-12-26

### modules/payments/src/ui/types.ts
- **Purpose:** Props and state types for payments checkout and wallet UI components.
- **Exports:** component prop types, UI state and transaction item types.
- **Last-changed:** 2026-12-26

### modules/payments/src/ui/CheckoutSummary.tsx
- **Purpose:** Checkout summary client component with loading, empty, pending, success, failure, and retry states.
- **Exports:** `CheckoutSummary`.
- **Last-changed:** 2026-12-26

### modules/payments/src/ui/PaymentMethodSelector.tsx
- **Purpose:** Labeled payment method radio group client component for card, wallet, and bank transfer with descriptions and disabled options.
- **Exports:** `PaymentMethodSelector`.
- **Last-changed:** 2026-12-26

### modules/payments/src/ui/BankTransferProofForm.tsx
- **Purpose:** Bank transfer proof form client component with labeled proof reference field and pending, verified, and rejected status messages.
- **Exports:** `BankTransferProofForm`.
- **Last-changed:** 2026-12-26

### modules/payments/src/ui/WalletBalanceCard.tsx
- **Purpose:** Wallet balance client component with loading, empty, pending, success, failure, and retry states and integer money format.
- **Exports:** `WalletBalanceCard`.
- **Last-changed:** 2026-12-26

### modules/payments/src/ui/TransactionList.tsx
- **Purpose:** Transaction list client component with loading, empty, pending, success, failure, and retry states and credit or debit display.
- **Exports:** `TransactionList`.
- **Last-changed:** 2026-12-26

### modules/payments/src/ui/index.ts
- **Purpose:** Payments UI component and formatting exports.
- **Exports:** UI components, prop types, `formatMoney`.
- **Last-changed:** 2026-12-26

### modules/payments/styles/payments.css
- **Purpose:** Payments UI styles using shared token variables only with focus-visible, reduced motion, fluid grids, wrapping, and mobile single-column rules.
- **Exports:** n/a (CSS file)
- **Last-changed:** 2026-12-26

### modules/payments/docs/migrations.md
- **Purpose:** Storage repository reference, SQL and Prisma migration paths, integer minor-unit schema notes, and Crellab Drizzle guidance.
- **Exports:** n/a (document)
- **Last-changed:** 2026-12-26

### modules/payments/docs/ui-spec.md
- **Purpose:** Checkout and wallet UI props, states, token list, accessibility and responsive targets, and static UI quality gate report.
- **Exports:** n/a (document)
- **Last-changed:** 2026-12-26

### modules/payments/docs/parity.md
- **Purpose:** Twenty-item myharvesthub parity test list with host code evidence and kit test evidence, Crellab disagreements, shared defaults, and owner sign-off notes.
- **Exports:** n/a (document)
- **Last-changed:** 2026-12-30

### modules/payments/migrations/sql/001_payments.sql
- **Purpose:** Reference payments SQL migration with unique `(provider, event_id)` processed webhook events.
- **Exports:** n/a (SQL migration)
- **Last-changed:** 2026-12-30

### modules/payments/migrations/prisma/schema.prisma
- **Purpose:** Reference Prisma schema for payments, wallets, holds, processed webhook events, transfer proofs, and withdrawal requests.
- **Exports:** n/a (Prisma schema)
- **Last-changed:** 2026-12-30

### modules/payments/tests/webhook-pipeline.test.ts
- **Purpose:** Webhook pipeline tests for raw body signature checks, parse, replay duplicate, route and handler dispatch, retry backoff, ignored events, failed fixture, and status mapping.
- **Exports:** n/a (test file)
- **Last-changed:** 2026-12-30

### modules/payments/tests/ledger-wallet.test.ts
- **Purpose:** Ledger and wallet tests for top-up, spend, transfer, withdrawal request, settlement, idempotency, balances, and error cases.
- **Exports:** n/a (test file)
- **Last-changed:** 2026-12-26

### modules/payments/tests/ledger-invariants.test.ts
- **Purpose:** Ledger invariant tests for debits equal credits, append-only entries, balance sum, no negative balance, idempotent retry, and concurrent spend.
- **Exports:** n/a (test file)
- **Last-changed:** 2026-12-26

### modules/payments/tests/escrow.test.ts
- **Purpose:** Hold and escrow tests for create, release, partial release, refund, capture, fee and commission rules, and overdraft policy.
- **Exports:** n/a (test file)
- **Last-changed:** 2026-12-26

### modules/payments/tests/bank-transfer.test.ts
- **Purpose:** Bank transfer proof state machine tests for pending, acknowledge, verify, reject, invalid transitions, bank-transfer-only submission, and callback counts.
- **Exports:** n/a (test file)
- **Last-changed:** 2026-12-26

### modules/payments/tests/reconciliation.test.ts
- **Purpose:** Reconciliation tests for matching reports, missing entries, amount and currency mismatches, status differences, and no ledger mutation.
- **Exports:** n/a (test file)
- **Last-changed:** 2026-12-26

### modules/payments/tests/checkout.test.ts
- **Purpose:** Checkout service tests for provider selection, fallback flag, bank transfer action, webhook and verify confirmation, idempotent ledger posting, events, and errors.
- **Exports:** n/a (test file)
- **Last-changed:** 2026-12-26

### modules/payments/tests/repositories.test.ts
- **Purpose:** Storage repository tests for payment lookup and pagination, webhook replay key guard, wallets, holds, proofs, withdrawals, and reference SQL and Prisma files.
- **Exports:** n/a (test file)
- **Last-changed:** 2026-12-26

### modules/payments/tests/http.test.ts
- **Purpose:** Framework-neutral HTTP handler and Next.js adapter tests for checkout, payment read, verify, wallet balance, and webhook responses.
- **Exports:** n/a (test file)
- **Last-changed:** 2026-12-26

### modules/payments/tests/ui.test.ts
- **Purpose:** React server render tests for payments UI states, labels, proof statuses, retry controls, integer money format, and static UI quality checks for tokens, focus, reduced motion, and responsive rules.
- **Exports:** n/a (test file)
- **Last-changed:** 2026-12-26

### docs/security-notes.md
- **Purpose:** Accepted dependency audit risk and H2 database design choices, including row-lock balance checks, non-negative balances, triggers, and transactional idempotency.
- **Exports:** n/a (document)
- **Last-changed:** 2026-12-30

### modules/shared/docs/migrations.md
- **Purpose:** Migration guidance for SQL and Prisma hosts, trigger steps, Prisma raw SQL migration, and the overdraft variant.
- **Exports:** n/a (document)
- **Last-changed:** 2026-12-30

### modules/shared/migrations/prisma/001_ledger_triggers.sql
- **Purpose:** Raw SQL Prisma migration step for append-only ledger triggers and deferred balanced-transaction checks.
- **Exports:** n/a (SQL migration)
- **Last-changed:** 2026-12-30

### modules/shared/tests/pack.test.ts
- **Purpose:** Pack test that runs `npm pack --dry-run --json` and checks the shared package contains `styles/tailwind-v4.css`.
- **Exports:** n/a (test file)
- **Last-changed:** 2026-12-30

### modules/shared/tests/schema-parity.test.ts
- **Purpose:** Schema parity test that compares SQL and Prisma tables, columns, constraints, and trigger definitions across shared, payments, and ads.
- **Exports:** n/a (test file)
- **Last-changed:** 2026-12-30

### modules/payments/src/adapters/postgres/index.ts
- **Purpose:** Postgres reference storage adapter with `pg`, parameterized queries, `withTransaction` isolation levels, row-lock balances, idempotency, ledger, webhooks, escrow, reconciliation, ads, and events.
- **Exports:** `createPostgresPaymentsStorage` and related adapter helpers
- **Last-changed:** 2026-12-30

### modules/payments/src/contracts/payments-storage-contract.ts
- **Purpose:** Payments storage contract suite covering rollback, parallel idempotency, concurrent spends, webhook replay, and ads event dedupe.
- **Exports:** `runPaymentsStorageContract`
- **Last-changed:** 2026-12-30

### modules/payments/tests/contracts.test.ts
- **Purpose:** Runs the payments storage contract against the memory adapter and checks transaction commit behavior.
- **Exports:** n/a (test file)
- **Last-changed:** 2026-12-30

### modules/payments/tests/postgres.integration.test.ts
- **Purpose:** Gated Postgres integration tests for migrations, concurrency, idempotency, replay, atomicity, append-only, balance rules, escrow, reconciliation, ads dedupe, and schema parity.
- **Exports:** n/a (test file)
- **Last-changed:** 2026-12-30

### modules/payments/tests/react-peer.test.ts
- **Purpose:** Smoke test for optional React peer metadata, component render, and built output React import without a bundled copy.
- **Exports:** n/a (test file)
- **Last-changed:** 2026-12-30

### modules/ads/tests/react-peer.test.ts
- **Purpose:** Smoke test for optional React peer metadata, component render, and built output React import without a bundled copy.
- **Exports:** n/a (test file)
- **Last-changed:** 2026-12-30

### modules/payments/src/browser-runtime.ts
- **Purpose:** Browser-safe synchronous SHA-256 hex helper and UUID helper with a `globalThis.crypto.randomUUID` fallback.
- **Exports:** `sha256Hex`, `randomUUID`.
- **Last-changed:** 2027-01-02

### modules/payments/src/browser.ts
- **Purpose:** Browser-safe payments entry. Exports money, ledger, wallet, escrow, checkout, bank transfer, reconciliation, UI, and the memory storage adapter. Omits signatures, webhook pipeline, provider signature modules, and the Postgres adapter.
- **Exports:** browser-safe payments services, helpers, UI components, and memory adapter.
- **Last-changed:** 2027-01-02

### modules/payments/tests/browser-safety.test.ts
- **Purpose:** Known-answer SHA-256 tests, UUID tests, browser entry export checks, and bundle scan that rejects `node:crypto`, `pg`, and server-only modules.
- **Exports:** n/a (test file)
- **Last-changed:** 2027-01-02

### modules/ads/scripts/build-cdn.mjs
- **Purpose:** Emits the standalone `dist/cdn/sd-ads-cdn.js` artifact from `createAdCdnScript` with neutral same-origin fill and event endpoints.
- **Exports:** n/a (build script)
- **Last-changed:** 2027-01-02

### modules/ads/tests/cdn-build.test.ts
- **Purpose:** Checks the built CDN artifact exists, carries the neutral endpoints and generated-file header, and has no real provider URL.
- **Exports:** n/a (test file)
- **Last-changed:** 2027-01-02

### apps/playground-shared/src/scenarios.ts
- **Purpose:** Typed 26-scenario list for ads, payments, and theming with schema validation and app filtering.
- **Exports:** `PLAYGROUND_SCENARIOS`, `scenariosByModule`, `scenarioIdsForApp`.
- **Last-changed:** 2027-01-02

### apps/playground-shared/src/themes.ts
- **Purpose:** Fake Host A and Host B themes with light and dark values and alias maps to module tokens.
- **Exports:** `PLAYGROUND_THEMES`, `DEFAULT_PLAYGROUND_THEME`, `getPlaygroundTheme`, `resolvePlaygroundTheme`.
- **Last-changed:** 2027-01-02

### apps/playground-shared/src/sample-data.ts
- **Purpose:** Fake house ads, feed posts, comments, gallery items, wallet users, and local SVG image paths.
- **Exports:** `FAKE_HOUSE_ADS`, `PLAYGROUND_FEED_POSTS`, `PLAYGROUND_COMMENTS`, `PLAYGROUND_WALLET_USERS`, `SAMPLE_IMAGE_PATHS`.
- **Last-changed:** 2027-01-02

### apps/playground-shared/src/schema.ts
- **Purpose:** Scenario type and JSON Schema definitions with a local validator because no validator dependency is authorized.
- **Exports:** `SCENARIO_SCHEMA`, `SCENARIO_MODULES`, `validateScenario`, `validateScenarioList`, `assertValidScenarioList`.
- **Last-changed:** 2027-01-02

### apps/playground-shared/README.md
- **Purpose:** Instance contract for a new stack playground: mount, banner, placements, events, reset, theme hooks, and sample data rules.
- **Exports:** n/a (package README)
- **Last-changed:** 2027-01-02

### apps/playground-react/src/main.tsx
- **Purpose:** React entry that waits for stylesheet links before render and sets initial theme tokens to keep layout shift low under strict CSP.
- **Exports:** application bootstrap
- **Last-changed:** 2027-01-02

### apps/playground-react/src/App.tsx
- **Purpose:** Static React playground shell with Ads, Payments, Theming, and Events and ledger tabs, fake providers, event log, layout shift meter, controls, wallet actions, ledger check, and reset.
- **Exports:** `App`.
- **Last-changed:** 2027-01-02

### apps/playground-react/src/ads-demo.ts
- **Purpose:** Local fake ad providers and fill run using ads module components, consent modes, empty house mode, timeout fallback, tracking, frequency caps, and dedupe.
- **Exports:** `runAdFill`, `createClickEventForAd`, `createAdsRepositorySession`, control types.
- **Last-changed:** 2027-01-02

### apps/playground-react/src/payments-demo.ts
- **Purpose:** Local fake Paystack and test-mode-only Monnify providers, in-memory runtime, checkout simulation, and webhook replay using the payments browser entry.
- **Exports:** `createPlaygroundPaymentsRuntime`, `simulateFakeCheckout`, `replayFakeWebhook`, runtime types.
- **Last-changed:** 2027-01-02

### apps/playground-react/tests/bundle-safety.test.ts
- **Purpose:** Checks the built React output for no node-only modules, no Postgres, no real provider URLs, banner text, and Cloudflare files.
- **Exports:** n/a (test file)
- **Last-changed:** 2027-01-02

### apps/playground-cdn/scripts/build.mjs
- **Purpose:** Copies the built ads CDN script, writes theme token CSS and static pages into `dist`, and prepares the CDN app output.
- **Exports:** n/a (build script)
- **Last-changed:** 2027-01-02

### apps/playground-cdn/src/playground.js
- **Purpose:** CDN playground controls, page slot configs, fill trigger, theme switch, event log, reset, and click interception.
- **Exports:** browser script
- **Last-changed:** 2027-01-02

### apps/playground-cdn/src/shim.js
- **Purpose:** Same-origin fetch and sendBeacon shim for `/api/ads/fill` and `/api/ads/events` with local fake fill, consent, ad-block, and outside-origin rejection.
- **Exports:** browser script
- **Last-changed:** 2027-01-02

### apps/playground-cdn/tests/cdn-app.test.ts
- **Purpose:** Checks CDN build output, copied artifact, banner, Cloudflare files, and no node-only or real provider URL content.
- **Exports:** n/a (test file)
- **Last-changed:** 2027-01-02

### apps/playground-tests/playwright.config.ts
- **Purpose:** Playwright config with mobile 375 x 812 and desktop 1280 x 800 projects and static servers for both built apps.
- **Exports:** default config
- **Last-changed:** 2027-01-02

### apps/playground-tests/scripts/run-tests.mjs
- **Purpose:** Finds Chromium, prints an honest skip list when none exists, and runs Playwright with the browser path.
- **Exports:** n/a (test runner)
- **Last-changed:** 2027-01-02

### apps/playground-tests/tests/fixtures.ts
- **Purpose:** Shared Playwright fixtures with outside-origin and browser error guard, axe helper, screenshots, responsive overflow check, and ads fill wait.
- **Exports:** `test`, `expect`, page helpers.
- **Last-changed:** 2027-01-02

### docs/playground.md
- **Purpose:** Playground overview, local run, tests, scenarios, browser safety, deploy link, and new stack instance steps.
- **Exports:** n/a (document)
- **Last-changed:** 2027-01-02

### docs/playground-deploy.md
- **Purpose:** Cloudflare Pages project settings, output files, strict CSP check note, owner steps, and custom subdomain note.
- **Exports:** n/a (document)
- **Last-changed:** 2027-01-02

### ci/ci.yml
- **Purpose:** Staged CI workflow with Postgres 16 integration service, audit step, Playwright browser install, and `npm run test:playground`.
- **Exports:** n/a (workflow)
- **Last-changed:** 2027-01-02

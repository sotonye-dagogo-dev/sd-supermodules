# @sd-supermodules/ads

Multi-source ad slot engine and house ad fallback.

## Status

Ads v1 is implemented for this slice. It includes the slot JSON Schema, fill engine, house, AdSense, Ad Manager, and fake providers, consent gate and Along adapter, viewability and click tracking, frequency caps, targeting, ad-block fallback, HTTP and Next.js adapters, CDN script, storage repositories, reference migrations, native React renderers, basic admin pages, and host docs. No angular adapter and no self-serve advertiser flow are included.

## Contract

- Native ads carry a clear `Sponsored` label from config.
- Never edit network ad code.
- Consent is checked before any third-party script loads.
- Reserve layout space for every slot.
- Lazy load ad scripts.
- Events follow the shared event contract and carry a dedupe key.

## Core

- `createAdSlot` validates a slot against the JSON Schema in `schemas/ad-slot.schema.json`. Placements are `feed_post`, `comment_item`, `gallery_card`, `banner`, and `sidebar`. States are `empty`, `loading`, `filled`, and `failed`.
- `createFillEngine` walks `ads.sourceOrder`, applies a timeout per source, and moves to the next source on failure or timeout. House fallback runs on no fill and on ad-block detection when enabled.
- Providers use the shared provider interface: `createHouseAdsProvider`, `createAdSenseProvider`, `createAdManagerProvider`, and `createFakeAdsProvider`.
- `createConsentGate` and `loadNetworkScript` block third-party script loads until the configured consent category is allowed.
- `createViewabilityTracker` emits one impression per ad per page view after 50 percent visibility for 1 second by config. `createAdEventBatcher` batches events with retries.
- `createFrequencyCapService` covers viewer and session caps with client storage and an optional server check. `matchesTargeting` covers page, category, and locale.
- `createAdsHttpHandlers` exposes fill, event intake, and house ad listing. `createNextAdsHandler` adapts them to Next.js. `createAdCdnScript` builds the CDN script.
- `createMemoryAdsStorage` implements ads, slots, events, daily reports, and admin audit repositories.
- `createAdsAdminService` covers house ad list and edit, slot list, reports, host guard checks, and audit writes.

## Config

Shared config has a public `ads` section: `sourceOrder`, `fillTimeoutMs`, `label`, `consent`, `tracking`, `frequencyCaps`, `fallback`, `networkPolicy`, and `slotMappings`. Provider server settings such as AdSense `clientId` and Ad Manager `networkCode` live in server config `providers` only. `toPublicConfig` strips server settings.

```ts
import { loadConfig } from "@sd-supermodules/shared";
import { createFillEngine, createHouseAdsProvider } from "@sd-supermodules/ads";

const config = loadConfig({
  ads: {
    sourceOrder: ["house"],
    label: "Sponsored",
    slotMappings: { "feed-top": "1234567890" },
  },
});
const engine = createFillEngine({
  providers: [createHouseAdsProvider({ storage: adsStorage.ads })],
  adsConfig: config.ads,
});
```

## UI

- Native renderers live in `modules/ads/src/ui/` and export through `@sd-supermodules/ads/ui`.
- Admin pages live in `modules/ads/src/admin/ui/` and export through `@sd-supermodules/ads/admin-ui`.
- Styles live in `modules/ads/styles/ads.css`.
- React and React DOM are optional peer dependencies with range `>=18 <20`. Headless hosts do not need to install React. The workspace tests run with React 19.3.1 and React DOM 19.3.1. The built UI imports React from the host and does not bundle a copy. The peer metadata answers the owner review note about React 19.

## Playground

The static playground is the UI acceptance test for the React UI and the CDN script. See `docs/playground.md` and the CDN app in `apps/playground-cdn`. The CDN build writes `dist/cdn/sd-ads-cdn.js` with neutral default endpoints.

## Docs

- `modules/ads/docs/consent.md`: consent gate, Along adapter, GDPR and NDPR notes.
- `modules/ads/docs/migrations.md`: repositories and reference migrations.
- `modules/ads/docs/revenue-readiness.md`: host checklist and approval rules.
- `modules/ads/docs/pilot-along.md`: feed and comment slot pilot steps for Along.
- `modules/ads/docs/ui-spec.md`: props, states, tokens, accessibility, and static gate.
- `docs/playground.md`: playground purpose, local run, tests, scenarios, and new stack steps.

## Tests

```bash
npm run test --workspace @sd-supermodules/ads
npm run test:contract --workspace @sd-supermodules/ads
```

Tests use fake providers and fake HTTP. No live network call runs.

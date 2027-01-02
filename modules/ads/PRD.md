# Ads Module PRD

Status: draft
Version: 0.2.0
Last updated: 2026-12-27

## 1. Purpose

The ads module lets a host project fill ad slots from several sources. It renders ads in the host style. It supports display networks, house ads, tracking, consent, and labels. It keeps ad logic out of host feed components.

## 2. Users and host projects

- Host projects that want to show ads or house promotions.
- Product teams that need one slot contract across web stacks.
- Pilot project: Along. Along is greenfield for ads and has no ad code. Adoption order is in section 15.

## 3. Goals and non-goals

Goals:

- Fill a marked slot from a configured source order.
- Support AdSense, Ad Manager free tier, house ads, and later networks.
- Track impressions and clicks with de-duplication.
- Check consent before any third-party script loads.
- Show a clear `Sponsored` label for native ads.
- Emit versioned events to the shared event contract.
- Reach first value with no mandatory config file.

Non-goals for v1:

- Self-serve advertiser accounts.
- Campaign builder or moderation tools.
- Ad auctions and audience segments.
- The module does not own a database or hold secrets.

### Version plan

| Version | Scope                                                                                                                                                                        |
| ------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| v1      | Slot fill engine, AdSense, Ad Manager free tier, house ads fallback, tracking, consent, labels, basic admin dashboard, Next.js adapter, HTTP API, CDN script.                |
| v2      | Self-serve native ads: advertiser accounts, campaign builder, moderation, budgets, targeting, reports, and top-ups and payouts through the payments module. Angular adapter. |
| Later   | Auctions, audience segments, creative testing, other ad networks.                                                                                                            |

## 4. Capabilities

| capability                                  | version | priority | notes                                                       |
| ------------------------------------------- | ------- | -------- | ----------------------------------------------------------- |
| Slot definition and fill logic              | v1      | High     | Host marks a slot. Module picks the fill source.            |
| AdSense provider                            | v1      | High     | Display slots only. Host cannot restyle network ad code.    |
| Ad Manager free tier provider               | v1      | High     | Supports direct deals and mixed networks.                   |
| House ads provider and fallback             | v1      | High     | Used when no network ad fills the slot.                     |
| Impression and click tracking               | v1      | High     | De-duplicated events.                                       |
| Frequency caps                              | v1      | Medium   | Per viewer, slot, and campaign window.                      |
| Simple targeting                            | v1      | Medium   | Page, category, and locale.                                 |
| Consent handling                            | v1      | High     | Check consent before third-party scripts load.              |
| Clear `Sponsored` label                     | v1      | High     | Required for native ads and house ads that look native.     |
| Ad-block fallback                           | v1      | Medium   | Falls back to house ads.                                    |
| Basic admin dashboard                       | v1      | Medium   | Slots, campaigns, and reports.                              |
| Events to data kit                          | v1      | Medium   | Versioned ad impression and click events.                   |
| Next.js adapter                             | v1      | High     | Client slot component and server fill helper.               |
| HTTP API adapter                            | v1      | High     | Headless fill and event endpoints.                          |
| CDN script adapter                          | v1      | High     | Host adds a script tag and a slot marker.                   |
| Self-serve native ads                       | v2      | Medium   | Advertiser-built native campaigns.                          |
| Advertiser accounts                         | v2      | Medium   | Sign-up, profile, and billing identity.                     |
| Campaign builder                            | v2      | Medium   | Creative, placement, schedule, and budget.                  |
| Review and moderation                       | v2      | High     | Owner approves or rejects campaigns.                        |
| Budgets                                     | v2      | Medium   | Spend limits and pacing.                                    |
| Targeting                                   | v2      | Medium   | Extends simple targeting with placement and audience rules. |
| Reports                                     | v2      | Medium   | Advertiser and owner reports.                               |
| Top-ups and payouts through payments module | v2      | Medium   | No separate money system.                                   |
| Other ad networks                           | Later   | Low      | Behind the same provider interface.                         |
| Auctions                                    | Later   | Low      | Bids replace or extend waterfall order.                     |
| Audience segments                           | Later   | Low      | Needs consent and privacy review.                           |
| Creative testing                            | Later   | Low      | Variant selection and results.                              |
| Angular adapter                             | v2      | Medium   | Slot component and fill helper.                             |

## 5. Architecture

- Core fills slots from a configured source order. It returns a slot result and a fill reason. Status: `verified-in-code`.
- Providers implement one adapter shape from `modules/shared/src/providers/provider.ts`. Status: `verified-in-code`.
- Storage uses repository interfaces from `modules/shared/src/storage/interfaces.ts` and the ads repository adapter in `modules/ads/src/repositories.ts`. Status: `verified-in-code`.
- Events use the event contract in `modules/shared/src/events/events.ts`. Status: `verified-in-code`.
- Config uses the shared JSON Schema loader in `modules/shared/src/config/loader.ts`. Status: `verified-in-code`.
- `modules/ads/src/index.ts` exports the slot schema, fill engine, consent gate, targeting, controls, tracking, providers, HTTP handlers, CDN script, Next.js adapter, storage, and admin service. Status: `verified-in-code`.
- The slot contract JSON Schema lives in `modules/ads/schemas/ad-slot.schema.json`. Status: `verified-in-code`.
- The fill engine in `modules/ads/src/fill.ts` walks `ads.sourceOrder` with per-source timeouts. An all-skipped attempt is reported as `all_failed`. A house fallback runs on no fill and on ad-block detection when enabled. Status: `verified-in-code`.
- Consent is checked before any third-party script loads. `loadNetworkScript` blocks script fetches without the consent category. It never edits network ad code. Status: `verified-in-code`.
- The module owns no database. Reference migrations live in `modules/ads/migrations/` and `modules/shared/migrations/`. The shared and ads `ad_slots` and `ad_events` definitions are aligned. `ad_events` has a unique `dedupe_key` constraint and a unique partial index for non-null keys in SQL and `dedupeKey @unique` in Prisma. A schema parity test checks SQL and Prisma table and column names. Status: `verified-in-code`.
- The seed and schema parity tests use the shared `ad_events` and `ad_slots` tables without duplicate conflicting definitions. Status: `verified-in-code`.
- Adapters wrap the core for Next.js, HTTP API, and CDN script. No Angular adapter is in v1. Status: `verified-in-code`.

## 6. Config

The shared config schema is in `modules/shared/src/config/schema.ts`. Status: `verified-in-code`.

- Defaults work with no config file.
- The public `ads` config section has `sourceOrder`, `fillTimeoutMs`, `label`, `consent`, `tracking`, `frequencyCaps`, `fallback`, `networkPolicy`, and `slotMappings`. Status: `verified-in-code`.
- Provider server settings such as AdSense `clientId` and Ad Manager `networkCode` live in server config `providers` only. `toPublicConfig` strips server settings. Status: `verified-in-code`.
- The default label is `Sponsored`. Hosts can override it in config. Status: `verified-in-code`.
- Example:

```ts
import { loadConfig } from "@sd-supermodules/shared";

const config = loadConfig({
  features: { adsEnabled: true },
  ads: {
    sourceOrder: ["house"],
    label: "Sponsored",
    slotMappings: { "feed-top": "1234567890" },
  },
  tokens: { "--color-primary": "#00623b" },
});
```

The default source order is house ads only until the host enables a network.

## 7. Theming and UI

- Tokens come from `@sd-supermodules/shared` CSS variables.
- Components use semantic tokens for color, spacing, radius, and font.
- Hosts override token values through config. Class names do not change.
- The UI spec is in `modules/ads/docs/ui-spec.md`. Components live in `modules/ads/src/ui/` and export through `@sd-supermodules/ads/ui`. Status: `verified-in-code`.
- The slot wrapper reserves space from `sizeHints` for every state: empty, loading, filled, and failed. Status: `verified-in-code`.
- Native ads carry a clear `Sponsored` label from config. `AdLabel` sets the label text and the label component renders it in every state. Status: `verified-in-code`.
- Network ad code is never edited. The module mounts it in a host slot as supplied.
- Admin pages live in `modules/ads/src/admin/ui/` and export through `@sd-supermodules/ads/admin-ui`. They use a host role guard and write an audit log. Status: `verified-in-code`.
- Styles live in `modules/ads/styles/ads.css`. They use shared tokens, focus-visible rings, reduced-motion rules, and responsive rules. Status: `verified-in-code`.
- The UI must work at mobile and desktop widths. The label must meet contrast rules. The static UI gate passed. A live browser pass remains open because the runner has no browser. Status: `verified-in-code` for the static gate only.

## 8. Stack support

| stack                | adapter         | status         | owner of tests       |
| -------------------- | --------------- | -------------- | -------------------- |
| TypeScript / Next.js | nextjs-adapter  | built for v1   | sd-supermodules team |
| Angular              | angular-adapter | planned for v2 | sd-supermodules team |
| HTTP API             | http-api        | built for v1   | sd-supermodules team |
| CDN script           | cdn-script      | built for v1   | sd-supermodules team |

The Next.js adapter is in `modules/ads/src/adapters/next.ts`. It uses standard `Request` and `Response` types and adds no Next.js package import. Status: `verified-in-code`. The HTTP handlers are in `modules/ads/src/http.ts` and the CDN script is in `modules/ads/src/cdn.ts`. Status: `verified-in-code`.

## 9. Data and events

Events emitted:

- `ad.impression` with ad id, slot id, placement, provider, and optional viewer id, dedupe key, and page view id.
- `ad.click` with ad id, slot id, placement, provider, and optional viewer id, dedupe key, and page view id.
- Both events carry a schema version in the shared event contract. Status: `verified-in-code`.
- The viewability tracker emits one impression per ad per page view after 50 percent visibility for 1 second by config. The event batcher retries failed sends. Status: `verified-in-code`.

Events consumed:

- None in v1.
- The data kit may read ad events in v2.

Data the host must store:

- Slot definitions.
- Ads and campaigns.
- Ad events and reports.
- Admin audit records.
- Consent records owned by the host.

Storage uses the ads and events repository interfaces in `modules/shared/src/storage/interfaces.ts` and the ads storage adapter in `modules/ads/src/repositories.ts`. Reference SQL and Prisma migrations live in `modules/ads/migrations/`. Status: `verified-in-code`.

## 10. Security and compliance

Threats and rules:

- Never edit network ad code. Use network-provided code as supplied.
- Never let third-party scripts load before consent. `createConsentGate` and `loadNetworkScript` enforce the gate. Status: `verified-in-code`.
- Never place secrets in client code. Provider settings enter through the server config only.
- Block secret names in client code with the shared scan rule. Status: `verified-in-code`.
- Keep a clear `Sponsored` label on native ads. Status: `verified-in-code`.
- Respect network policies on placement, density, and content.
- Store consent choices and respect withdrawal. The Along adapter reads the existing boolean cookie and the category adapter handles category choices. Status: `verified-in-code`.
- Avoid sending personal data in event payloads.
- The consent notes and host rules live in `modules/ads/docs/consent.md` and `modules/ads/docs/revenue-readiness.md`. Status: `verified-in-code`.

Legal points to check with the owner:

- GDPR and NDPR duties for each host region.
- AdSense and Ad Manager policy pages.
- Consent record retention.
- Children and sensitive content rules.

### Revenue readiness checklist

| Host           | Content volume | Traffic level  | Policy pages   | Consent flow                                                                                     | Approval status |
| -------------- | -------------- | -------------- | -------------- | ------------------------------------------------------------------------------------------------ | --------------- |
| Along          | unverified     | unverified     | unverified     | `CookieConsent` sets one boolean cookie. No category gate was found. Status: `verified-in-code`. | unverified      |
| Crellab        | unverified     | unverified     | unverified     | unverified                                                                                       | unverified      |
| myharvesthub   | unverified     | unverified     | unverified     | unverified                                                                                       | unverified      |
| Transact Store | not-applicable | not-applicable | not-applicable | Reboot planned. Analysis skipped. Greenfield consumer. Status: `owner-confirmed`.                | not-applicable  |

The owner must confirm each cell before any host turns on paid ad networks. House ads can run without a network approval.

## 11. Quality bar

- Unit test coverage of 80 percent or more for module code.
- Contract tests for each provider adapter.
- Tests for fill order, house fallback, frequency caps, and de-duplicated events.
- Consent tests prove no network script loads before consent.
- Label tests prove native ads carry `Sponsored`.
- Accessibility: slots reserve space, labels meet contrast rules, and images have alt text.
- Performance target: slot fill under 50 ms on the server for a local config.

## 12. Docs

- `modules/ads/README.md`: package overview, contract, config, UI, and test commands. Status: `verified-in-code`.
- `modules/ads/docs/consent.md`: consent gate, Along cookie adapter, category adapter, and GDPR and NDPR notes. Status: `verified-in-code`.
- `modules/ads/docs/migrations.md`: repositories and reference SQL and Prisma migrations. Status: `verified-in-code`.
- `modules/ads/docs/revenue-readiness.md`: host checklist, approval rules, and current readiness status. Status: `verified-in-code`.
- `modules/ads/docs/pilot-along.md`: feed and comment slot pilot steps for Along. Status: `verified-in-code`.
- `modules/ads/docs/ui-spec.md`: props, states, tokens, accessibility, and static gate results. Status: `verified-in-code`.
- `docs/adoption.md`: host install, config, and token mapping. Status: `verified-in-code`.
- `docs/playground.md`: playground purpose, local run, tests, scenarios, and new stack steps. Status: `verified-in-code`.
- Playground UI acceptance test at `apps/playground-react` and `apps/playground-cdn`.
- PRD at `modules/ads/PRD.md`.

## 13. Milestones

| Milestone | scope                                                  | exit check                                                                                                               | status |
| --------- | ------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------ | ------ |
| M1        | Slot contract, fill engine, house ads, label component | Unit tests pass. Contract tests pass for house ads.                                                                      | done   |
| M2        | AdSense and Ad Manager free tier providers             | Provider contract tests pass with fake network calls. Consent gate tests pass.                                           | done   |
| M3        | Tracking, frequency caps, consent, basic dashboard     | Event schema tests pass. Duplicate events are dropped. Dashboard renders with tokens.                                    | done   |
| M4        | v2 self-serve native ads                               | Advertiser accounts, campaign builder, moderation, budgets, targeting, reports, and payments link pass end-to-end tests. | later  |

## 14. Reference code

### myharvesthub

myharvesthub ad code is the v1 base for house and direct ads. Status: `verified-in-code`.
The same code is the reference for the v2 self-serve flow. Status: `verified-in-code`.

- Repo `sotonye-dagogo-dev/harvesthub-reboot`: `app/api/ads/route.ts` `POST` line 24. Status: `verified-in-code`. Ad record create route.
- Repo `sotonye-dagogo-dev/harvesthub-reboot`: `app/api/ads/active/route.ts` `GET` line 9. Status: `verified-in-code`. Active ad list route.
- Repo `sotonye-dagogo-dev/harvesthub-reboot`: `app/api/ad-applications/route.ts` `POST` line 55. Status: `verified-in-code`. Ad application create route.
- Repo `sotonye-dagogo-dev/harvesthub-reboot`: `app/ad-application/page.tsx` `AdApplicationPage` line 55. Status: `verified-in-code`. Ad application form.
- Repo `sotonye-dagogo-dev/harvesthub-reboot`: `app/(operations)/operations/ads/page.tsx` operations ad management page. Status: `verified-in-code`.
- Repo `sotonye-dagogo-dev/harvesthub-reboot`: `app/api/payments/webhook/route.ts` `POST` line 363 calls `reconcileAdApplicationWebhook` at line 470. Status: `verified-in-code`.

### Along

Along is greenfield for ads and is the ads pilot. No ad code exists there. Status: `verified-in-code` for the inspected commit `e549406`.

- Repo `sotonye-dagogo-dev/along-app`: `app/components/features/posts/PostCard.tsx` `PostCard` line 191. Status: `verified-in-code`. The feed card has no ad slot input.
- Repo `sotonye-dagogo-dev/along-app`: `app/lib/services/feedService.ts` `feedService` line 596. Status: `verified-in-code`. It has no ad fill step.
- Repo `sotonye-dagogo-dev/along-app`: no feed ad slot code was found in `app`, `components`, `lib`, or `services` at commit `e549406`. Status: `verified-in-code`.
- Repo `sotonye-dagogo-dev/along-app`: `app/components/ui/CookieConsent.tsx` `CookieConsent` line 8. Status: `verified-in-code`. It stores one `cookieConsent=true` cookie and has no category consent.

### Crellab

- Repo `sotonye-dagogo-dev/crelab`: no ad code was found in `app`, `lib`, `services`, or `config` at commit `1227545`. Status: `verified-in-code`.

### Transact Store

The Transact Store reboot is planned. Analysis is skipped and no old repository analysis is needed. The reboot is a greenfield consumer of all modules. Status: `owner-confirmed` for the reboot plan.

No ads reference code has `owner-confirmed` live status. Treat all live claims as `unverified` until the owner confirms them.

## 15. Adoption plan

1. Along first. Add a slot marker around the feed list. Keep `PostCard.tsx` free of ad imports. Wrap the slot with the ads component.
2. Add category consent in Along before AdSense or Ad Manager loads.
3. Crellab next. Add house ads and network slots after its consent flow is known.
4. myharvesthub next. Move ad slot selection and event writes behind the ads module.
5. The Transact Store reboot after its stack review. It is a greenfield consumer of all three modules.
6. Each host runs the ads contract tests and adds its brand tokens through config.

## 16. Risks and open questions

- The static playground is the UI acceptance test for the React UI and the CDN script. It uses fake providers and local data only. A failed playground check blocks UI changes.
- The ads build writes the standalone CDN artifact at `modules/ads/dist/cdn/sd-ads-cdn.js` from `createAdCdnScript`. The neutral defaults are `fillEndpoint: "/api/ads/fill"` and `eventsEndpoint: "/api/ads/events"`. The CDN playground copies this built file.
- The CDN app has no backend. A same-origin shim answers the fill and event endpoints with local fake data.

- The module default theme is a fallback. Hosts keep their own design system. See `modules/shared/docs/default-theme.md` and resolved item 4.
- Package scope and name are owner-confirmed: keep `@sd-supermodules` and `sd-data-kit`, dry-run publish only. See resolved item 8.
- Along has no ad code. Treat it as greenfield and as the pilot. See resolved item 5.
- AdSense approval and policy page status per host is unknown. See `analysis/open-questions.md` open item 4.
- The Transact Store reboot is greenfield and analysis is skipped. See resolved item 6.
- Revenue depends on content volume and traffic. Do not promise income before the readiness checklist is green.
- Network policy changes can break placements. Keep provider code behind the adapter boundary.
- A consent gate must exist before the first third-party script. A missing gate is a release blocker.
- House ads can fill empty slots. They cannot replace a missing consent flow.
- `LICENSE` holder is owner-confirmed as `Sotonye Dagogo`, year 2026. See resolved item 7.

## 17. Change log

| Date       | Change                                       | Reason                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| ---------- | -------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 2026-12-21 | Initial draft                                | Created from concept patch.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| 2026-12-23 | Draft 0.1.0 rewrite                          | Added version plan, full capabilities, stack rows, revenue readiness checklist, reference evidence, and status labels.                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| 2026-12-26 | Directive 0.6, 0.7, 0.8 docs update          | Set myharvesthub as the v1 and v2 reference base. Marked Along greenfield and pilot. Marked Transact Store reboot as greenfield with skipped analysis. Updated adoption order and open question references.                                                                                                                                                                                                                                                                                                                                                                    |
| 2026-12-27 | Directive B ads v1 build                     | Implemented B1 to B12 and B.D: slot JSON Schema, fill engine, house, AdSense, Ad Manager, and fake providers, consent gate and adapters, tracking, controls, HTTP and Next.js adapters, CDN script, storage repositories and reference migrations, native React renderers, admin pages, revenue readiness doc, Along pilot guide, and tests. Updated architecture, config, stack, events, security, docs, and milestones. Self-serve native ads stay v2 and were not built.                                                                                                    |
| 2026-12-30 | H2 storage schema, H3 React peer, H5/H7 docs | Aligned shared and ads `ad_events` and `ad_slots` schema definitions in SQL and Prisma, kept the ad event dedupe unique constraint, and added a schema parity test. Moved React and React DOM to optional peer dependencies with range `>=18 <20`, kept React 19 and types in devDependencies, and added a render and built-output smoke test. Updated README tested versions. Applied owner-confirmed LICENSE holder, package names, Monnify status, `harvesthub-reboot` and `myharvesthub.com` names, and accepted the H5 dependency audit note in `docs/security-notes.md`. |
| 2027-01-02 | Playground directive P3a and P7              | Added `scripts/build-cdn.mjs` and a package build step that writes `dist/cdn/sd-ads-cdn.js` from `createAdCdnScript` with neutral same-origin defaults. Added the CDN build test. Added the static playground as the UI acceptance test and recorded the CDN artifact in the README and deploy docs.                                                                                                                                                                                                                                                                           |

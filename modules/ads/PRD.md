# Ads Module PRD

Status: draft
Version: 0.1.0
Last updated: 2026-12-26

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

- Core fills slots from a configured source order. It returns a slot result and a fill reason.
- Providers implement one adapter shape from `modules/shared/src/providers/provider.ts`. Status: `verified-in-code`.
- Storage uses repository interfaces from `modules/shared/src/storage/interfaces.ts`. Status: `verified-in-code`.
- Events use the event contract in `modules/shared/src/events/events.ts`. Status: `verified-in-code`.
- Config uses the shared JSON Schema loader in `modules/shared/src/config/loader.ts`. Status: `verified-in-code`.
- The current package skeleton in `modules/ads/src/index.ts` defines `createAdSlot` and `createImpressionEvent`. Status: `verified-in-code`.
- The module owns no database. The host runs reference migrations from `modules/shared/migrations/`. Status: `verified-in-code`.
- Adapters wrap the core for Next.js, Angular, HTTP API, and CDN script.

## 6. Config

The shared config schema is in `modules/shared/src/config/schema.ts`. Status: `verified-in-code`.

- Defaults work with no config file.
- Host config sets slot ids, fill order, frequency caps, and token overrides.
- Provider server settings live in the server config object only.
- Client config gets public values through `publicConfig`.
- Example:

```ts
import { loadConfig } from "@sd-supermodules/shared";

const config = loadConfig({
  features: { adsEnabled: true },
  tokens: { "--color-primary": "#00623b" },
});
```

Slot and provider settings for the ads module will extend the shared schema in a later slice. The default source order is house ads only until the host enables a network.

## 7. Theming and UI

- Tokens come from `@sd-supermodules/shared` CSS variables.
- Components use semantic tokens for color, spacing, radius, and font.
- Hosts override token values through config. Class names do not change.
- Components include a slot wrapper, a fill placeholder, and a label component.
- Native ads carry a clear `Sponsored` label. The skeleton sets this label in `modules/ads/src/index.ts`. Status: `verified-in-code`.
- Network ad code is never edited. The module mounts it in a host slot as supplied.
- The UI must work at mobile and desktop widths. The label must meet contrast rules.

## 8. Stack support

| stack                | adapter         | status          | owner of tests       |
| -------------------- | --------------- | --------------- | -------------------- |
| TypeScript / Next.js | nextjs-adapter  | building for v1 | sd-supermodules team |
| Angular              | angular-adapter | planned for v2  | sd-supermodules team |
| HTTP API             | http-api        | building for v1 | sd-supermodules team |
| CDN script           | cdn-script      | planned for v1  | sd-supermodules team |

## 9. Data and events

Events emitted:

- `ad.impression` with ad id, slot id, placement, provider, and optional viewer id.
- `ad.click` with ad id, slot id, placement, provider, and optional viewer id.
- Both events carry a schema version in the shared event contract. Status: `verified-in-code`.

Events consumed:

- None in v1.
- The data kit may read ad events in v2.

Data the host must store:

- Slot definitions.
- Ads and campaigns.
- Ad events and reports.
- Consent records owned by the host.

Storage uses the ads and events repository interfaces in `modules/shared/src/storage/interfaces.ts`. Status: `verified-in-code`.

## 10. Security and compliance

Threats and rules:

- Never edit network ad code. Use network-provided code as supplied.
- Never let third-party scripts load before consent.
- Never place secrets in client code. Provider settings enter through the server config only.
- Block secret names in client code with the shared scan rule. Status: `verified-in-code`.
- Keep a clear `Sponsored` label on native ads.
- Respect network policies on placement, density, and content.
- Store consent choices and respect withdrawal.
- Avoid sending personal data in event payloads.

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

- `modules/ads/README.md`: package overview and contract.
- `docs/adoption.md`: host install, config, and token mapping.
- Quick start guide for Next.js.
- Config reference for slots, sources, and consent.
- Event reference with payload samples.
- CDN script example.
- PRD at `modules/ads/PRD.md`.

## 13. Milestones

| Milestone | scope                                                  | exit check                                                                                                               |
| --------- | ------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------ |
| M1        | Slot contract, fill engine, house ads, label component | Unit tests pass. Contract tests pass for house ads.                                                                      |
| M2        | AdSense and Ad Manager free tier providers             | Provider contract tests pass with fake network calls. Consent gate tests pass.                                           |
| M3        | Tracking, frequency caps, consent, basic dashboard     | Event schema tests pass. Duplicate events are dropped. Dashboard renders with tokens.                                    |
| M4        | v2 self-serve native ads                               | Advertiser accounts, campaign builder, moderation, budgets, targeting, reports, and payments link pass end-to-end tests. |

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

- The module default theme is a fallback. Hosts keep their own design system. See `modules/shared/docs/default-theme.md` and resolved item 4.
- Package scope and name need owner approval. See `analysis/open-questions.md` item 2.
- Along has no ad code. Treat it as greenfield and as the pilot. See resolved item 5.
- AdSense approval and policy page status per host is unknown. See `analysis/open-questions.md` item 6.
- The Transact Store reboot is greenfield and analysis is skipped. See resolved item 6.
- Revenue depends on content volume and traffic. Do not promise income before the readiness checklist is green.
- Network policy changes can break placements. Keep provider code behind the adapter boundary.
- A consent gate must exist before the first third-party script. A missing gate is a release blocker.
- House ads can fill empty slots. They cannot replace a missing consent flow.
- The owner must confirm the copyright holder in `LICENSE`. See `analysis/open-questions.md` item 1.

## 17. Change log

| Date       | Change                              | Reason                                                                                                                                                                                                      |
| ---------- | ----------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 2026-12-21 | Initial draft                       | Created from concept patch.                                                                                                                                                                                 |
| 2026-12-23 | Draft 0.1.0 rewrite                 | Added version plan, full capabilities, stack rows, revenue readiness checklist, reference evidence, and status labels.                                                                                      |
| 2026-12-26 | Directive 0.6, 0.7, 0.8 docs update | Set myharvesthub as the v1 and v2 reference base. Marked Along greenfield and pilot. Marked Transact Store reboot as greenfield with skipped analysis. Updated adoption order and open question references. |

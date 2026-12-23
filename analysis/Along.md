# Analysis: Along

Repo: `sotonye-dagogo-dev/along-app` at commit `e549406da0e0aef2cbd0dcaa761b922c8d7d9a7e`.
Read date: 2026-12-23.

## 1. Stack and exact versions

| Item | Version | Source | Status |
| --- | --- | --- | --- |
| Next.js | `^15.3.5` in manifest, `15.5.29` in lockfile | `package.json`, `package-lock.json` (`node_modules/next`) | verified-in-code |
| React | `^19.1.0` | `package.json` | verified-in-code |
| TypeScript | `^5` | `package.json` | verified-in-code |
| Tailwind CSS | `^4.1.7` | `package.json` | verified-in-code |
| Prisma | `^7.2.0` | `package.json` | verified-in-code |
| Zod | `^4.2.1` | `package.json` | verified-in-code |

## 2. Reusable code

| Area | File path | Symbol | Status | Notes |
| --- | --- | --- | --- | --- |
| ads | no ad slot code found in inspected paths | n/a | verified-in-code | Search covered `app`, `components`, `lib`, and `services`. See special check below. |
| ads | `app/components/features/posts/PostCard.tsx` | `PostCard` at line 191 | verified-in-code | Feed card render path. It has no ad slot prop or hook. |
| ads | `app/lib/services/feedService.ts` | `feedService` at line 596 | verified-in-code | Feed data service. It has no ad fill step. |
| payments | no payment provider code found in inspected paths | n/a | verified-in-code | No Paystack or other payment adapter was found. |
| wallets | no wallet code found in inspected paths | n/a | verified-in-code | No wallet service was found. |
| data | `prisma/schema.prisma` | `AnalyticsEvent` at line 439 | verified-in-code | Event record for product analytics. |
| config | `app/lib/config/admin.ts` | `mergeAdminConfigsWithDefaults` at line 604 | verified-in-code | Admin config merge with shipped defaults. |
| config | `app/lib/config/feedAlgorithm.ts` | `DEFAULT_FEED_CONFIG` at line 3 | verified-in-code | Feed ranking defaults. |

## 3. Design system and token source

- Token source: `app/globals.css` at line 4 (`@theme` block). Status: verified-in-code.
- Tokens use Tailwind CSS v4 CSS variables. Variable names include `--color-primary` and `--color-text-primary`.
- No `tailwind.config.*` file is present. Tailwind v4 reads the `@theme` block.
- Public token file: `app/globals.css`. Private or owner design source: unverified.

## 4. Auth and storage used

- Auth: custom JWT helpers with `jose` in `app/lib/utils/auth.ts` and bcrypt hashing in `app/lib/utils/security.ts`. Status: verified-in-code.
- Storage: PostgreSQL through Prisma in `prisma/schema.prisma`. The schema has 20 models, including `User` at line 63 and `Post` at line 145. Status: verified-in-code.
- Cache and upload helpers exist under `app/lib/services`. Status: verified-in-code.

## 5. Gaps against shared rules

- No ad slot contract exists. The feed renders posts only. Shared rules require a fill engine with a slot contract. Status: verified-in-code.
- The feed card does not take ad data as an input. Shared rules keep ad logic out of feed components. Status: verified-in-code.
- Consent UI exists at `app/components/ui/CookieConsent.tsx` line 8. It stores a single `cookieConsent=true` cookie. Shared rules need category consent for ad scripts. Status: verified-in-code.
- Auth helpers and config helpers are local to the app. Shared rules keep reusable contracts in one package. Status: verified-in-code.
- No production claim is verified. The code alone cannot prove live use. Status: unverified.

## 6. Extraction plan

1. Add a slot fill engine to `@sd-supermodules/ads` in v1. Define slot ids and fill sources in config.
2. Add a `Sponsored` label component in `@sd-supermodules/ads`. The host mounts it in the feed.
3. Add a consent gate adapter. The gate reads category consent before any third-party script loads.
4. Keep `PostCard.tsx` free of ad imports. Pass a slot id to a small host wrapper instead.
5. Add contract tests in the ads package for fill order, house ad fallback, and deduplicated events.
6. Move only token names, not raw values. Let `@sd-supermodules/shared` map host tokens through config.

## 7. Questions for the owner

- Is there an ad slot implementation in a branch or private path? The inspected commit has none.
- Is Along's ad slot code live in production? This needs owner-confirmed status.
- Which consent categories are required for Along in its live regions?
- Where is the owner design system that `app/globals.css` copies?
